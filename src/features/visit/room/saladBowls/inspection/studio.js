import { airborneSurfaces } from './exploded/skin.js';
import * as T from 'three';
import { createDetailedSalad } from './index.js';
import { lightTable } from './light.js';
import { createLens } from './lens.js';
import { unpacking } from './unpack.js';
import { createMotion } from './exploded/motion.js';
import { foodRay, chooseGroup, frameFlight, isolate } from './exploded/focus.js';
import { lensGuide } from './exploded/camera.js';
import { airborneLight } from './exploded/lighting.js';
import { frameCamera } from './view.js';

const yieldTask = () =>
  globalThis.scheduler?.yield ? scheduler.yield() : new Promise((resolve) => setTimeout(resolve, 0));

export async function prepareStudio({
  target,
  signal,
  renderer,
  world,
  quality,
  fresh = false,
  ingredients = null,
  shelfCamera,
  preview,
  inset,
}) {
  let detail;
  if (typeof Worker === 'function') {
    try {
      const { workerFood } = await import('./develop.js');
      signal.throwIfAborted();
      detail = await createDetailedSalad(target.piece, target.template, {
        signal,
        quality,
        fresh,
        yieldTask,
        populate: workerFood(signal),
      });
      detail.preparation = 'worker';
    } catch (error) {
      if (signal.aborted) throw error;
      // Some file viewers disallow blob workers; keep the sliced CPU path.
      console.warn('Préparation locale sans worker', error.message);
    }
  }
  if (!detail) {
    detail = await createDetailedSalad(target.piece, target.template, { signal, quality, fresh, yieldTask });
    detail.preparation = 'main';
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.003, 6);
  scene.add(detail.model);
  const light = lightTable(scene, world.environment, quality);
  const lens = createLens(renderer, quality);
  // Three allocates a transmission buffer per scene + camera ID. These
  // two are private, so release their attachment along with this lens.
  // Never touch render lists or transmission buffers of the store.
  const refraction = new Set();
  for (const m of [detail.materials.wet.water, detail.materials.wet.oil]) {
    m.onBeforeCompile = (shader) => refraction.add(shader.uniforms.transmissionSamplerMap);
  }
  const lightFood = airborneLight(light);
  const picker = foodRay(detail, camera);
  let motion,
    lightFlying = false;
  const dress = fresh && ingredients ? airborneSurfaces(detail) : null;
  let pose,
    dirty = true,
    previous = -1;
  function dispose() {
    if (lightFlying) motion?.reset();
    scene.remove(detail.model);
    const targets = new Set([...refraction].map((u) => u?.value?.renderTarget));
    for (const target of targets) target?.dispose();
    refraction.clear();
    detail.dispose();
    light.dispose();
    lens.dispose();
  }
  try {
    pose = unpacking(detail);
    frameCamera(camera, shelfCamera, target, 1, { zoom: 1, yaw: 0, elevation: 0.885, x: 0, y: 0 });
    // Do not expose the detail until the first shader compilation,
    // transmission/target allocation and the real first draw all succeed.
    await lens.prime(scene, camera);
    signal.throwIfAborted();
    await yieldTask();
    signal.throwIfAborted();
    // Use the exact render targets and shadow programs of the handoff
    // while presenting the original shelf at 100% weight.
    preview.visible = false;
    try {
      lens.capture(world, shelfCamera);
      dirty = false;
    } finally {
      preview.visible = true;
    }
    lens.capture(world, shelfCamera, true);
    await yieldTask();
    signal.throwIfAborted();
    renderer.shadowMap.needsUpdate = true;
    lens.render(scene, camera, { strength: 0, fade: 0, fresh });
    renderer.shadowMap.needsUpdate = true;
    signal.throwIfAborted();
  } catch (error) {
    dispose();
    throw error;
  }

  function plan(view) {
    motion ??= createMotion(detail, quality);
    const layout = motion.fit(camera.aspect);
    lensGuide(target, motion, view);
    return layout;
  }
  function draw(state, preview) {
    const { progress, time, view } = state;
    const weight = T.MathUtils.smoothstep(progress, 0.224, 0.326);
    if (dirty) {
      preview.visible = false;
      lens.capture(world, shelfCamera);
      dirty = false;
    }
    if (weight < 1) {
      preview.visible = true;
      lens.capture(world, shelfCamera, true);
    }
    preview.visible = false;
    // Match the shelf projection during pickup. Reserve the actual toolbar
    // heights as the bowl comes forward, without resizing the store canvas.
    const tracking = inset ? T.MathUtils.smootherstep(progress,.33,1) : 0;
    const top = tracking * (inset?.top ?? 0), bottom = tracking * (inset?.bottom ?? 0);
    const scale = 1 - top - bottom;
    let distance = frameCamera(camera, shelfCamera, target, progress, view, scale);
    const air = state.flight;
    let flightLens;
    if (air?.progress > 0) {
      const layout = plan(view);
      motion.seek(air.progress, air.clock, air.wind);
      flightLens = frameFlight(camera, target, motion, view, air);
      distance = flightLens.distance;
      lightFood(air.progress, layout);
      renderer.shadowMap.needsUpdate = true;
    } else if (motion && lightFlying) {
      motion.reset();
      lightFood(0, motion.layout);
      renderer.shadowMap.needsUpdate = true;
    }
    dress?.(air?.progress || 0, flightLens?.isolation, air?.focus?.key);
    lightFlying = !!(air?.progress > 0);
    if (scale !== 1) {
      const proj = camera.projectionMatrix.elements;
      proj[5] *= scale;
      proj[9] = proj[9]*scale + top - bottom;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    pose.seek(time, view);
    if (time !== previous || weight < 1) renderer.shadowMap.needsUpdate = true;
    previous = time;
    const strength = T.MathUtils.smootherstep(progress, 0.225, 0.922);
    lens.render(scene, camera, {
      strength,
      fade: weight,
      zoom: view.zoom,
      distance,
      fresh,
      airborne: air?.progress || 0,
      ...flightLens,
      isolate: air?.focus ? () => isolate(detail, air.focus.family) : undefined,
    });
  }
  function hit(ndc) {
    const caster = new T.Raycaster();
    caster.setFromCamera(ndc, camera);
    return [detail.pack.body, detail.pack.lid, detail.pack.strip].some(
      (part) => part.visible && caster.intersectObject(part, true).length > 0,
    );
  }
  return {
    detail,
    // Plan while the shot is stationary. Never warm on the shelf or
    // in the middle of peeling. Restore every matrix before returning.
    prepareLift(view) {
      plan(view);
      motion.reset();
    },
    get motion() {
      return motion;
    },
    pickFood: picker.cast,
    findGroup: (choice, named) => chooseGroup(motion, choice, named, picker.last),
    pose,
    camera,
    scene,
    draw,
    hit,
    dispose,
    resize() {
      dirty = true;
    },
  };
}

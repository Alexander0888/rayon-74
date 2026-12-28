import * as THREE from 'three';
import { createEffects } from './effects.js';
import { watchDetail } from './probes.js';
import { createStressPass } from './stress.js';
import { duration, stageAt, stages, placeCamera, stageById } from './route.js';

const { galaxy, planet, stress } = stageById;
const cart = stageById['cart-mechanism'];
const landing = stageById['golden-return'];

export function createFlight(surface) {
  const { canvas, renderer, scene, department } = surface;
  const camera = new THREE.PerspectiveCamera(60, canvas.clientWidth / canvas.clientHeight, .023, 68);
  const context = { ...surface, camera };
  const effects = createEffects(context);
  const probes = watchDetail(scene, camera);
  const previousReset = renderer.info.autoReset;
  const previousViewport = renderer.getViewport(new THREE.Vector4());
  renderer.info.autoReset = false;
  let extra, effect, disposed = false;
  function reset(keepBuffer = false) {
    effects.dispose();
    if (!keepBuffer) {
      extra?.dispose();
      extra = null;
    }
    effect = null;
    renderer.setRenderTarget(null);
    renderer.setViewport(previousViewport);
    renderer.shadowMap.needsUpdate = true;
  }

  function hall(t) {
    placeCamera(camera, t);
    department.prepareView(camera, scene.fog);
    renderer.render(scene, camera);
  }

  // The inspection mode snapshots the actual room at the entry pose. On
  // direct scrubs, initialize that pose first to select the right shelf LOD.
  function draw(t, sample = {}, jump = false) {
    const stage = stageAt(t);
    const action = stage.kind !== 'effect' ? null : stage.id === cart.id ? cart : galaxy;
    renderer.info.reset();
    probes.reset(stage.id);
    if (effect && action !== effect) effects.finish();
    if (action && action !== effect && jump) hall(action.start);
    effect = action;
    if (action) {
      if (!effects.draw(t, stage)) hall(t);
    } else if (stage.kind === 'stress') {
      placeCamera(camera, t);
      extra ??= createStressPass(context);
      extra.draw(t, sample);
    } else {
      hall(t);
      sample.detail = probes.sample(stage.id);
    }
    sample.calls = renderer.info.render.calls;
    sample.triangles = renderer.info.render.triangles;
    return sample;
  }
  // Exercise the real shaders before a scored pass, including the lift,
  // transparent close-ups, water, atmospheric transitions and stress blits.
  const warmup = [
    0, ...stages.filter(s => s.kind === 'hall' && s.closeUpCheck).map(s => (s.closeUpCheck.from + s.closeUpCheck.to) / 2),
    cart.start, cart.start + .5, cart.start + 3.5, cart.start + 9, cart.end - 1, cart.end,
    galaxy.start, galaxy.start + 2.7, galaxy.start + 7, planet.start, planet.start + 2.7, planet.start + 3.4,
    planet.start + 11, planet.start + 18.6, planet.start + 26, planet.start + 30,
    landing.start, landing.start + 3.3, stress.start,
  ];
  function prime() {
    reset(true);
    // A common distant view before the first shot normalizes LOD hysteresis.
    camera.position.set(8, 2, 45);
    camera.lookAt(8, 1, 9);
    camera.updateMatrixWorld();
    scene.traverse(node => { if (node.isLOD && node.autoUpdate) node.update(camera); });
    hall(0);
  }
  return {
    draw, reset, prime, warmup,
    preview(t) {
      reset(true);
      return draw(Math.min(t, duration - .001), {}, true);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      reset();
      renderer.info.autoReset = previousReset;
      renderer.info.reset();
      probes.dispose();
    },
  };
}

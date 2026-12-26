import * as THREE from 'three';
import { createBackdrop } from './backdrop.js';
import { inspectionControls } from './controls.js';
import { studioLights } from './lighting.js';
import { createSubject } from './subject.js';
import { createTargets } from './targets.js';

const { clamp, lerp, smoothstep, damp } = THREE.MathUtils;
export const defaults = Object.freeze({
  desaturation: .85, darkness: .45, blur: 3, duration: 1.6,
  lighting: 1, amplitude: .015, frequency: .25, size: .69,
});

export function createFocusMode({ objects, renderer, world, camera, canvas, redraw, blocked, canOpen, onChange }) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const targets = createTargets(objects, camera, canvas, blocked);
  let settings = defaults, active = null, paused = false;
  let width, height, dirty = false;
  let lens = null;

  function notify() {
    onChange(active && {
      phase: active.phase, label: active.target.label, settings, paused, reduced: motion.matches,
    });
    redraw();
  }

  function resize(w, h) {
    if (w !== width || h !== height) dirty = true;
    width = w;
    height = h;
    if (lens) {
      const fit = 2 * Math.atan(lens.width / camera.aspect) * 180 / Math.PI;
      camera.fov = clamp(fit, lens.fov, 122);
      camera.updateProjectionMatrix();
    }
  }

  function open(target) {
    if (active || !canOpen()) return;
    camera.updateMatrixWorld();
    const controller = new AbortController();
    const scene = new THREE.Scene();
    const subject = createSubject(target, camera, controller.signal, redraw);
    const current = Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
    lens = { fov: lens?.fov ?? camera.fov, width: Math.min(current, subject.shelfWidth / .91) };
    const backdrop = createBackdrop(renderer, world, target.source);
    const lights = studioLights(world, scene, subject, target.source);
    scene.add(backdrop.screen, subject.pivot);
    const controls = inspectionControls(canvas, target.angle, {
      motion, signal: controller.signal, ready: () => active?.phase === 'inspect', close, redraw,
    });
    motion.addEventListener('change', notify, { signal: controller.signal });
    active = {
      target, controller, subject, scene, backdrop, lights, controls,
      phase: 'opening', progress: 0, time: null, cycle: 0, replay: false,
      orientation: new THREE.Quaternion(), shadowPose: new THREE.Matrix4(),
      inset: { left: 0, bottom: 0 }, panel: { left: 0, bottom: 0 },
    };
    targets.project(false);
    dirty = true;
    canvas.focus({ preventScroll: true });
    notify();
  }

  function close(replay = false) {
    if (!active) return;
    active.replay = replay;
    if (active.phase === 'closing') return;
    active.controls.cancel();
    // Ease through zero velocity when the user interrupts a moving lift.
    active.reverse = !motion.matches && active.phase === 'opening' && active.progress > .09 ? 0 : 1;
    active.phase = 'closing';
    active.time = performance.now();
    notify();
  }

  function finish(dispose = false) {
    if (!active) return;
    active.controller.abort();
    active.subject.dispose();
    active.lights.dispose();
    active.backdrop.dispose();
    active = null;
    if (!dispose) {
      onChange(null);
      canvas.focus({ preventScroll: true });
    }
  }

  // Called from the tour's existing requestAnimationFrame, never a second loop.
  function draw(time) {
    const s = active;
    const dt = s.time === null ? 0 : clamp((time - s.time) / 1000, 0, .075);
    s.time = time;
    const step = motion.matches ? 1 : dt / settings.duration;
    if (s.phase === 'opening') {
      s.progress = Math.min(1, s.progress + step);
      if (s.progress === 1) {
        s.phase = 'inspect';
        notify();
      }
    } else if (s.phase === 'closing') {
      s.reverse = motion.matches ? 1 : Math.min(1, s.reverse + dt / .16);
      s.progress = clamp(s.progress - step * (2 * smoothstep(s.reverse, 0, 1) - 1), 0, 1);
      if (s.progress === 0) {
        if (!s.replay) {
          finish();
          return false;
        }
        s.replay = false;
        s.phase = 'opening';
        s.controls.reset(true);
        s.cycle = 0;
        notify();
      }
    }
    const floating = !motion.matches && !paused && settings.amplitude > 0 && settings.frequency > 0;
    const inMotion = s.phase === 'inspect' && s.controls.update(dt);
    let shifting = false;
    for (const key of ['left', 'bottom']) {
      const next = damp(s.inset[key], s.panel[key], 18, dt);
      if (dirty || motion.matches || Math.abs(s.panel[key] - next) < .2) s.inset[key] = s.panel[key];
      else { s.inset[key] = next; shifting = true; }
    }
    if (floating && s.phase === 'inspect') s.cycle += dt * settings.frequency * Math.PI * 2;
    const p = s.progress;
    const restore = smoothstep(p, .48, 1);
    const strength = smoothstep(p, 0, .74);
    s.orientation.slerpQuaternions(s.subject.hero, s.controls.orientation, restore);
    const customMotion = s.subject.place({
      width, height, inset: s.inset, progress: p, settings, phase: s.phase, dt, reduced: motion.matches, orientation: s.orientation,
      zoom: lerp(1, s.controls.zoom, restore),
      bob: motion.matches ? 0 : restore * settings.amplitude * Math.sin(s.cycle),
    });
    const onShelf = p < .065;
    const relight = s.lights.update(strength, settings.lighting, onShelf);

    // Report all passes (including the initial depth and blur passes) to
    // the existing frame meter. Normal on-demand frames retain autoReset.
    const autoReset = renderer.info.autoReset;
    renderer.info.autoReset = false;
    renderer.info.reset();
    try {
      if (dirty) {
        s.backdrop.capture(camera, width, height, s.subject.span);
        dirty = false;
      }
      s.backdrop.update(camera, settings, strength, smoothstep(p, .17, .43), width, height);
      const { pivot, animated } = s.subject;
      pivot.updateMatrix();
      renderer.shadowMap.needsUpdate = !onShelf && (relight || animated || !s.shadowPose.equals(pivot.matrix));
      s.shadowPose.copy(pivot.matrix);
      renderer.render(s.scene, s.subject.view);
    } finally {
      renderer.info.autoReset = autoReset;
    }
    return s.phase !== 'inspect' || floating || inMotion || shifting || customMotion;
  }

  return {
    get active() { return Boolean(active); },
    targets, resize, draw, open, close: () => close(), dispose: () => finish(true),
    resetLens() { lens = null; },
    replay: () => close(true),
    resetView: () => active?.controls.reset(),
    magnify: (factor) => active?.controls.magnify(factor),
    setInset(next) {
      if (!active) return;
      active.panel = next;
      redraw();
    },
    tune(patch) { settings = { ...settings, ...patch }; notify(); },
    pause() { paused = !paused; notify(); },
    reset() { settings = defaults; paused = false; active?.controls.reset(); notify(); },
  };
}

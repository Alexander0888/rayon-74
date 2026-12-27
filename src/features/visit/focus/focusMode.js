import * as THREE from 'three';
import { createBackdrop } from './backdrop.js';
import { inspectionControls } from './controls.js';
import { studioLights } from './lighting.js';
import { createSubject } from './subject.js';
import { createTargetPicker } from './targets.js';

const { clamp, lerp, smoothstep, damp } = THREE.MathUtils;
export const defaults = Object.freeze({
  desaturation: .85, darkness: .45, blur: 3, duration: 1.6,
  lighting: 1, amplitude: .015, frequency: .25, size: .69,
});

export function createFocusMode({ objects, renderer, world, camera, canvas, redraw, blocked, canOpen, onChange }) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pick = createTargetPicker(objects, blocked);
  let settings = defaults, active = null, paused = false;
  let width, height, dirty = false;
  let lens = null;

  function notify() {
    const action = active?.action?.state;
    onChange(active && {
      phase: active.phase, label: active.target.label, settings, paused: action?.paused ?? paused,
      reduced: motion.matches, action, exiting: active.exiting,
    });
    redraw();
  }

  const size = () => ({
    width, height, inset: active.inset, zoom: active.controls.zoom,
    top: active.top, bottom: Math.max(active.bottom, active.inset.bottom),
  });

  function launch(index) {
    if (active?.phase !== 'inspect' || active.exiting) return;
    if (active.action.active) {
      active.action.enterPlanet(index, active.scene, renderer, motion.matches, () => {
        active.time = null;
        canvas.focus({ preventScroll: true });
      });
      return;
    }
    active.controls.align(.864);
    const upcoming = active.action.launch(index, size(), motion.matches);
    // New materials can compile in parallel during the anticipation,
    // before their reveal, without another render or a blocking await.
    if (upcoming) void renderer.compileAsync(upcoming, active.subject.view, active.scene);
    active.time = performance.now();
  }

  function gather(fast = false) {
    if (!active?.action?.active || active.action.visiting || (active.exiting && !fast)) return;
    active.controls.align(fast ? .59 : 1.4);
    active.action.gather(fast);
    active.time = performance.now();
  }

  function pause() {
    if (!active || active.exiting) return;
    active.time = performance.now();
    if (active.action?.active) return active.action.pause();
    paused = !paused;
    notify();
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
    const action = target.createAction?.(subject, notify);
    scene.add(backdrop.screen, subject.pivot);
    const controls = inspectionControls(canvas, target.angle, {
      motion, signal: controller.signal,
      ready: () => active?.phase === 'inspect' && !active.exiting && !action?.visiting, close, redraw,
      pick: action?.pick, tap: launch, hover: action?.hover,
    });
    motion.addEventListener('change', notify, { signal: controller.signal });
    document.addEventListener('visibilitychange', () => {
      active.time = null;
      if (document.hidden) action?.silence();
      else redraw();
    }, { signal: controller.signal });
    active = {
      target, controller, subject, scene, backdrop, lights, controls, action, exiting: false,
      phase: 'opening', progress: 0, time: null, cycle: 0, replay: false,
      orientation: new THREE.Quaternion(), shadowPose: new THREE.Matrix4(),
      inset: { left: 0, bottom: 0 }, panel: { left: 0, bottom: 0 }, top: 0, bottom: 0,
    };
    dirty = true;
    canvas.focus({ preventScroll: true });
    notify();
  }

  function close(replay = false) {
    if (!active) return;
    if (active.action?.visiting) return active.action.leavePlanet();
    active.replay = replay;
    if (active.phase === 'closing') return;
    if (active.action?.active) {
      if (!active.exiting) {
        active.exiting = true;
        gather(true);
      }
      return;
    }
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
    active.action?.dispose();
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
    if (document.hidden) return false;
    // Include all passes, including depth/blur and the optional flight.
    const autoReset = renderer.info.autoReset;
    renderer.info.autoReset = false;
    renderer.info.reset();
    try {
      return paint(time);
    } finally {
      renderer.info.autoReset = autoReset;
    }
  }

  function paint(time) {
    const s = active;
    const dt = s.time === null ? 0 : clamp((time - s.time) / 1000, 0, .075);
    s.time = time;
    if (s.action?.visiting) return s.action.drawPlanet(dt, motion.matches);
    const step = motion.matches ? 1 : dt / (s.exiting ? .94 : settings.duration);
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
        s.exiting = false;
        s.phase = 'opening';
        s.controls.reset(true);
        s.cycle = 0;
        notify();
      }
    }
    const floating = !motion.matches && !paused && settings.amplitude > 0 && settings.frequency > 0;
    const inMotion = s.phase === 'inspect' && s.controls.update(dt, s.action?.paused);
    let shifting = false;
    for (const key of ['left', 'bottom']) {
      const next = damp(s.inset[key], s.panel[key], 18, dt);
      if (dirty || motion.matches || Math.abs(s.panel[key] - next) < .2) s.inset[key] = s.panel[key];
      else { s.inset[key] = next; shifting = true; }
    }
    const p = s.progress;
    const restore = smoothstep(p, .48, 1);
    const strength = smoothstep(p, 0, .74);
    s.orientation.slerpQuaternions(s.subject.hero, s.controls.orientation, restore);
    const action = s.action?.active ? s.action.update(dt, size(), s.orientation, motion.matches) : null;
    if (s.exiting && !action && s.phase === 'inspect') close(s.replay);
    if (floating && s.phase === 'inspect' && !action) s.cycle += dt * settings.frequency * Math.PI * 2;
    const customMotion = s.subject.place({
      width, height, inset: s.inset, progress: p, settings, phase: s.phase, dt, reduced: motion.matches, orientation: s.orientation, action,
      zoom: lerp(1, s.controls.zoom, restore),
      bob: motion.matches ? 0 : restore * settings.amplitude * Math.sin(s.cycle) * (1 - (action?.lift ?? 0)),
    });
    const onShelf = p < .065;
    const relight = s.lights.update(strength, settings.lighting, onShelf, action?.amount);

    if (dirty) {
      s.backdrop.capture(camera, width, height, s.subject.span);
      dirty = false;
    }
    s.backdrop.update(camera, settings, strength, smoothstep(p, .17, .43), width, height, action ? action.lift * .23 : 0);
    const { pivot, animated } = s.subject;
    pivot.updateMatrix();
    renderer.shadowMap.needsUpdate = !onShelf && (relight || animated || Boolean(action) || !s.shadowPose.equals(pivot.matrix));
    s.shadowPose.copy(pivot.matrix);
    renderer.render(s.scene, s.subject.view);
    return s.phase !== 'inspect' || (action ? action.moving : floating) || inMotion || shifting || customMotion;
  }

  return {
    get active() { return Boolean(active); },
    pick, resize, draw, open, close: () => close(), dispose: () => finish(true),
    resetLens() { lens = null; },
    gather: () => gather(),
    nextView: () => active?.action?.nextView(),
    toggleSound: () => active?.action?.toggleSound(),
    specialPose: () => active?.action?.specialPose(),
    reserve(top, bottom) {
      if (!active || (active.top === top && active.bottom === bottom)) return;
      active.top = top;
      active.bottom = bottom;
      redraw();
    },
    resetView: () => active?.controls.reset(),
    magnify: (factor) => active?.controls.magnify(factor),
    pause,
    // The tuning panel is only loaded by the local development build.
    ...(import.meta.env.DEV && {
      replay: () => close(true),
      setInset(next) {
        if (!active) return;
        active.panel = next;
        redraw();
      },
      tune(patch) { settings = { ...settings, ...patch }; notify(); },
      reset() { settings = defaults; paused = false; active?.controls.reset(); notify(); },
    }),
  };
}

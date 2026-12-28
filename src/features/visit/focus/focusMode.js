import * as THREE from 'three';
import { inspectWheel } from '../room/exotics/wheel/index.js';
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

export function createFocusMode({ objects, renderer, world, camera, canvas, redraw, blocked, canOpen, onChange, playback }) {
  const motion = playback ? { matches: false } : window.matchMedia('(prefers-reduced-motion: reduce)');
  const pick = createTargetPicker(objects, blocked, camera, canvas);
  let settings = defaults, active = null, paused = false;
  const profiles = new Map();
  let width, height, dirty = false;
  let lens = null, paintDial;
  function releaseDrive() {
    if (!active?.action?.cart) return;
    active.controls.cancel();
    if (active.action.held) active.action.release();
    active.pendingRim = false;
    active.time = null;
  }

  function seek(value, time) {
    if (!active?.action?.held || active.exiting || active.wheel) return;
    if (active.action.seek(value,time)) redraw();
  }

  function notify() {
    if (playback) return;
    const action = active?.action?.state;
    if (action && active.action.cart) active.usedRimControl = true;
    onChange(active && {
      phase: active.phase, label: active.target.label, settings, paused: action?.paused ?? paused,
      reduced: motion.matches, action, exiting: active.exiting,
      wheel: active.wheel?.state, canInspect: active.action?.canInspect,
      usedRimControl: active.usedRimControl,
      audible: active.sound?.audible, macro: Boolean(active.target.profile?.maxZoom),
      cart: Boolean(active.action?.cart), fruit: Boolean(active.target.profile?.fruit),
    });
    redraw();
  }

  const size = () => ({
    width, height, settings, paused, inset: active.inset, zoom: active.controls.zoom,
    top: active.top, bottom: Math.max(active.bottom, active.inset.bottom),
  });

  function selectWheel(id) {
    const s=active;
    if (!s?.action?.canInspect || s.exiting || s.wheel || s.controls.busy || !id) return;
    // Stop inertial pan/zoom at the last painted values without
    // invalidating the paused parent camera's revision.
    s.controls.beginShot();
    const entryFov=camera.fov, entryAspect=camera.aspect;
    s.time=null;
    s.wheel=inspectWheel({
      id,parent:s,renderer,canvas,redraw,motion,notify,close,
      size:()=>({...size(),top:Math.max(s.top,s.wheelTop||0)}),
      done() {
        s.wheel.dispose();
        s.wheel=null;
        // A round trip through fullscreen can otherwise turn tan/atan
        // rounding into a different last bit of the projection matrix.
        if (camera.aspect===entryAspect && camera.fov!==entryFov) {
          camera.fov=entryFov;
          camera.updateProjectionMatrix();
        }
        s.shadowPose.identity();
        s.time=null;
        canvas.focus({preventScroll:true});
        notify();
      },
    });
    canvas.focus({preventScroll:true});
    notify();
  }
  function launch(index) {
    const s = active;
    if (s?.phase !== 'inspect' || s.exiting || s.wheel || !s.action || s.action.visiting ||
        s.pendingRim || s.action.held || index == null) return;
    if (s.action.fruit) {
      if (s.action.active) return;
      s.time = null;
      void s.action.launch(s.controls,renderer,s.scene,() => {
        if (s===active) s.time = null;
      });
      return;
    }
    if (s.action.active) {
      if (s.action.cart) return selectWheel(index);
      s.action.enterPlanet(index, s.scene, renderer, motion.matches, () => {
        s.time = null;
        if (!playback) canvas.focus({ preventScroll: true });
      });
      return;
    }
    if (!s.action.cart) s.controls.align(.864);
    const upcoming = s.action.launch(index, size(), motion.matches, s.controls);
    // New materials can compile in parallel during the anticipation,
    // before their reveal, without another render or a blocking await.
    if (upcoming && !playback) void renderer.compileAsync(upcoming, active.subject.view, active.scene);
    active.time = performance.now();
  }

  function gather(fast = false) {
    if (!active?.action?.active || active.action.visiting || active.wheel || (active.exiting && !fast)) return;
    if (!active.action.cart && !active.action.fruit) active.controls.align(fast ? .59 : 1.4);
    active.action.gather(fast);
    active.time = performance.now();
  }

  function pause() {
    if (!active || active.exiting) return;
    active.time = performance.now();
    if (active.wheel) return active.wheel.action.pause();
    if (active.action?.active) return active.action.pause();
    paused = !paused;
    if (paused && active.target.profile?.fruit) active.controls.halt();
    notify();
  }

  function resize(w, h) {
    if (w !== width || h !== height) {
      active?.wheel?.resize();
      if (active?.pendingRim || active?.action?.held) releaseDrive();
      dirty = true;
    }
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
    const profile = target.profile;
    const saved = profiles.get(target.id);
    settings = saved?.settings ?? profile?.settings ?? defaults;
    paused = saved?.paused ?? false;
    const sound = profile?.createSound?.(!playback && (saved?.audible ?? true));
    sound?.play();
    camera.updateMatrixWorld();
    const controller = new AbortController();
    const scene = new THREE.Scene();
    const subject = createSubject(target, camera, controller.signal, redraw);
    const current = Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
    lens = { fov: lens?.fov ?? camera.fov, width: Math.min(current, subject.shelfWidth / .91) };
    const backdrop = createBackdrop(renderer, world, target.source, profile?.grounded, subject.capture);
    const lights = studioLights(world, scene, subject, target.source, profile?.grounded, profile?.fruit);
    const action = target.createAction?.(subject, notify, sound, playback);
    scene.add(backdrop.screen, subject.pivot);
    const controls = inspectionControls(canvas, subject.angle, {
      maxZoom: profile?.maxZoom,
      interruptShot: Boolean(subject.direct),
      orbitRoll: profile?.fruit ? () => action.active ? subject.roll : null : undefined,
      frameCentre: profile?.fruit && (() => new THREE.Vector2(active.inset.left / width,
        (Math.max(active.bottom, active.inset.bottom) - active.top) / height)),
      motion, signal: controller.signal, active: () => !playback && !active?.wheel,
      ready: () => active?.phase === 'inspect' && !active.exiting && !active.wheel && !action?.visiting,
      close, redraw,
      // Only the cart needs a screen-space grip. Golden tracks the actual
      // contact on a moving apple between the down and up events.
      pick: action && ((point, { pointerType, pressed }) => {
        if (action.cart) return action.pick(point, pointerType, size(), pressed == null);
        return pressed == null ? action.pick(point) : action.pick(point, pressed);
      }),
      tap: launch, hover: action?.hover,
      rim: action?.cart ? {
        freeze() { active.pendingRim = true; },
        unfreeze() {
          active.pendingRim = false;
          active.time = null;
          redraw();
        },
        begin(dial,time) {
          active.pendingRim = false;
          action.engage(dial,size(),motion.matches,controls,time);
        },
        seek,
        end: action.release,
      } : undefined,
      shortcut: profile?.fruit ? key => {
        if (key === ' ') pause();
        if (key === 'Enter') {
          if (action.active && motion.matches) action.nextView();
          else launch('flavedo');
        }
      } : action?.cart ? key => {
        if (key === ' ') pause();
        else if (action.canInspect) selectWheel(action.selectWheel(size(),Number(key)||undefined));
        else if (key === 'Enter') {
          const wheel = action.keyboard(size());
          if (wheel) launch(wheel);
        }
      } : undefined,
    });
    if (!playback) motion.addEventListener('change', notify, { signal: controller.signal });
    if (!playback && action?.cart) window.addEventListener('blur', () => {
      if (action.held) releaseDrive();
    }, { signal:controller.signal });
    document.addEventListener('visibilitychange', () => {
      if (!active) return;
      active.time = null;
      if (document.hidden) {
        controls.cancel();
        active.wheel?.controls.cancel();
        if (action?.held) action.release();
        action?.silence?.();
        sound?.stop();
      } else redraw();
    }, { signal: controller.signal });
    active = {
      target, controller, subject, scene, backdrop, lights, controls, action, sound, airborne: false, exiting: false,
      phase: 'opening', progress: 0, time: null, cycle: 0, replay: false,
      orientation: new THREE.Quaternion(), shadowPose: new THREE.Matrix4(),
      inset: { left: 0, bottom: 0 }, panel: { left: 0, bottom: 0 }, top: 0, bottom: 0,
    };
    if (profile?.grounded && !motion.matches) {
      const s = active;
      // Queue the workshop programs after capturing the shelf. Starting
      // compilation before the framebuffer copies can stall those copies.
      s.prepareWorkshop = () => {
        s.preparing = !playback;
        void renderer.compileAsync(scene, subject.view).finally(() => { s.preparing = false; });
      };
    }
    if (subject.prepare) {
      const s = active;
      s.preparing = true;
      void subject.prepare(renderer, scene, subject.view).catch(error => {
        if (controller.signal.aborted) return;
        console.error(error);
        close();
      }).finally(() => {
        if (s !== active) return;
        s.preparing = false;
        redraw();
      });
    }
    dirty = true;
    if (!playback) canvas.focus({ preventScroll: true });
    notify();
  }

  function close(replay = false) {
    if (!active) return;
    if (active.action?.visiting) return active.action.leavePlanet();
    if (active.wheel) return active.wheel.action.leave();
    if (active.target.profile?.fruit && active.phase === 'closing' && replay) return;
    active.replay = replay;
    if (active.phase === 'closing') return;
    if (active.pendingRim || active.action?.held) releaseDrive();
    if (active.action?.active) {
      if (!active.exiting) {
        active.exiting = true;
        gather(true);
      }
      return;
    }
    active.controls.cancel();
    if (active.preparing && !replay) active.subject.cancelPreparation?.();
    // Ease through zero velocity when the user interrupts a moving lift.
    active.reverse = !motion.matches && active.phase === 'opening' && active.progress > .09 ? 0 : 1;
    active.phase = 'closing';
    active.time = performance.now();
    notify();
  }

  function finish(dispose = false) {
    if (!active) return;
    profiles.set(active.target.id, { settings, paused, audible: active.sound?.audible });
    active.wheel?.dispose();
    active.controller.abort();
    active.sound?.dispose(dispose);
    active.action?.dispose();
    active.subject.dispose();
    active.lights.dispose();
    active.backdrop.dispose();
    active = null;
    if (!dispose && !playback) {
      onChange(null);
      canvas.focus({ preventScroll: true });
    }
  }

  // Called from the tour's existing requestAnimationFrame, never a second loop.
  function draw(time) {
    if (document.hidden) return false;
    // Meter all passes, including the backdrop and the active nested scene.
    const autoReset = renderer.info.autoReset;
    renderer.info.autoReset = false;
    renderer.info.reset();
    try {
      return paint(time);
    } finally {
      renderer.info.autoReset = autoReset;
    }
  }

  function paint(time, elapsed) {
    const s = active;
    if (document.hidden || s.pendingRim) return false;
    const profile = s.target.profile;
    const grounded = profile?.grounded;
    const fruit = profile?.fruit;
    const dt = elapsed ?? (s.time === null ? 0 : clamp((time - s.time) / 1000, 0, .075));
    s.time = time;
    if (s.action?.visiting) return s.action.drawPlanet(dt, motion.matches);
    // Park the parent clock, orbit and render passes. Only recapture
    // the frozen cart at entry or on an actual viewport change.
    if (s.wheel?.waiting && !dirty) return false;
    if (s.wheel && !s.wheel.needsCapture && !dirty) return s.wheel.draw(dt);
    const returning = s.exiting || (playback && s.phase === 'closing');
    const step = motion.matches ? 1 : dt / (returning ? .94 : settings.duration);
    if (s.phase === 'opening') {
      // Stay on the real shelf LOD until the detailed surface is ready.
      // With reduced motion the asynchronous completion wakes the viewer.
      if (fruit && s.preparing && motion.matches && !dirty) return false;
      const rate = s.preparing && fruit ? (motion.matches ? 0 : clamp((.205 - s.progress) * 24, 0, 1))
        : s.preparing && !motion.matches ? clamp((.102 - s.progress) * 28, 0, 1) : 1;
      s.progress = Math.min(1, s.progress + step * rate);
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
        s.airborne = false;
        s.sound?.play();
        notify();
      }
    }
    const floating = !motion.matches && !paused && settings.amplitude > 0 && settings.frequency > 0;
    const inMotion = !s.wheel && s.phase === 'inspect' &&
      s.controls.update(dt, !fruit && !s.action?.cart && s.action?.paused,
        fruit && (s.action.active ? s.action.paused : paused));
    let shifting = false;
    for (const key of ['left', 'bottom']) {
      const next = damp(s.inset[key], s.panel[key], 18, dt);
      if (dirty || motion.matches || Math.abs(s.panel[key] - next) < .2) s.inset[key] = s.panel[key];
      else { s.inset[key] = next; shifting = true; }
    }
    const p = s.progress;
    const wasPeeling = fruit && s.action.active;
    const mechanism = (s.action?.cart || fruit) && s.action.active
      ? s.action.update(s.wheel ? 0 : dt, size(), s.orientation, motion.matches) : null;
    const directing = s.subject.direct?.(s.controls, s.phase, dt, motion.matches, paused);
    const magnified = (grounded || fruit) && s.controls.zoom > 1.12;
    const restore = magnified ? smoothstep(p, .46, .838) : smoothstep(p, .48, 1);
    const zoomMix = magnified ? THREE.MathUtils.smootherstep(p, .736, 1) : restore;
    const zoom = magnified ? s.controls.zoom ** zoomMix : lerp(1, s.controls.zoom, restore);
    const strength = profile?.lightRange ? smoothstep(p, ...profile.lightRange)
      : smoothstep(p, grounded ? .087 : 0, grounded ? .812 : .74);
    if (s.sound && !motion.matches) {
      if (p > .184) s.airborne = true;
      if (s.phase === 'closing' && s.airborne && p <= (profile?.landing ?? .112)) {
        s.airborne = false;
        s.sound.play(true);
      }
    }
    s.orientation.slerpQuaternions(s.subject.hero, s.controls.orientation, restore);
    const action = (s.action?.cart || fruit) ? mechanism :
      s.action?.active ? s.action.update(dt, size(), s.orientation, motion.matches) : null;
    if (s.exiting && !action && s.phase === 'inspect') close(s.replay);
    if (floating && s.phase === 'inspect' && !action) s.cycle += dt * settings.frequency * Math.PI * 2;
    const customMotion = s.subject.place({
      width, height, inset: s.inset, progress: p, settings, phase: s.phase, dt, reduced: motion.matches, orientation: s.orientation, action,
      zoom, top: s.top, bottom: s.bottom, paused:action?.fruit ? action.paused : paused,
      pan: grounded || fruit ? s.controls.pan.clone().multiplyScalar((zoom - 1) / (s.controls.zoom - 1 || 1)) : null,
      bob: motion.matches ? 0 : restore * settings.amplitude * Math.sin(s.cycle) * (1 - (action?.lift ?? 0)),
    });
    const onShelf = p < (profile?.shelfUntil ?? (grounded ? .127 : .065));
    const relight = s.lights.update(strength, settings.lighting, onShelf, action?.spread ?? action?.amount,
      settings, s.subject.roll);

    if (dirty) {
      s.backdrop.capture(camera, width, height, s.subject.span);
      dirty = false;
    }
    s.backdrop.update(camera, settings, strength, smoothstep(p, .17, grounded ? .32 : .43), width, height,
      action?.dim ?? (action ? action.lift * .23 : 0), smoothstep(p, .112, .405));
    const { pivot, animated } = s.subject;
    pivot.updateMatrix();
    const detail = s.subject.blend ? smoothstep(p, ...s.subject.blend) : grounded ? smoothstep(p, .123, .286) : 1;
    const blending = detail > 0 && detail < 1;
    if (blending) {
      s.subject.detail(false);
      renderer.shadowMap.needsUpdate = !onShelf;
      renderer.render(s.scene, s.subject.view);
      s.backdrop.remember();
      s.subject.detail(true);
    }
    renderer.shadowMap.needsUpdate = !onShelf && (relight || animated || s.subject.shadowChanged ||
      ((action?.cart || action?.fruit) ? action.changed : Boolean(action) || wasPeeling) || !s.shadowPose.equals(pivot.matrix));
    s.shadowPose.copy(pivot.matrix);
    if (action?.fruit && action.lens) action.lens.render(renderer,s.scene,s.subject.view,action.fit);
    else renderer.render(s.scene, s.subject.view);
    if (blending) s.backdrop.blend(s.subject.view, 1 - detail);
    if (s.prepareWorkshop) {
      s.prepareWorkshop();
      s.prepareWorkshop = null;
    }
    if (s.wheel) return s.wheel.draw(0);
    if (s.action?.cart) paintDial?.(s.action.gap,s.action.guide,canvas);
    return s.phase !== 'inspect' || (action ? action.moving : floating) || inMotion || shifting || customMotion || directing;
  }

  return {
    get active() { return Boolean(active); },
    pick, resize, draw, open, close: () => close(), dispose: () => finish(true),
    // The caller owns both the clock and the per-frame render counters here.
    ...(playback && {
      advance: dt => paint(0, dt),
      launch,
      readPhase: () => active?.action?.state?.phase ?? active?.phase,
      leavePlanet: () => active?.action?.leavePlanet(),
    }),
    resetLens() { lens = null; },
    subscribeDial(listener) {
      paintDial = listener;
      redraw();
      return () => { if (paintDial === listener) paintDial = null; };
    },
    startScale() {
      const s = active;
      if (!s?.action?.cart || !s.action.active || s.wheel || s.exiting || s.action.held) return false;
      s.action.engage(null,size(),motion.matches,s.controls);
      return true;
    },
    seek,
    endScale() {
      if (!active?.action?.held || active.action.guide) return;
      if (!active.action.gap && document.activeElement?.closest('.rim-control')) canvas.focus({preventScroll:true});
      active.action.release();
    },
    gather: () => gather(),
    nextView: () => active?.action?.nextView?.(),
    toggleSound() {
      if (!active?.sound) return active?.action?.toggleSound?.();
      active.sound.toggle();
      if (active.action?.fruit && !active.sound.audible) active.action.silence();
      notify();
    },
    specialPose: () => active?.action?.specialPose?.(),
    reserveWheel(top) {
      if (!active || active.wheelTop===top) return;
      active.wheelTop=top;
      redraw();
    },
    reserve(top, bottom) {
      if (!active || (active.top === top && active.bottom === bottom)) return;
      active.top = top;
      active.bottom = bottom;
      redraw();
    },
    wheelAction(name) {
      if (!active?.wheel) return;
      active.time = performance.now();
      active.wheel.command(name);
    },
    resetView: () => (active?.wheel?.controls ?? active?.controls)?.reset(),
    magnify: factor => (active?.wheel?.controls ?? active?.controls)?.magnify(factor),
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
      reset() { settings = active?.target.profile?.settings ?? defaults; paused = false; active?.controls.reset(); notify(); },
    }),
  };
}

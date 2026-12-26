import * as THREE from 'three';
import { createRig, goldenBatches } from './batches.js';
import { choreography, gatheringSeconds, impulseAt, settledAt } from './motion.js';
import { galaxyProjection } from './projection.js';
import { createGalaxySound } from './sound.js';

const { smoothstep } = THREE.MathUtils;

export function createGoldenGalaxy(subject, notify) {
  const { model, view, hero } = subject;
  const batches = goldenBatches(model);
  const caster = new THREE.Raycaster(), hits = [];
  const projection = galaxyProjection(subject);
  const sound = createGalaxySound();
  let rig, motion, phase = null, paused = false, audible = true;
  let time = 0, assembly = 0, rate = 0, touchTime = 0, reduced = false;
  const frame = { amount: 0, lift: 0, fit: null, moving: false };

  function pick(point) {
    if (phase) return null;
    caster.setFromCamera(point, view);
    model.traverseVisible((mesh) => {
      if (mesh.isMesh && mesh.material.visible) caster.intersectObject(mesh, false, hits);
    });
    const hit = hits[0];
    hits.length = 0;
    if (hit?.object === batches.skin) return hit.instanceId;
    if (hit?.object === batches.stems) return model.userData.stemOwners[hit.instanceId];
    return null;
  }

  function launch(index, size, reducedMotion) {
    if (phase || index == null) return;
    // Unlock audio on the apple tap, before the delayed impulse in update().
    if (audible) audible = sound.enable();
    const first = !rig;
    if (!rig) {
      rig = createRig(model, hero, batches);
      motion = choreography(rig);
    }
    const layout = projection.prepare(size, hero);
    reduced = paused = reducedMotion;
    phase = reducedMotion ? 'orbit' : 'rise';
    time = reducedMotion ? settledAt : 0;
    projection.hover(null);
    motion.launch(index, layout);
    motion.sample(layout, time, null, 0);
    notify();
    return first && !reducedMotion ? rig.ornaments : null;
  }

  function gather(fast) {
    if (!phase) return;
    if (phase !== 'gather') {
      motion.gather();
      phase = 'gather';
      assembly = 0;
      rate = 1 / gatheringSeconds;
    }
    if (fast) rate = Math.max(rate, 1 / .69);
    if (time < 1.57) rate = Math.max(rate, 1 / (.36 + time * .6));
    projection.hover(null);
    paused = false;
    sound.stop();
    notify();
  }

  function hover(point, touchRelease = false) {
    if (!phase || paused || phase === 'gather') return;
    touchTime = touchRelease ? .24 : 0;
    projection.hover(point);
  }

  function update(dt, size, orientation, reducedMotion) {
    if (!phase) return null;
    const layout = projection.prepare(size, orientation, phase === 'gather');
    if (reducedMotion !== reduced) {
      reduced = reducedMotion;
      if (reduced) {
        time = Math.max(time, settledAt);
        if (phase !== 'gather') paused = true;
        projection.hover(null);
        sound.stop();
      }
      notify();
    }
    const before = phase;
    const elapsed = paused ? 0 : dt;
    if (phase === 'gather') {
      const next = reducedMotion ? 1 : Math.min(1, assembly + elapsed * rate);
      if (audible && next >= .79 && assembly < .79 && time >= impulseAt) sound.play(true);
      assembly = next;
      if (assembly === 1) {
        rig.restore();
        phase = null;
        notify();
        return null;
      }
    } else {
      const previous = time;
      time += elapsed;
      if (audible && previous < impulseAt && time >= impulseAt) sound.play(false);
      phase = time < impulseAt ? 'rise' : time < 2.5 ? 'burst' : time < settledAt ? 'coast' : 'orbit';
      if (touchTime > 0 && (touchTime -= elapsed) <= 0) projection.hover(null);
    }
    frame.amount = motion.sample(layout, time, phase === 'gather' ? assembly : null, elapsed,
      time > 2.3 ? projection.repel : null);
    frame.fit = projection.fit;
    frame.top = size.top;
    frame.bottom = size.bottom;
    frame.lift = smoothstep(time, 0, .54) * (phase === 'gather' ? 1 - smoothstep(assembly, .48, 1) : 1);
    frame.moving = !paused;
    if (phase !== before) notify();
    return frame;
  }

  return {
    get active() { return phase !== null; },
    get paused() { return paused; },
    get state() { return phase && { phase, paused, audible }; },
    pick, launch, gather, update, hover,
    pause() {
      if (!phase) return;
      paused = !paused;
      if (paused) {
        projection.hover(null);
        sound.stop();
      }
      notify();
    },
    toggleSound() {
      if (audible) sound.stop();
      audible = !audible && sound.enable();
      notify();
    },
    specialPose: () => phase && rig.specialPose(),
    dispose() {
      sound.dispose();
      rig?.dispose();
    },
  };
}

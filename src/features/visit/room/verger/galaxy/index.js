import * as THREE from 'three';
import { createRig, goldenBatches } from './batches.js';
import { choreography, gatheringSeconds, impulseAt, settledAt } from './motion.js';
import { specialId, specialIndex } from './orbits.js';
import { galaxyProjection } from './projection.js';
import { createGalaxySound } from './sound.js';
import { flightDuration as duration, stills } from './landmarks.js';

const { smoothstep } = THREE.MathUtils;

export function createGoldenGalaxy(subject, notify, _sound, playback) {
  const { model, view, hero } = subject;
  const batches = goldenBatches(model);
  const caster = new THREE.Raycaster(), hits = [];
  const projection = galaxyProjection(subject);
  const sound = createGalaxySound();
  let rig, motion, phase = null, paused = false, audible = !playback;
  let time = 0, assembly = 0, rate = 0, touchTime = 0, reduced = false;
  const frame = { amount: 0, lift: 0, fit: null, moving: false };
  let visit = null, anchor = null;

  function nearest(point) {
    caster.setFromCamera(point, view);
    model.traverseVisible((mesh) => {
      if (!mesh.isMesh || !mesh.material.visible) return;
      // setMatrixAt does not invalidate the batch sphere cached when
      // selecting the packed fruit. Rails and price clips move too.
      if (mesh.isInstancedMesh) mesh.computeBoundingSphere();
      caster.intersectObject(mesh, false, hits);
    });
    const hit = hits[0];
    hits.length = 0;
    return hit;
  }

  function owner(hit) {
    if (!hit) return null;
    if (hit.object === batches.skin) return hit.instanceId;
    if (hit.object === batches.stems) return model.userData.stemOwners[hit.instanceId];
    return hit.object.parent === rig?.ornaments ? specialIndex : null;
  }

  function pick(point, pressed) {
    if (visit || (phase && phase !== 'orbit')) return null;
    const hit = nearest(point);
    if (!phase) return owner(hit);
    if (pressed == null) {
      anchor = null;
      if (owner(hit) !== specialIndex) return null;
      // Keep the actual contact on the moving apple, including its leaf.
      const part = rig.ornaments.children.indexOf(hit.object);
      anchor = { part, point: (rig.ornaments.children[part] ?? rig.ornaments).worldToLocal(hit.point) };
      return specialId;
    }
    if (pressed !== specialId) return null;
    if (hit) return owner(hit) === specialIndex ? specialId : null;
    // Only tolerate a release over empty space after a genuine hit.
    // Recheck visibility of the tracked point, never shoot through a neighbour.
    if (anchor) {
      const part = rig.ornaments.children[anchor.part] ?? rig.ornaments;
      const p = part.localToWorld(anchor.point.clone()).project(view);
      const dx = (point.x - p.x) * view.view.width / 2, dy = (point.y - p.y) * view.view.height / 2;
      if (Math.hypot(dx, dy) <= 12 && owner(nearest(p)) === specialIndex) return specialId;
    }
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
    if (!phase || visit) return;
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
    if (!phase || paused || visit || phase === 'gather') return;
    touchTime = touchRelease ? .24 : 0;
    projection.hover(point);
  }

  function repel(fruit, dt) {
    projection.repel(fruit, dt, phase === 'orbit');
  }

  function update(dt, size, orientation, reducedMotion) {
    if (!phase) return null;
    if (visit) return frame;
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
    frame.amount = motion.sample(layout, time, phase === 'gather' ? assembly : null, elapsed, time > 2.3 ? repel : null);
    frame.fit = projection.fit;
    frame.top = size.top;
    frame.bottom = size.bottom;
    frame.lift = smoothstep(time, 0, .54) * (phase === 'gather' ? 1 - smoothstep(assembly, .48, 1) : 1);
    frame.moving = !paused;
    if (phase !== before) notify();
    return frame;
  }

  // The clock and pause flag above belong to the orbit. A trip only
  // borrows its frozen scene and never advances the simulation.
  function leavePlanet(dispose = false) {
    if (!visit) return;
    const previous = visit;
    visit = null;
    sound.stop();
    previous.planet?.dispose();
    if (!dispose) {
      previous.restore();
      notify();
    }
  }

  async function loadPlanet(token) {
    try {
      const { createPlanet } = await import('../planet/index.js');
      if (visit?.token !== token) return;
      const { scene, renderer, pose } = visit;
      visit.planet = createPlanet({ subject, scene, renderer, pose, rig, batches });
      notify();
    } catch (error) {
      if (visit?.token !== token) return;
      console.warn('Planète Golden', error);
      leavePlanet();
    }
  }

  function enterPlanet(id, scene, renderer, reducedMotion, restore) {
    if (id !== specialId || phase !== 'orbit' || visit) return;
    const pose = rig.specialPose();
    if (pose?.id !== specialId) return;
    if (audible) audible = sound.enable();
    projection.hover(null);
    visit = {
      token: Symbol(), pose, scene, renderer, restore, planet: null, fresh: true,
      elapsed: 0, reduced: reducedMotion, paused: reducedMotion, still: reducedMotion ? 0 : null,
    };
    notify();
    // A measured flight already has the module and runs on the route clock.
    if (playback) visit.planet = playback.createPlanet({ subject, scene, renderer, pose, rig, batches });
    else void loadPlanet(visit.token);
  }

  function drawPlanet(dt, reducedMotion) {
    if (reducedMotion && !visit.reduced) {
      visit.paused = true;
      visit.still = stills.findIndex((t) => t >= visit.elapsed);
      if (visit.still < 0) visit.still = stills.length - 1;
      sound.stop();
      notify();
    }
    visit.reduced = reducedMotion;
    if (!visit.planet) {
      visit.renderer.render(visit.scene, view);
      return false;
    }
    if (!visit.fresh && !visit.paused) visit.elapsed = Math.min(duration, visit.elapsed + dt);
    visit.fresh = false;
    const seconds = stills[visit.still] ?? visit.elapsed;
    try {
      visit.planet.draw(seconds);
    } catch (error) {
      if (playback) throw error;
      console.warn('Planète Golden', error);
      leavePlanet();
      return false;
    }
    if (seconds === duration) {
      leavePlanet();
      return false;
    }
    if (!visit.paused && audible) sound.flight(seconds);
    return !visit.paused;
  }

  return {
    get active() { return phase !== null; },
    get visiting() { return Boolean(visit); },
    get paused() { return visit?.paused ?? paused; },
    get state() {
      if (!visit) return phase && { phase, paused, audible };
      const planet = !visit.planet ? 'loading' : visit.still == null ? 'flight' : 'stills';
      return { phase: 'planet', planet, paused: visit.paused, audible, still: visit.still, count: stills.length };
    },
    pick, launch, gather, update, hover,
    enterPlanet, leavePlanet, drawPlanet,
    silence: sound.stop,
    nextView() {
      if (visit?.still == null) return;
      visit.still = (visit.still + 1) % stills.length;
      notify();
    },
    pause() {
      if (!phase) return;
      if (visit) {
        visit.paused = !visit.paused;
        visit.still = null;
        if (visit.paused) sound.stop();
        else if (audible) audible = sound.enable();
        notify();
        return;
      }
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
      leavePlanet(true);
      sound.dispose();
      rig?.dispose();
    },
  };
}

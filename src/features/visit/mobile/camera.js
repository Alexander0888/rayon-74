import { Euler, MathUtils, Raycaster, Sphere, Vector3 } from 'three';
import { createMotion, eyeHeight, flightHeight } from './motion.js';
import { findEntry, landing, landingAim } from './landing.js';
import { linkedMode } from './views.js';

export const navigable = mode => mode === 'fly' || mode === 'walk';

// Resolve the surface only when leaving first person. Testing a bounding
// sphere first avoids raycasting every fruit instance in the department.
export function sightline(camera, scene) {
  const origin = camera.position;
  const ray = new Raycaster(origin, camera.getWorldDirection(new Vector3()), camera.near, camera.far);
  const sphere = new Sphere(), hits = [];
  ray.camera = camera;
  scene.traverseVisible(node => {
    if (!node.isMesh || !node.material.visible || !node.material.depthWrite || !node.layers.test(camera.layers)) return;
    const bounds = node.isInstancedMesh ? node : node.geometry;
    if (!bounds.boundingSphere) bounds.computeBoundingSphere();
    sphere.copy(bounds.boundingSphere).applyMatrix4(node.matrixWorld);
    if (origin.distanceTo(sphere.center) > ray.far + sphere.radius || !ray.ray.intersectsSphere(sphere)) return;
    hits.length = 0;
    node.raycast(ray, hits);
    for (const hit of hits) ray.far = Math.min(ray.far, hit.distance);
  });
  return ray.ray.at(ray.far < camera.far ? ray.far : 3, new Vector3());
}

export function createMobileCamera({ camera, orbit, scene, navigation, room, views, makeSpace, canStart,
  onStep, modeChanged, blocked, redraw, reducedMotion, now = () => performance.now() }) {
  let space = makeSpace();
  let mode, spot, bookmark, trip, last, resetPointers;
  let matchedLens = false;
  let settings = { speed: 1, sensitivity: 1 };
  const rotation = new Euler(0, 0, 0, 'YXZ');
  const delta = new Vector3();
  const motion = createMotion();
  const input = { x: 0, y: 0, pan: 0, tilt: 0, up: false, down: false };

  function stop() {
    trip = last = null;
    resetPointers?.();
    motion.reset();
    input.x = input.y = input.pan = input.tilt = 0;
    input.up = input.down = false;
  }
  function activate(next) {
    stop();
    mode = next;
    orbit.enabled = !navigable(next);
    modeChanged(next);
    redraw();
  }
  function fieldOfView(way) {
    const walk = navigation.fieldOfView('walk', spot);
    const wide = navigation.fieldOfView('free', spot);
    return way === 'fly' ? Math.max(walk, Math.min(wide, 81)) : walk;
  }
  function lens(fov = fieldOfView(mode)) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  function snapshot() {
    return { mode, position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov, aspect: camera.aspect };
  }
  function enter(way, key) {
    const walking = way === 'walk';
    const view = views[key];
    const [tx, ty, tz] = view.target;
    const target = navigation.landmarkPoint(key, tx, tz);
    const aim = new Vector3(target.x, ty, target.z);
    const [x, , z] = view.eye;
    const from = walking || linkedMode(key) === 'free' ? navigation.walkStart(key) : navigation.landmarkPoint(key, x, z);
    const origin = new Vector3(from.x, walking ? eyeHeight : flightHeight, from.z);
    const point = findEntry(space, origin, aim, walking, canStart);
    if (!point) return false;
    activate(way);
    camera.position.copy(point);
    if (walking && from.x === point.x && from.z === point.z) camera.rotation.set(from.pitch, from.yaw, 0, 'YXZ');
    else camera.lookAt(aim);
    lens();
    return true;
  }
  function preset(next) {
    matchedLens = false;
    const { eye, target } = views[spot];
    orbit.minDistance = Math.min(.32, Math.hypot(...eye.map((n, i) => n - target[i])));
    activate(next);
    navigation.setPose(next, spot);
  }
  function start(way) {
    for (const key of [spot, ...(views[spot].walkFallback ?? []), 'aisle']) {
      if (enter(way, key)) return;
    }
    preset('free');
    blocked();
  }
  function goTo(key, link = false, editing = false) {
    bookmark = null;
    spot = key;
    if (editing || linkedMode(spot) === 'free') preset('free');
    else if (link || mode === 'fly' || !mode) start('fly');
    else if (mode === 'walk') start('walk');
    else preset('free');
  }

  function view(next) {
    if (next === mode) {
      if (trip) { stop(); return; }
      if (!navigable(mode)) preset(mode);
      return;
    }
    if (!navigable(next)) {
      if (navigable(mode)) bookmark = snapshot();
      if (next === 'free' && navigable(mode)) {
        const aim = sightline(camera, scene);
        activate('free');
        matchedLens = true;
        orbit.target.copy(aim);
        // Keep the precise incoming pose even below the usual orbit floor.
        orbit.minDistance = Math.min(.32, camera.position.distanceTo(aim));
        orbit.update();
      } else preset(next);
      return;
    }
    if (!navigable(mode)) {
      const saved = bookmark;
      bookmark = null;
      if (!saved || !space.clear(saved.position, saved.mode === 'walk')) {
        start(next);
        return;
      }
      activate(saved.mode);
      camera.position.copy(saved.position);
      camera.quaternion.copy(saved.quaternion);
      camera.fov = saved.fov;
      if (saved.aspect !== camera.aspect) lens();
      else camera.updateProjectionMatrix();
      if (next === saved.mode) return;
    }
    // Stay in fly until the whole route is complete. A manual input can
    // interrupt the flight on any safe point, even above a stand.
    const from = camera.position.clone();
    const gaze = next === 'walk' && !space.clear(delta.set(from.x, eyeHeight, from.z), true)
      ? sightline(camera, scene) : null;
    const target = gaze && landingAim(space, from, gaze);
    const points = next === 'walk' ? landing(space, from, target, room.ceiling, canStart) :
      [from, space.move(from.clone(), delta.set(0, flightHeight - from.y, 0))];
    if (!points) { blocked(); return; }
    const end = points.at(-1);
    activate('fly');
    trip = { points, next, gaze, index: 1, elapsed: 0, initialFov: camera.fov, finalFov: fieldOfView(next),
      target: end.x !== from.x || end.z !== from.z ? target ?? sightline(camera, scene) : null };
    last = now();
    if (reducedMotion() || points.length < 2) transfer(Infinity);
  }

  function transfer(seconds) {
    while (trip && trip.index < trip.points.length) {
      const a = trip.points[trip.index - 1], b = trip.points[trip.index];
      const duration = Math.min(1.4, .16 + a.distanceTo(b) / 1.8);
      trip.elapsed += seconds;
      const t = Math.min(1, trip.elapsed / duration);
      const smooth = t * t * (3 - 2 * t);
      camera.position.lerpVectors(a, b, smooth);
      const progress = (trip.index - 1 + smooth) / (trip.points.length - 1);
      lens(MathUtils.lerp(trip.initialFov, trip.finalFov, progress));
      if (trip.target) camera.lookAt(delta.lerpVectors(trip.gaze ?? trip.target, trip.target, progress));
      if (t < 1) return;
      seconds = trip.elapsed - duration;
      trip.index++;
      trip.elapsed = 0;
    }
    activate(trip.next);
    lens();
  }

  function turn(yaw, pitch) {
    rotation.setFromQuaternion(camera.quaternion, 'YXZ');
    camera.rotation.set(MathUtils.clamp(rotation.x + pitch, -1.49, 1.42), rotation.y + yaw, 0, 'YXZ');
  }
  function advance(seconds) {
    const walking = mode === 'walk';
    const s = motion.integrate(walking, input, settings, seconds, reducedMotion());
    if (s.yaw || s.pitch) turn(s.yaw, s.pitch);
    if (!s.forward && !s.right && !s.up) return;
    const yaw = rotation.setFromQuaternion(camera.quaternion, 'YXZ').y;
    delta.set(s.right, s.up, -s.forward).applyAxisAngle(up, yaw);
    if (walking) onStep(camera.position.x + delta.x, camera.position.z + delta.z);
    space.move(camera.position, delta, walking, true);
  }
  const up = new Vector3(0, 1, 0);
  function tick(time) {
    if (last == null || !navigable(mode)) return false;
    if (time <= last) return true;
    let remaining = Math.min((time - last) * .001, .225);
    last = time;
    if (trip) transfer(remaining);
    else {
      // Short substeps keep curved travel stable on slow frames.
      while (remaining > 0) {
        const dt = Math.min(remaining, 1 / 90);
        advance(dt);
        remaining -= dt;
      }
    }
    if (trip || motion.active) return true;
    last = null;
    return false;
  }

  return {
    view, goTo, tick, stop,
    get active() { return navigable(mode); },
    get matchedLens() { return matchedLens; },
    setReset(fn) { resetPointers = fn; },
    settings(value) { settings = value; },
    input(axis, x, y, cancel = false) {
      if (!navigable(mode)) return;
      const time = now();
      trip = null;
      tick(time);
      if (axis === 'move') { input.x = x; input.y = y; }
      else if (axis === 'look') { input.pan = x; input.tilt = y; }
      else input[axis] = x;
      if (cancel) motion.reset(axis === 'up' || axis === 'down' ? 'lift' : axis);
      last = time;
      redraw();
    },
    swipe(dx, dy) {
      if (!navigable(mode)) return;
      trip = null;
      motion.reset('look');
      turn(-dx * .0051 * settings.sensitivity, -dy * .0051 * settings.sensitivity);
      redraw();
    },
    resize() {
      if (navigable(mode)) lens();
      else if (mode === 'free' && !matchedLens) {
        camera.fov = navigation.fieldOfView(mode, spot);
        camera.updateProjectionMatrix();
      } else if (mode === 'top') navigation.setPose(mode, spot);
    },
    layoutChanged() {
      space = makeSpace();
      if (navigable(mode) && !space.clear(camera.position, mode === 'walk')) start(mode);
    },
    orbitStarted() {
      if (mode === 'top') activate('free');
    },
  };
}

import * as THREE from 'three';
import { worldOffset } from '../floorGeometry.js';
import { cartOrigin, walkFromCart, walkFromNoel } from '../departmentLayout.js';
import { walkFromBakery } from '../bakery/layout.js';
import { walkFromCarrots } from '../carrot/layout.js';
import { walkFromGroceries } from '../groceries/layout.js';
import { walkFromSalads } from '../salads/layout.js';
import { marketShiftZ, shiftMarket } from '../salads/marketPosition.js';
import { standBounds } from './layout.js';

export const overviewFov = 43;
const flightFloor = 0.38;
const up = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
const defaultLandmarks = {
  cart: { fixture: 'charrette', start: walkFromCart },
  noel: { fixture: 'noel-table-redFront', start: shiftMarket(walkFromNoel) },
  carrots: { fixture: 'carrot-stand', start: shiftMarket(walkFromCarrots) },
  salads: { fixture: 'salad-stand', start: walkFromSalads },
  groceries: { fixture: 'olive-stand', start: walkFromGroceries },
  bakery: { fixture: 'pastry', start: walkFromBakery },
  fences: { start: { x: -6.76, z: 1.40, yaw: Math.PI / 2, pitch: -0.16 } },
};

export function createCameraNavigation({ camera, orbit, bounds, fixtures, showDepartment, fog, canWalk, views }) {
  const landmarks = views ?? defaultLandmarks;
  const { left, right, back, front } = bounds;
  const mapCenter = { x: (left + right) / 2, z: (back + front) / 2 };
  const mapDiagonal = Math.hypot(right - left, front - back);
  function overviewHeight(aspect) {
    const span = Math.max(front - back, (right - left) / aspect);
    return span / (2 * Math.tan(THREE.MathUtils.degToRad(overviewFov / 2))) + (views ? 3.3 : 1.1);
  }

  const flyForward = new THREE.Vector3(), flyRight = new THREE.Vector3();
  const flyStep = new THREE.Vector3(), flyEnd = new THREE.Vector3();
  let yaw = 0, pitch = -0.17;

  function landmarkOffset(spot) {
    const id = landmarks[spot].fixture;
    const pose = fixtures.location(id);
    if (!pose) return { x: 0, z: 0 };
    const initial = fixtures.entries.get(id).initial;
    return { x: pose.x - initial.x, z: pose.z - initial.z };
  }

  // A close-up must stay on the same side of a rotated screen or dispenser.
  // Aisle views keep their original compass bearing.
  function landmarkPoint(spot, x, z) {
    const { fixture, followYaw } = landmarks[spot];
    if (!followYaw) {
      const offset = landmarkOffset(spot);
      return { x: x + offset.x, z: z + offset.z, yaw: 0 };
    }
    const pose = fixtures.location(fixture);
    if (!pose) return { x, z, yaw: 0 };
    const initial = fixtures.entries.get(fixture).initial;
    const yaw = pose.yaw - initial.yaw;
    return { ...worldOffset({ ...pose, yaw }, x - initial.x, z - initial.z), yaw };
  }

  function walkStart(spot) {
    const { fixture, start } = landmarks[spot];
    if (!fixture) return start;
    const point = landmarkPoint(spot, start.x, start.z);
    return { ...start, ...point, yaw: start.yaw + point.yaw };
  }

  function closestLandmark() {
    const { x, z } = camera.position;
    let closest, distance = Infinity;
    for (const spot of Object.keys(landmarks)) {
      const start = walkStart(spot);
      const next = Math.hypot(start.x - x, start.z - z);
      if (next <= distance) {
        closest = spot;
        distance = next;
      }
    }
    return closest;
  }

  function walkEntry(spot) {
    const start = walkStart(spot);
    if (canWalk(start.x, start.z, false)) return start;
    let origin = start;
    for (const alternative of landmarks[spot].walkFallback ?? []) {
      origin = walkStart(alternative);
      const { x, z } = origin;
      if (canWalk(x, z, false)) return { ...start, x, z };
    }
    for (const step of [0.35, 0.65, 1, 1.4, 1.85]) {
      for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
        const x = origin.x + dx, z = origin.z + dz;
        if (canWalk(x, z, false)) return { ...start, x, z };
      }
    }
    // A moved stand can cover the whole local search area.
    if (views) {
      const candidates = Object.values(views).map(view => view.start);
      const distance = p => Math.hypot(p.x - origin.x, p.z - origin.z);
      const free = candidates.sort((a, b) => distance(a) - distance(b)).find(p => canWalk(p.x, p.z, false));
      if (free) return { ...start, x: free.x, z: free.z };
    }
    return start;
  }

  function faceWalkingDirection() {
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  function frameFixture(spot, targetOffset, direction, distance) {
    const id = landmarks[spot].fixture;
    const pose = fixtures.location(id);
    const angle = pose.yaw - fixtures.entries.get(id).initial.yaw;
    orbit.target.set(pose.x, 0, pose.z).add(targetOffset.applyAxisAngle(up, angle));
    camera.position.copy(orbit.target).add(direction.applyAxisAngle(up, angle).setLength(distance));
  }

  function frameLandmark(spot, narrow) {
    const aspect = camera.aspect;
    if (views) {
      const { eye, target } = views[spot];
      const focus = landmarkPoint(spot, target[0], target[2]);
      const from = landmarkPoint(spot, eye[0], eye[2]);
      orbit.target.set(focus.x, target[1], focus.z);
      camera.position.set(from.x, eye[1], from.z);
    } else if (spot === 'fences') {
      orbit.target.set(-8.15, 0.65, 2.3);
      camera.position.set(-2.9, 7.95, 11.9);
    } else if (spot === 'cart') {
      const offset = landmarkOffset(spot);
      orbit.target.set(0.22 + offset.x, narrow ? 0.97 : 0.62, cartOrigin.z - 1.23 + offset.z);
      const distance = Math.max(7.4, 7.15 / aspect);
      const direction = new THREE.Vector3(0.42, aspect < 1.48 ? 0.33 : 0.45, 0.93);
      camera.position.copy(orbit.target).add(direction.setLength(distance));
    } else if (spot === 'carrots') {
      const pose = fixtures.location(landmarks.carrots.fixture);
      orbit.target.set(pose.x, narrow ? 0.96 : 0.61, pose.z);
      const distance = Math.max(narrow ? 4.4 : 3.42, 3.67 / aspect);
      camera.position.copy(orbit.target).add(new THREE.Vector3(0.34, 0.58, -1).setLength(distance));
    } else if (spot === 'salads') {
      const target = new THREE.Vector3(0, narrow ? 1.5 : 0.68, narrow ? 0.85 : 1.18);
      const direction = narrow ? new THREE.Vector3(0.98, 0.82, 0.20) : new THREE.Vector3(0.89, 1.05, 0.70);
      frameFixture(spot, target, direction, Math.max(6.18, 7.25 / aspect));
    } else if (spot === 'groceries') {
      frameFixture(spot, new THREE.Vector3(0, 0.83, 0.92), new THREE.Vector3(-1, 0.77, 0.45),
        Math.max(5.34, 6.24 / aspect));
    } else if (spot === 'bakery') {
      frameFixture(spot, new THREE.Vector3(0.77, narrow ? 1.53 : 1.05, 2.1), new THREE.Vector3(-1, 0.37, 0.66),
        Math.max(8.3, (narrow ? 10.75 : 9.36) / aspect));
    } else {
      const offset = landmarkOffset('noel');
      orbit.target.set(0.13 + offset.x, 1, 0.055 + marketShiftZ + offset.z);
      const direction = new THREE.Vector3(aspect < 1.1 ? -0.28 : -0.18, 0.278, 1);
      camera.position.copy(orbit.target).add(direction.setLength(Math.max(4.95, 8.65 / aspect) + 0.15));
    }
  }

  function fieldOfView(view, spot) {
    if (!views || view === 'top') return view === 'walk' ? 62 : overviewFov;
    const { eye, target, fov, frameWidth } = views[spot];
    const { aspect } = camera;
    if (view !== 'walk' && frameWidth) {
      // Keep at least this width (metres in the plane of the subject).
      // The vertical angle is a lower bound on a wide screen.
      const distance = Math.hypot(...eye.map((value, i) => value - target[i]));
      const fit = 2 * Math.atan(frameWidth / (2 * distance * aspect));
      return clamp(THREE.MathUtils.radToDeg(fit), fov, 122);
    }
    return Math.min(104, (view === 'walk' ? 67 : fov) + clamp(1.33 - aspect, -0.47, 0.95) * (aspect > 1.33 ? 17 : 34));
  }

  function setPose(view, spot, viewportWidth, focus) {
    camera.fov = fieldOfView(view, spot);
    camera.updateProjectionMatrix();
    const aspect = camera.aspect;
    const height = showDepartment && view === 'top' ? overviewHeight(aspect) : 0;
    if (fog && !views) {
      fog.near = height ? height + 1 : 4.8;
      fog.far = height ? height + 32 : 32;
    }
    if (view === 'walk') {
      const start = walkEntry(spot);
      camera.position.set(start.x, 1.57, start.z);
      yaw = start.yaw;
      pitch = start.pitch;
      faceWalkingDirection();
      return;
    }

    if (focus) {
      const direction = camera.position.clone().sub(focus.target);
      direction.y = Math.max(direction.y, 0.36 * direction.length());
      const distance = Math.max(0.48, focus.size * 2.65 / Math.min(aspect, 1));
      orbit.target.copy(focus.target);
      camera.position.copy(orbit.target).add(direction.setLength(distance));
    } else if (view === 'top' && showDepartment) {
      orbit.target.set(mapCenter.x, 0.35, mapCenter.z);
      camera.position.set(mapCenter.x, height, mapCenter.z + 0.16);
    } else if (view === 'top') {
      const centerX = (standBounds.left + standBounds.right) / 2;
      orbit.target.set(centerX, 0.39, marketShiftZ);
      camera.position.set(centerX, Math.max(4.9, 8.59 / aspect), marketShiftZ + 0.04);
    } else {
      frameLandmark(showDepartment ? spot : 'noel', viewportWidth <= 640);
    }
    orbit.update();
  }

  function resize(width, height) {
    camera.aspect = width / height;
    if (showDepartment) {
      orbit.maxDistance = Math.max(mapDiagonal + 4, overviewHeight(camera.aspect) + 5);
      camera.far = orbit.maxDistance + mapDiagonal + 10;
    }
    camera.updateProjectionMatrix();
  }

  function zoom(multiplier) {
    const offset = camera.position.clone().sub(orbit.target);
    const distance = clamp(offset.length() * multiplier, orbit.minDistance, orbit.maxDistance);
    camera.position.copy(orbit.target).add(offset.setLength(distance));
    orbit.update();
  }

  function fly(forward, strafe, seconds) {
    camera.getWorldDirection(flyForward);
    flyRight.crossVectors(flyForward, up).normalize();
    flyStep.copy(flyForward).multiplyScalar(forward).addScaledVector(flyRight, strafe).setLength(4.2 * seconds);
    flyEnd.copy(camera.position).add(flyStep);
    // A distant overview can fly back into bounds without jumping on the first key press.
    flyEnd.x = clamp(flyEnd.x, Math.min(camera.position.x, bounds.left - 4), Math.max(camera.position.x, bounds.right + 4));
    flyEnd.z = clamp(flyEnd.z, Math.min(camera.position.z, bounds.back - 4), Math.max(camera.position.z, bounds.front + 4));
    flyEnd.y = clamp(flyEnd.y, flightFloor, Math.max(camera.position.y, 36));
    orbit.target.add(flyStep.subVectors(flyEnd, camera.position));
    camera.position.copy(flyEnd);
    orbit.update();
  }

  function walk(forward, strafe, turn, seconds) {
    yaw += turn * seconds * 1.62;
    if (!forward && !strafe) return;
    const step = 1.24 * seconds / Math.hypot(forward, strafe);
    const { x, z } = camera.position;
    const nextX = x + (Math.cos(yaw) * strafe - Math.sin(yaw) * forward) * step;
    const nextZ = z - (Math.cos(yaw) * forward + Math.sin(yaw) * strafe) * step;
    if (canWalk(nextX, z)) camera.position.x = nextX;
    if (canWalk(camera.position.x, nextZ)) camera.position.z = nextZ;
  }

  function look(dx, dy) {
    yaw -= dx * 0.0051;
    pitch = clamp(pitch - dy * 0.0051, -1.49, 1.42);
  }

  function aimOnFoot(point) {
    const dx = camera.position.x - point.x, dz = camera.position.z - point.z;
    yaw = Math.atan2(dx, dz);
    pitch = clamp(Math.atan2(point.y - camera.position.y, Math.hypot(dx, dz)), -1.49, 1.42);
  }

  function keepAboveFloor(minimum = flightFloor) {
    if (camera.position.y >= minimum) return;
    orbit.target.y += minimum - camera.position.y;
    camera.position.y = minimum;
    camera.updateMatrixWorld();
  }

  return {
    setPose, resize, zoom, fly, walk, look, faceWalkingDirection, aimOnFoot,
    keepAboveFloor, landmarkOffset, closestLandmark, landmarkPoint, fieldOfView, walkStart,
  };
}

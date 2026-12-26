import * as THREE from 'three';
import { fruitShape } from '../shapes.js';

const { degToRad, smootherstep, lerp } = THREE.MathUtils;
const { sample } = fruitShape('goldenLocal');

// Work in millimetres in the unscaled frame of the picked fruit. The
// meridian is the actual spline of the crate, including its folds and well.
export function surface(angle, row, size) {
  const [x, y, z] = sample(angle / (2 * Math.PI), row / 15);
  return new THREE.Vector3(x * size.x, y * size.y, z * size.z);
}

// The valley follows camera X through the two turns. It also makes the
// same three russet marks readable from far above the entry point.
export function channel(y) {
  return -5 + 6.25 * smootherstep(y, -15, -4.5) - 1.95 * smootherstep(y, -4.5, 1.7)
    + 3.85 * smootherstep(y, 1.7, 10);
}

function track(rows) {
  const n = rows[0].length - 1;
  const spline = new THREE.CubicInterpolant(rows.map(p => p[0]), rows.flatMap(p => p.slice(1)), n);
  return t => spline.evaluate(t);
}

// Pitch around the fruit, yaw along the shore, bank and vertical field.
// Roll is independent from the steepness of the dimple under the stem.
const angles = track([
  [1.85, -6, 8, 0, 48], [2.25, -3, 7, 0, 45],
  [2.7, 7, 4, -2, 51], [3.08, 22, 2, -4, 57], [3.48, 53, 4, -4, 63],
  [3.84, 88, 3, 0, 67], [4.14, 100, 8, -2, 67],
  [4.68, 94, 39, -9, 66], [5.1, 90, 40, -5, 66],
  [5.67, 87, 0, 14, 67], [6.12, 86, -27, 9, 67], [6.5, 82, -18, 1, 66],
  [7.03, 80, 25, -13, 66], [7.46, 77, 35, -7, 66],
  [7.98, 73, 9, 5, 64], [8.5, 70, -43, 5, 57], [9.15, 69, -78, 1, 52],
  [9.69, 60, -88, 1, 53], [10.19, 48, -69, -4, 61],
  [10.82, 17, -12, -9, 67], [11.29, -7, 12, -5, 67],
  [11.75, -14, 31, -2, 69], [12.28, 1, 55, -7, 69],
  [12.78, 7, 81, -5, 70], [13.28, 3, 86, 3, 72],
  [13.76, 0, 92, 3, 64], [14.13, 0, 96, 0, 59],
  [14.72, 0, 90, 0, 53], [15.12, 0, 86, 0, 53],
  [15.49, 0, 53, -5, 60], [15.9, -15, 8, -2, 50], [16.16, -6, 8, 0, 48],
]);
const tilt = track([
  [7.8, 0], [8.57, -9], [9.4, -15], [10.04, -23], [10.67, -9],
  [11.34, 0], [12.39, 3], [13.12, 21], [13.54, 13], [13.97, -19],
  [14.36, -43], [14.83, -51], [15.12, -53], [15.49, -51], [15.9, -4], [16.16, 0],
]);

export function flightPath(size) {
  // Between the two ridges follow the native meridian with a deliberate
  // clearance. Beyond the water the camera crosses the shoulder and well.
  const points = [[1.85, -16, 27, 148], [2.25, -14, 14, 117],
    [2.7, -8, -7, 82], [3.08, -5.6, -19, 54], [3.47, -5.2, -21, 40.2]];
  for (let i = 0; i <= 24; i++) {
    const row = 5.75 + i * .075;
    const p = surface(0, row, size);
    const x = channel(p.y);
    const q = surface(Math.asin((x - p.x) / p.z), row, size);
    const altitude = .69 + 2.15 * (1 - smootherstep(i, -1, 6)) + .64 * smootherstep(i, 18, 25);
    points.push([3.8 + i * .164, x, q.y, q.z + altitude]);
  }
  points.push([8.06, 3.18, 10.7, 41.15], [8.55, 2.97, 14.9, 40.72],
    [9.15, .82, 19.15, 40.55], [9.72, -2.05, 24.31, 38.82],
    [10.26, -5.24, 29.98, 34.57], [10.85, -7.25, 36.67, 27.43],
    [11.37, -7.56, 40.61, 19], [11.88, -6.34, 40.12, 10.55],
    [12.31, -2.42, 38.58, 5.66], [12.71, 4.42, 39.81, 5.02],
    [13.18, 10.71, 40.61, 6.11], [13.62, 13.91, 40.28, 10.73],
    [14, 15.53, 40.42, 15.01], [14.42, 18.31, 41.55, 19.99],
    [14.94, 22.7, 45.65, 24.65], [15.2, 24.4, 48.3, 27.15],
    [15.49, 16.6, 64.3, 53.5], [15.9, -10.4, 58.2, 117.9], [16.16, -16, 27, 148]);
  const position = track(points);
  return (camera, seconds, aspect) => {
    camera.position.fromArray(position(seconds));
    const [arc, yaw, roll, fov] = angles(seconds);
    camera.rotation.set(degToRad(arc), -degToRad(yaw), 0);
    camera.rotateX(degToRad(tilt(Math.max(7.8, seconds))[0]));
    camera.rotateZ(degToRad(roll));
    const fit = lerp(1, Math.max(.62, Math.min(aspect, 1)),
      1 - smootherstep(seconds, 1.85, 3.5) + smootherstep(seconds, 15.28, 16.16));
    camera.fov = 2 * Math.atan(Math.tan(degToRad(fov / 2)) / fit) * 180 / Math.PI;
  };
}

// Recover the exact off-axis inspection lens, even after a hand rotation
// or zoom. Interpolate apparent distance in log space, not world space.
export function approach(view, frame, camera, aspect, blend) {
  const q = new THREE.Quaternion().setFromRotationMatrix(frame).invert();
  const from = view.position.clone().sub(new THREE.Vector3().setFromMatrixPosition(frame))
    .applyQuaternion(q).multiplyScalar(1000);
  q.multiply(view.quaternion);
  from.applyQuaternion(q.clone().invert());
  const to = camera.position.clone().applyQuaternion(camera.quaternion.clone().invert());
  const z = Math.exp(lerp(Math.log(from.z), Math.log(to.z), blend));
  camera.quaternion.slerp(q, 1 - blend);
  camera.position.set(lerp(from.x / from.z, to.x / to.z, blend) * z,
    lerp(from.y / from.z, to.y / to.z, blend) * z, z).applyQuaternion(camera.quaternion);
  camera.fov = lerp(view.getEffectiveFOV(), camera.fov, blend);
  camera.near = lerp(1000 * view.near, .035, blend);
  camera.far = lerp(1000 * view.far, 1800, blend);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  const m = camera.projectionMatrix.elements;
  m[8] = view.projectionMatrix.elements[8] * (1 - blend);
  m[9] = view.projectionMatrix.elements[9] * (1 - blend);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

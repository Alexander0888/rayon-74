import * as THREE from 'three';
import { fruitShape } from '../shapes.js';
import { dew, flightDuration } from '../galaxy/landmarks.js';

const { degToRad, smootherstep, lerp } = THREE.MathUtils;
const { sample } = fruitShape('goldenLocal');
const neutral = new THREE.Quaternion();
export const lensOnly = .046;

// Millimetres in the picked apple's unscaled frame. The local chart is
// centred on the bead; one unit is about 1 mm near its footprint.
export function surface(u, v, size) {
  // UVs read back from the Float32 mesh can round just past a pole.
  const row = THREE.MathUtils.clamp((dew.row + v / 13.45) / 15, 0, 1);
  const [x, y, z] = sample((dew.angle + u / 40) / (2 * Math.PI), row);
  return new THREE.Vector3(x * size.x, y * size.y, z * size.z);
}

export function waypoint(size, u, v, altitude) {
  const p = surface(u, v, size);
  const east = surface(u + .0001, v, size).sub(p);
  const north = surface(u, v + .0001, size).sub(p);
  return p.addScaledVector(east.cross(north).normalize(), altitude);
}

// Cubic spline with continuous velocity AND acceleration. Solve once
// at entry. Short, closely spaced low-altitude keys do not change the
// tangents disproportionately like a uniform Catmull-Rom parameter would.
function rail(keys) {
  const count = keys.length, n = keys[0].length - 1;
  const intervals = keys.slice(1).map(([t], i) => t - keys[i][0]);
  const second = keys.map(() => new Float64Array(n));
  const upper = new Float64Array(count);
  for (let i = 1; i < count - 1; i++) {
    const h = intervals[i - 1], k = intervals[i];
    const diagonal = 2 * (h + k) - h * upper[i - 1];
    upper[i] = k / diagonal;
    for (let j = 0; j < n; j++) {
      const x = keys[i][j + 1];
      const d = (keys[i + 1][j + 1] - x) / k - (x - keys[i - 1][j + 1]) / h;
      second[i][j] = (6 * d - h * second[i - 1][j]) / diagonal;
    }
  }
  for (let i = count - 2; i > 0; i--) {
    for (let j = 0; j < n; j++) second[i][j] -= upper[i] * second[i + 1][j];
  }
  const result = new Float64Array(n);
  return time => {
    let i = 0;
    while (i < count - 2 && keys[i + 1][0] < time) i++;
    const h = intervals[i];
    const b = THREE.MathUtils.clamp((time - keys[i][0]) / h, 0, 1), a = 1 - b;
    for (let j = 0; j < n; j++) {
      result[j] = a * keys[i][j + 1] + b * keys[i + 1][j + 1] +
        ((a * a * a - a) * second[i][j] + (b * b * b - b) * second[i + 1][j]) * h * h / 6;
    }
    return result;
  };
}

// Surface-relative bearings. Pitch and cant of the local horizon are
// independent of the bearing, tilt and small bank of the observer.
const aim = rail([
  // time, arc, cant, yaw, tilt, bank, vertical FOV (degrees)
  [0, -7, 1, 9, 0, 0, 41],
  [1.7, -3, 5, 15, 0, 0, 41],
  [2.6, 16, 10, 16, 0, -1, 41],
  [3.5, 38, 15, 15, 0, -2, 45],
  [4.45, 61, 17, 11, 0, -2, 51],
  [5.35, 73, 18, 8, -1, -1, 56],
  [6.4, 82, 19, 5, -4, 0, 61],
  [7.6, 84, 20, 6, -8, 0, 64],
  [8.8, 82, 20, 11, -9, -2, 66],
  [10.2, 81, 20, 16, -6, -2, 67],
  [11.3, 81, 20, 7, -4, 3, 67],
  [12.6, 80, 20, -10, -5, 5, 67],
  [13.7, 80, 20, -2, -4, -2, 66],
  [14.8, 79, 20, 11, -5, -5, 65],
  [15.8, 78, 20, 4, -4, -1, 64],
  [16.9, 77, 20, -18, -1, 3, 62],
  [17.9, 75, 20, -44, 4, 4, 62],
  [18.7, 74, 20, -55, 5, 2, 62],
  [19.35, 72, 21, -48, 1, -2, 63],
  [20.25, 69, 21, -21, -6, -5, 64],
  [21.2, 62, 20, 6, -9, -3, 64],
  [22.15, 44, 16, 14, -11, -1, 65],
  [23, 13, 6, 13, -8, 1, 66],
  [23.8, -6, -3, 19, 1, 0, 67],
  [24.5, -11, -6, 37, 8, -4, 69],
  [25.2, -4, -4, 61, 18, -6, 70],
  [25.95, 2, -2, 77, 25, -3, 69],
  [26.58, 3, 0, 87, 24, 0, 67],
  [27.26, 1, 0, 96, 8, 3, 65],
  [27.95, 0, 0, 98, -19, 1, 61],
  [28.8, 0, 0, 95, -44, -2, 54],
  [29.7, 0, 0, 93, -52, -3, 49],
  [30.25, 0, 0, 88, -53, -2, 49],
  [31.06, -4, 0, 57, -45, 0, 54],
  [31.86, -15, 0, 14, -11, 1, 49],
  [32.6, -8, 0, 6, 0, 0, 45],
  [flightDuration, 0, 0, 5, 0, 0, 43],
]);

// Long approach along the tangent. The lowest section covers less than
// two millimetres in six seconds. No reference to a canyon centreline.
const survey = [
  [6.45, 1.8, -14.2, 1.19],
  [6.76, 1.793, -11.48, .637], [7.06, 1.78, -9.7, .371],
  [7.4, 1.781, -8.25, .222],
  [7.74, 1.795, -7.38, .146], [8.44, 1.83, -6.26, .079],
  [9.16, 1.876, -5.82, .053], [10.12, 1.966, -5.513, .041],
  [11.18, 2.044, -5.219, .036], [12.03, 2.007, -4.992, .0375],
  [13.05, 1.947, -4.705, .0375], [13.9, 1.919, -4.463, .041],
  [14.95, 1.973, -4.016, .057], [16, 2.046, -3.23, .085],
  [17.06, 2.075, -2.11, .118], [18, 2.01, -.92, .163],
  [18.85, 1.94, .38, .219], [19.55, 1.45, 1.72, .33],
  [20.23, .46, 3.72, .53], [20.9, -.18, 7.34, .72],
  [21.52, -.2, 12.75, 1.02], [22.25, -.28, 21.3, 1.29],
  [23, -.85, 33.4, 1.48],
];

export function flightPath(size) {
  const position = rail([
    [0, -73, 29, 306], [1.64, -57.1, -2.86, 206.8],
    [2.6, -51, -49.68, 154.7], [3.49, -39.2, -69.21, 107.2],
    [4.41, -26, -56.08, 68.96], [5.22, -16.35, -27.57, 48.94],
    [5.82, -12.656, -10.417, 41.076], [6.12, -11.648, -4.172, 39.315],
    ...survey.map(([t, u, v, h]) => [t, ...waypoint(size, u, v, h).toArray()]),
    [23.74, -4.82, 39.46, 12.86], [24.36, -4.1, 37.08, 7.59], [25.08, .414, 34.66, 3.98],
    [25.78, 6.295, 35.77, 4.04], [26.48, 10.77, 39.24, 6.75],
    [27.24, 14.1, 40.14, 11.55], [28.02, 16.85, 40.76, 16.56],
    [28.86, 20.52, 42.07, 21.34], [29.68, 23.24, 45.65, 24.61],
    [30.24, 24.14, 49.45, 29.72], [31.05, 17.8, 62.3, 51.9],
    [31.86, -7.95, 56.18, 111.8], [32.6, -17.8, 35.31, 175],
    [flightDuration, -22, 12, 263],
  ]);
  return (camera, seconds, aspect) => {
    camera.position.fromArray(position(seconds));
    const [arc, cant, yaw, tilt, roll, fov] = aim(seconds);
    camera.rotation.set(degToRad(arc), 0, degToRad(cant));
    camera.rotateY(-degToRad(yaw));
    camera.rotateX(degToRad(tilt));
    camera.rotateZ(degToRad(roll));
    const wide = 1 - smootherstep(seconds, 2.9, 5.9) + smootherstep(seconds, 30.45, 32.2);
    const fit = lerp(1, Math.max(.54, Math.min(aspect, 1)), wide);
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
  // Blend both rotations via the same fixed frame. A moving target in
  // a single slerp can switch arcs at 180° when tapped from behind.
  const turn = blend * THREE.MathUtils.smoothstep(blend, lensOnly, .24);
  camera.quaternion.slerp(neutral, 1 - turn).premultiply(q.slerp(neutral, turn));
  camera.position.set(lerp(from.x / from.z, to.x / to.z, blend) * z,
    lerp(from.y / from.z, to.y / to.z, blend) * z, z).applyQuaternion(camera.quaternion);
  camera.fov = lerp(view.getEffectiveFOV(), camera.fov, blend);
  camera.near = lerp(1000 * view.near, camera.near, blend);
  camera.far = lerp(1000 * view.far, camera.far, blend);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  const m = camera.projectionMatrix.elements;
  m[8] = view.projectionMatrix.elements[8] * (1 - blend);
  m[9] = view.projectionMatrix.elements[9] * (1 - blend);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

// Same clock and lens for rendering, static views and the clearance test.
export function cameraTrack(size, view, frame) {
  const path = flightPath(size);
  return (camera, seconds, aspect) => {
    const blend = smootherstep(seconds, .06, 3.02) * (1 - smootherstep(seconds, 31.13, flightDuration));
    const micro = smootherstep(seconds, 5.75, 8.6) * (1 - smootherstep(seconds, 19.6, 21.9));
    path(camera, seconds, aspect);
    camera.aspect = aspect;
    camera.near = lerp(.056, .00135, micro);
    camera.far = 1800;
    if (blend < 1) approach(view, frame, camera, aspect, blend);
    else camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return blend;
  };
}

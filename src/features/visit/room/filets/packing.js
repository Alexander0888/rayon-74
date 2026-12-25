import * as THREE from 'three';
import { filets } from './layout.js';

// The uppermost pack lies across the row below, as in 16:03:41.
// Plan coordinates in millimetres, heading and rotation of the printed
// sleeve in degrees. The cord end points towards the back at zero heading.
const pattern = [
  [1, 110, 90, 24],
  [-1, 55, 269, -24],
  [2, 0, 91, 172],
  [0, -55, 270, 5],
  [-1, -110, 90, -27],
  [121, 0, 0, 185],
  [-121, 0, -180, -6],
  [-110, 31, 16, 106],
  [-55, 16, 14, -9],
  [0, 0, 198, -112],
  [55, -16, 16, 7],
  [110, -31, 194, 21],
  [37, 118, 107, 10],
  [-32, -118, -75, -26],
  [-28, 6, 340, 0],
  [68, -15, 197, -35],
];

const up = new THREE.Vector3(0, 1, 0);
const radians = Math.PI / 180;
export const packetRadius = 0.026;
const axisLength = 0.058;
function rotation(heading, pitch, turn) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch - Math.PI / 2, heading, 0, 'YXZ'));
  return q.multiply(new THREE.Quaternion().setFromAxisAngle(up, turn));
}

// A soft roll is supported along its length. Choose the lowest stable
// pitch over the straw and earlier rolls instead of stacking flat planes.
function settle([x, z, degrees, turn], placed) {
  const heading = degrees * radians;
  const dx = -Math.sin(heading),
    dz = -Math.cos(heading);
  let best;
  for (let i = -10; i <= 10; i++) {
    const pitch = i * 0.018;
    let y = filets.straw + packetRadius + axisLength * Math.abs(Math.sin(pitch));
    for (let j = -6; j <= 6; j++) {
      const along = (axisLength * j) / 6;
      const px = x / 1000 + along * dx * Math.cos(pitch),
        pz = z / 1000 + along * dz * Math.cos(pitch);
      for (const item of placed) {
        const t = THREE.MathUtils.clamp(
          (px - item.x) * item.dx + (pz - item.z) * item.dz,
          -axisLength,
          axisLength,
        );
        const gap = (px - item.x - t * item.dx) ** 2 + (pz - item.z - t * item.dz) ** 2;
        const height = (2 * packetRadius) ** 2 - gap;
        if (height > 0) y = Math.max(y, item.y + t * item.dy + Math.sqrt(height) - along * Math.sin(pitch));
      }
    }
    if (!best || y < best.y)
      best = {
        x: x / 1000,
        y,
        z: z / 1000,
        dx: dx * Math.cos(pitch),
        dz: dz * Math.cos(pitch),
        dy: Math.sin(pitch),
        orientation: rotation(heading, pitch, turn * radians),
      };
  }
  return best;
}

export const bundles = [];
for (const row of pattern) bundles.push(settle(row, bundles));

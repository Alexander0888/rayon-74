import * as THREE from 'three';
import { channel, surface } from './route.js';

const { smoothstep } = THREE.MathUtils;
const { abs, sin, cos, exp, PI } = Math;
const bell = x => exp(-x * x);

function samples(start, ...bands) {
  const values = [start];
  for (const [end, count] of bands) {
    for (let i = 1; i <= count; i++) values.push(start + (end - start) * i / count);
    start = end;
  }
  return values;
}

// A single closed skin, densely tessellated only on the approach side.
// The far side, the shoulder and the stem well keep the native profile.
// The coordinates of the second texture set are in mm, not atlas pixels.
export function peelGeometry(size) {
  const columns = samples(-PI, [-.54, 69], [-.27, 42], [.25, 147], [.64, 48], [PI, 68]);
  const rows = samples(0, [5.38, 46], [7.85, 177], [9.9, 54], [15, 65]);
  const n = columns.length, length = n * rows.length;
  const xyz = new Float32Array(length * 3), chart = new Float32Array(length * 4);
  const indices = new Uint32Array(6 * (n - 1) * (rows.length - 1));
  let k = 0;
  rows.forEach((row, j) => {
    columns.forEach((angle, i) => {
      const p = surface(angle, row, size);
      const { x, y, z } = p;
      const u = angle * 40, v = row * 14;
      const r = j * n + i;
      let height = 0, stain = 0;
      if (abs(angle) < .64 && row > 5.38 && row < 10) {
        const close = (1 - smoothstep(abs(angle), .25, .54)) * smoothstep(row, 5.38, 5.64) *
          (1 - smoothstep(row, 8.43, 9.9));
        // Low, scalloped wax banks with asymmetric lips. The camera enters
        // through the gap. No displacement is animated or camera-relative.
        const d = x - channel(y);
        const bank = abs(d) - 2.24 - .38 * sin(y * .82 + d * .33) - .16 * sin(2.16 * y);
        const ridges = smoothstep(y, -13.3, -7.7) * (1 - smoothstep(y, 4.41, 9.8));
        const mottle = .46 * sin(3.71 * x + sin(y * 3)) * sin(y * 2.7 - x) +
          .32 * cos(6.5 * y + x) * sin(x * 7.1) + .22 * sin(13 * x + 6 * y) * sin(12 * y);
        height = .067 * mottle + .041 * sin(2 * x + cos(1.7 * y)) + .054 * cos(x * 1.37 + .98 * y);
        height += ridges * (bell(bank * .91) + .51 * bell((bank - 1.55) * .89)) *
          (1.48 + .27 * sin(y * .89 - d) + .13 * sin(x * 3 + y * 1.9) + .24 * mottle);
        // Three distinctive lenticels just below the drop. Each has a
        // darker recessed centre and an irregular ochre annulus.
        for (const [cx, cy, radius] of lenticels) {
          if (abs(x - cx) > 2.4 || abs(y - cy) > 2.4) continue;
          const distance = Math.hypot(x - cx, .83 * (y - cy)) / radius + .115 * mottle;
          height += radius * (.27 * bell((distance - 1) * 4) - .61 * bell(distance * 1.16));
          stain += 1 - smoothstep(distance, .48, 1.17);
        }
        height *= close;
        p.z += height;
        p.y += height * .43 * y / z;
      }
      p.toArray(xyz, 3 * r);
      chart.set([u, v, height, stain], 4 * r);
      if (i && j) {
        indices[k++] = r - n - 1; indices[k++] = r - n; indices[k++] = r;
        indices[k++] = r - n - 1; indices[k++] = r; indices[k++] = r - 1;
      }
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
  g.setAttribute('peel', new THREE.BufferAttribute(chart, 4));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  g.computeVertexNormals();
  return g;
}

const lenticels = [
  [-5.98, -14.34, .88], [-4.2, -12.91, .52], [-6.09, -11.91, .34],
  [-1.29, -8.66, .55], [1.62, -5.06, .68], [-.44, .55, .76], [1.34, 4.2, .41],
];

// The original stem bends in apple-local space. Evaluate its native spine
// (the stem instance has its own scale) and add longitudinal fluting.
export function stalkGeometry(matrix) {
  const g = new THREE.PlaneGeometry(1, 1, 64, 62);
  const { position, uv } = g.attributes;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const a = uv.getX(i) * 2 * PI, t = Math.min(1, uv.getY(i) * 1.017);
    const r = uv.getY(i) === 1 ? 0 : 1.06 - .35 * sin(t * 2.9) +
      .044 * sin(15 * a + t * 3) + .021 * sin(23 * a - t * 7);
    p.set(r * sin(a) + 3.3 * t * t, t, r * cos(a) + .91 * t).applyMatrix4(matrix).multiplyScalar(1000);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

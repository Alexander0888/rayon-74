import * as THREE from 'three';
import { lathe, tau } from '../../model.js';
import { patches } from '../fourM/surface.js';
import { patch, variation } from './surfaces.js';

const height = 137;
export const jarHeight = height / 1000;

// Dimensions in mm. A flat foot bridges four rolled lid rims on the second tier.
const glass = lathe([
  [0, 2], [36, 2], [39, 0], [44, 0], [47, 2], [48.5, 5], [49, 9],
  [49, 23], [50, 28], [50, 86], [49, 91], [49, 103], [48, 108],
  [44, 111], [43, 113], [44.8, 115], [44.8, 117], [43, 118], [43, 125],
], 40).scale(0.001, 0.001, 0.001);
// The four pressed corners are only visible above and below the paper.
const wall = glass.attributes.position;
for (let i = 0; i < wall.count; i++) {
  const y = wall.getY(i), a = glass.attributes.uv.getX(i) * tau;
  if ((y > 0.09 && y < 0.107) || (y > 0.008 && y < 0.024)) {
    const k = 1 - 0.022 * Math.sin(2 * a) ** 16;
    wall.setXYZ(i, k * wall.getX(i), y, k * wall.getZ(i));
    // Keep the normals identical on both sides of the lathe's UV seam.
    const normal = glass.attributes.normal;
    const turn = 0.704 * Math.sin(2 * a) ** 15 * Math.cos(2 * a);
    const r = Math.hypot(normal.getX(i), normal.getZ(i));
    normal.setXYZ(i, r * Math.sin(a + turn), normal.getY(i), r * Math.cos(a + turn));
  }
}

const lid = lathe([
  [42, 122], [45.6, 122], [46.3, 123], [46, 124], [46, 135],
  [45, height], [41, height], [39, 135.5], [34, 135.5], [33, 136], [0, 136],
], 34).scale(0.001, 0.001, 0.001);

// One die-cut paper sleeve with a window around the rear seam. The second
// island of the same print follows the neck and bends over the lid edge.
function packaging() {
  const paper = patches();
  function panel(profile, angle, columns, left, right, offset = 0, peak = false) {
    paper.add(columns, profile.length - 1, (u, v) => {
      let [r, y, pixel] = profile[Math.round(v * (profile.length - 1))];
      if (peak && v === 1) {
        const cut = Math.abs(u - 0.5) * 94;
        pixel += cut;
        y -= cut / 10;
      }
      const a = offset + (u - 0.5) * angle;
      return [r * Math.sin(a) / 1000, y / 1000, r * Math.cos(a) / 1000,
        (left + u * (right - left)) / 3072, 1 - pixel / 704];
    });
  }
  panel([[50.36, 30, 660], [50.36, 86, 100]], 5.65, 64, 1, 2839);
  panel([[50.36, 86, 100], [49.35, 91, 50], [49.35, 95.8, 2]], 0.78, 10, 1224, 1616, 0, true);
  panel([[49.4, 93, 518], [49.4, 103, 411], [48.4, 108, 356], [45.4, 112, 305],
    [45.4, 119, 228], [46.7, 123, 184], [46.4, 135, 55], [45.5, 136.8, 45]],
  0.345, 4, 2871, 3034, Math.PI);
  return paper.finish();
}

const sleeve = packaging();
const filling = lathe([[0, 0.004], [0.042, 0.004], [0.044, 0.008],
  [0.044, 0.105], [0.041, 0.111], [0.041, 0.124], [0, 0.124]], 28);
const uv = filling.attributes.uv;
filling.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3));
for (let i = 0; i < uv.count; i++) uv.setY(i, filling.attributes.position.getY(i) * 4.84);

// Four grain directions across the top of the atlas, a continuous inner layer
// below. The shallow curve of each separate rib tucks its ends into the jar.
const ribs = Array.from({ length: 4 }, (_, tile) => patch(4, 4, (u, v) => {
  const x = [-1, -0.86, 0, 0.91, 1][u * 4];
  const y = [-1, -0.77, 0, 0.82, 1][v * 4];
  const edge = Math.abs(x) === 1 || Math.abs(y) === 1;
  return [
    x * (1 - 0.07 * y * y), y * (1 - 0.08 * x * x),
    0.0022 - 0.0026 * x * x - (edge ? 0.004 : 0),
    (tile + 0.01 + 0.98 * u) / 4, 0.634 + v * 0.36,
    edge ? 0.4 : 0.92 + 0.09 * y,
  ];
}));

export function cardonJar(root, goods, rand, spin) {
  root.put(filling, goods.cardon, [0, 0, 0], undefined, [0, spin, 0], 0xf1edda);
  for (const row of [0, 1, 2]) for (let i = 0; i < 10; i++) {
    const a = (i + 0.18 * rand()) * tau / 10 + row * 0.37;
    const y = [0.022, 0.059, 0.093][row] + 0.007 * (rand() - 0.5);
    const w = 0.010 + 0.0048 * rand();
    const h = (row === 1 ? 0.017 : 0.007) + 0.003 * rand();
    const tilt = 1.17 * (rand() - 0.5);
    const tile = Math.floor(rand() * ribs.length);
    const radius = 0.043 + 0.001 * rand();
    const tint = variation(rand, i % 3 ? 0xf0eccd : 0xfffdf2, 0.34);
    // Skip pieces hidden by paper without changing the cart's seeded layout.
    if (row === 1 && Math.cos(a) > -0.6) continue;
    root.child([0, 0, 0], [0, a, 0]).put(ribs[tile], goods.cardon, [0, y, radius], [w, h, 1], [0, 0, tilt], tint);
  }
  root.put(glass, goods.brine, [0, 0, 0]);
  root.put(sleeve, goods.cardonPaper, [0, 0, 0]);
  root.put(lid, goods.lid, [0, 0, 0]);
}

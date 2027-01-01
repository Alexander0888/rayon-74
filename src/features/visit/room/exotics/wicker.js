import * as THREE from 'three';
import { cylinder, Model, plane, printFace, tau, tubes } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { atlasBatch } from '../fourM/surface.js';
import { baskets } from '../tropical/layout.js';
import { floorY } from './layout.js';

const { sin, cos, PI } = Math;
const pairs = 20;

// Alternating courses of willow pass in front of every other upright.
// The wider, braided lip and toe ring sit on the same tapered shell.
const course = shape('Brin de saule', (add, far) => {
  add(null, far ? 40 : 120, far ? 3 : 5, (u, v) => {
    const a = u * tau, b = v * tau;
    const wave = cos(a * pairs), ripple = sin(5 * a + 0.41) + 0.59 * sin(9 * a);
    const r = 1 + 0.019 * wave + 0.019 * cos(b) + 0.006 * ripple;
    const light = 0.638 + 0.253 * cos(b) + 0.196 * wave + 0.066 * ripple;
    return [r * sin(a), sin(b) + 0.174 * ripple, r * cos(a), u, v, light];
  }, false, true);
});

const braid = shape('Bordure nattée', (add, far) => {
  add(null, far ? 80 : 180, far ? 3 : 6, (u, v) => {
    const a = u * tau, b = v * tau;
    const r = 1 + 0.023 * cos(b) + 0.031 * sin(a * pairs);
    return [r * sin(a), sin(b) + 1.17 * cos(a * pairs), r * cos(a), u, v, 0.73 + 0.208 * cos(b)];
  }, false, true);
});

const taper = (v) => 0.644 + 0.28 * v + 0.076 * v ** 10;
function stakes(r, h) {
  const paths = [];
  for (let i = 0; i < 2 * pairs; i++) {
    const a = i * PI / pairs;
    paths.push(Array.from({ length: 9 }, (_, j) => {
      const t = j / 8, width = r * taper(t);
      return [width * sin(a), 0.012 + t * (h - 0.02), width * cos(a)];
    }));
  }
  return tubes(paths, 0.0031, 4);
}

export function wickerBasket(model, m, rng, { r, h }, level) {
  const width = r * 0.942;
  const lining = liningMesh(h, width);
  model.put(lining, m.charcoal, [0, 0, 0]);
  model.put(stakes(width, h), m.reed, [0, 0, 0], undefined, undefined, 0xb29e91);
  const rows = Math.round((h - 0.023) / 0.0116);
  const pitch = (h - 0.023) / rows;
  for (let i = 0; i < rows; i++) {
    const y = 0.012 + (i + 0.5) * pitch;
    const radius = width * taper(y / h);
    const color = [0xc9bfbd, 0xe2d6d4, 0xaa9698, 0xeadedc, 0xc2b3ae][Math.floor(rng() * 5)];
    const tint = new THREE.Color(color).multiplyScalar(0.49 + 0.51 * y / h);
    model.put(course, m.wicker, [0, y, 0], [radius, pitch * 0.49, radius],
      [0.006 * (rng() - 0.5), (i % 2) * PI / pairs, 0.005 * (rng() - 0.5)], tint);
  }
  for (const y of [0.007, h - 0.086, h - 0.01]) {
    const radius = width * taper(y / h);
    for (let j = 0; j < 4; j++) {
      const color = [0xe1d5cf, 0xb69e97, 0xc5bbb7, 0xeadfd8][j];
      model.put(braid, m.wicker, [0, y, 0], [radius, 0.0056, radius],
        [0, j * PI / (2 * pairs), 0], new THREE.Color(color).multiplyScalar(y < 0.1 ? 0.42 : 1));
    }
  }
  const bed = width * taper(1 + level / h) - 0.004;
  model.put(cylinder, m.charcoal, [0, h + level - 0.015, 0], [bed, 0.03, bed]);
}

function liningMesh(h, width) {
  return shape('Doublure en osier', (add, far) => {
    add(null, far ? 24 : 52, 8, (u, v) => {
      const a = u * tau, radius = width * taper(v) - 0.008;
      return [radius * sin(a), floorY + v * (h - floorY - 0.016), radius * cos(a)];
    }, false, true);
  });
}

// These clips belong to the independent floor fixtures, including after
// duplication. Moving the charrette must leave them with their products.
export function floorDetails(fixtures, hardware, fruit) {
  for (const { id, h, r, type } of baskets) {
    const { node } = fixtures.find((item) => item.id === id);
    const root = new Model();
    root.put(plane, fruit.contact, [0, floorY + 0.001, 0], [1.59 * r, 1.59 * r, 1], [-PI / 2, 0, 0]);
    if (type !== 'avocadoBag') {
      const pack = type === 'litchiPack';
      const clip = root.child([0, h, 0], [0, pack ? -0.356 : -0.224, 0]);
      const z = r * (pack ? -0.93 : 0.92);
      const y = pack ? 0.145 : 0.057;
      clip.box(hardware.iron, [0, 0, z], [0.044, 0.027, 0.024]);
      // Keep the clamp on the rim and lean the stem inward so the tilted
      // sign's outer corners clear the wall at every basket rotation.
      const dz = pack ? 0.022 : -0.020;
      clip.box(hardware.iron, [0, y / 2, z + dz / 2], [0.009, Math.hypot(y, dz), 0.009],
        [Math.atan2(dz, y), 0, 0]);
      const slate = clip.child([0, y, z + dz], [pack ? -0.61 : -0.42, 0, 0.028]);
      const size = pack ? 0.102 : 0.094;
      slate.box(hardware.dark, [0, 0, 0.005], [0.141, size, 0.005]);
      const print = atlasBatch();
      print.put(slate, plane, fruit.ink, pack ? 16 : 19, [0, 0, 0.005 + printFace(0.005)], [0.14, size - 0.001, 1]);
      print.finish();
    }
    node.add(root.finish('Pied et pince de la corbeille', false));
  }
}

import * as THREE from 'three';
import { tau } from '../../model.js';
import { patches, atlasBatch } from '../fourM/surface.js';

export const skin = {
  navet: 0, navet2: 1, boule: 2, boule2: 3, rave: 4, rave2: 5, rouge: 6, rouge2: 7, celeri: 8, celeri2: 9,
  topinambour: 10, betterave: 11, betterave2: 12, heart: 13, frise: 14, frise2: 15, frise3: 16, frise4: 17,
  cauliflower: 18, floret: 19, broccoli: 20, bud: 21, outer: 22, inner: 23,
  bette: 24, bette2: 25, choi: 26, choi2: 27, kale: 28, catalogna: 29, rib: 30, bulb: 31,
  leek: 32, leek2: 33, fan: 34, fan2: 35, fennel: 36, fennel2: 37, stalk: 38, heel: 39, leaf: 40, cut: 41,
};
export const print = {
  bio: 0, organic: 1, fronds: 2, jar: 3, cardons: 4, verso: 5,
  fruits: 6, squares: 7, citrus: 8, candied: 9, sweets: 10, figs: 11, jelly: 12,
  pine: 13, scale: 14, ticket: 15, bowl: 16, onion: 17, potato: 18, tomato: 19, tag: 20,
  salad: 21, nuts: 22, onion2: 23, tray: 24, garlic: 25, paper: 26, greenBag: 27, zucchini: 28,
  aubergine: 29, herbs: 30, net: 31, courgettes: 32, artichoke: 33, garlicTag: 34,
  croquant: 35, corbeille: 36, dattes: 37, massepain: 38, collection: 39,
};

export function batch(materials) {
  const atlas = atlasBatch();
  const surface = (material) => (root, shape, tile, ...args) => atlas.put(root, shape, material, tile, ...args);
  return { skin: surface(materials.skin), goods: surface(materials.goods), slate: surface(materials.slate),
    finish: atlas.finish };
}

export function patch(cols, rows, sample, reverse = false) {
  const surface = patches();
  surface.add(cols, rows, sample, reverse);
  const geometry = surface.finish();
  geometry.userData.grid = { cols, rows, reverse };
  return geometry;
}

// Continuous polar projection for the crown, including its reverse side.
// Darker lower vertices keep the contact between neighbours in a dense bin.
export function globe(cols, rows, deform = (x, y, z) => [x, y, z]) {
  return patch(cols, rows, (u, v) => {
    const a = tau * u, b = (v - 0.5) * Math.PI, r = Math.cos(b);
    const x = Math.sin(a) * r, y = Math.sin(b), z = Math.cos(a) * r;
    const [px, py, pz, light = 1] = deform(x, y, z, a);
    const t = 0.472 * (0.68 * r + 0.32 * (1 - Math.abs(2 * v - 1)));
    return [px, py, pz, 0.5 + t * Math.sin(a), 0.5 - t * Math.cos(a), (0.29 + 0.71 * Math.min(1, v ** 1.3 * 1.59)) * light];
  });
}

export const bud = globe(10, 7, (x, y, z) => [x * (1 + 0.08 * z), y + x * z * 0.15, z]);
export const dot = new THREE.CircleGeometry(1, 16);
export const loop = new THREE.TorusGeometry(1, 0.025, 4, 18);
export const twig = new THREE.CylinderGeometry(0.92, 1, 1, 8);
export function variation(random, base = 0xffffff, range = 0.16, level = 1) {
  return new THREE.Color(base).multiplyScalar(level + range * (random() - 0.5));
}

import * as THREE from 'three';
import { fruitShape, petiole, sleeve } from './shapes.js';
import { liner } from './cradles.js';
import poses from './assets/poses.json' with { type: 'json' };

const axisY = new THREE.Vector3(0, 1, 0);
const stem = petiole(false), wax = petiole(true);
const printed = {
  pommeJauneBio: [20, 1], galaBio: [20, 1], tentation: [22, 0.71],
  pinkLady: [23, 0.58], jazz: [24, 0.68], galaVictor: [25, 0.87],
  abate: [26, 0.85], fred: [27, 0.69],
};

// Poses were settled against the high-resolution surfaces, in millimetres
// and degrees. Turn about the local stalk last so the pitch stays intact.
export function fruitPose([x, y, z, radius, height, pitch, yaw, spin, length]) {
  const deg = Math.PI / 180;
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * deg, yaw * deg, 0, 'YXZ'));
  rotation.multiply(new THREE.Quaternion().setFromAxisAngle(axisY, spin * deg));
  return { position: [x / 1000, y / 1000, z / 1000], rotation, size: [radius / 1000, height / 1000, radius / 1000], length };
}

export function fruitBatch(model, m, type, key, rand) {
  const { skin, stalk, sticker, pear } = fruitShape(type);
  const label = printed[type];
  const stemOwners = type === 'goldenLocal' ? [] : null;
  for (let index = 0; index < poses[key].length; index++) {
    const p = poses[key][index];
    const { position, rotation, size, length } = fruitPose(p);
    const item = model.child(position, rotation);
    const top = position[1] + size[0] > 0.107 || key.startsWith('panier') || key === 'galaPack';
    const green = 0.788 + rand() * 0.253, blue = 0.726 + rand() * 0.346;
    const color = new THREE.Color(0.814 + rand() * 0.276, green, blue);
    color.multiplyScalar(0.942 + 0.193 * rand());
    item.put(skin, m.flesh, [0, 0, 0], size, undefined, color);
    if (type === 'nashi') item.put(sleeve, m.foam, [0, 0, 0], size);
    if (!top) continue;
    if (length) {
      stemOwners?.push(index);
      const sealed = type === 'decana';
      const r = sealed ? 0.00192 : pear ? 0.00141 : 0.00107;
      const start = stalk.map((c, i) => c * size[i]);
      start[1] -= 0.001;
      item.put(sealed ? wax : stem, m.flesh, start, [r, length / 1000, r]);
    }
    if (label && rand() < label[1]) {
      item.put(sticker(label[0]), m.paper, [0, 0, 0], size);
      if (label[0] === 20) item.put(sticker(21, 0.154), m.paper, [0, 0, 0], size);
    }
  }
  return stemOwners;
}

const dark = liner(true), light = liner(false);
export function looseCrate(model, m, spec, rand) {
  const brown = spec.type === 'poireBrune';
  if (brown || spec.type === 'boskoop') {
    const material = brown ? m.insert : m.pulp;
    const h = brown ? 0.057 : 0.071;
    model.box(material, [0, (h + 0.0265) / 2, 0], [0.354, h - 0.0265, 0.546]);
    model.put(brown ? dark : light, material, [0, 0, 0], [0.001, 0.001, 0.001]);
  }
  return fruitBatch(model, m, spec.type, spec.id, rand);
}

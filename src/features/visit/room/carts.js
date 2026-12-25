import * as THREE from 'three';
import { Model, cylinder, lathe, randomSource, tau } from '../model.js';
import { exoticCart } from './exotics/display.js';
import { cartSize } from './exotics/layout.js';
import { giftCart } from './choux/giftCart.js';
import { vegetableBaskets } from './choux/neighbours.js';
import { makeScale, scaleBounds } from '../equipment/balance.js';
import { islandScales, scaleSize } from '../equipment/layout.js';
import { quarter, room } from './plan.js';

const hamper = lathe([[0.02, 0], [0.7, 0], [0.73, 0.12], [0.98, 0.9], [1.01, 0.98], [1, 1],
  [0.95, 1], [0.907, 0.92], [0.896, 0.84], [0, 0.84]], 28);
const rim = new THREE.TorusGeometry(1, 0.031, 6, 32);
const squash = new THREE.SphereGeometry(1, 14, 9);

function nutBasket(model, m, x, z, r, h, seed) {
  const rand = randomSource(seed);
  const p = model.child([x, 0, z]);
  p.put(hamper, m.wicker, [0, 0, 0], [r, h, r]);
  for (const j of [0, 1, 2]) {
    p.put(rim, m.reed, [0, h - 0.013 * j, 0], [r, r, r], [quarter, 0, 0], j === 1 ? 0xffeab6 : 0xa47956);
  }
  for (let k = 0; k < 21; k++) {
    const a = k * tau / 21;
    p.rod(m.reed, [r * 0.7 * Math.cos(a), 0.025, r * 0.7 * Math.sin(a)],
      [r * 0.992 * Math.cos(a), h - 0.011, r * 0.992 * Math.sin(a)], 0.004);
  }
  p.put(cylinder, m.dark, [0, h - 0.028, 0], [r * 0.936, 0.014, r * 0.936]);
  const top = p.child([0, h, 0]);
  const count = 27;
  for (let j = 0; j < count; j++) {
    const angle = j * 2.4;
    const distance = r * 0.756 * Math.sqrt(j / count);
    const piece = top.child([distance * Math.cos(angle), 0.059 - distance * 0.37, distance * Math.sin(angle)],
      [rand() * 0.34, angle, 0.26 * rand()]);
    const color = new THREE.Color(0xcda870).multiplyScalar(0.7 + 0.49 * rand());
    piece.put(squash, m.produce, [0, 0.02, 0], [0.052, 0.047, 0.06], undefined, color);
  }
  top.box(m.frame, [0, 0.008, r + 0.007], [0.147, 0.096, 0.009], [-0.27, 0, 0]);
  top.box(m.cream, [0, 0.026, r + 0.009], [0.086, 0.006, 0.004]);
}

export function cartsAndScales(m, place, vegetables, pumpkins, fruit) {
  const { cart, gift, citrus, north, veg, market } = room;
  const exotic = exoticCart(m, fruit);
  place('charrette', exotic, cart, cartSize.w, cartSize.d, cartSize.height, { hudHost: true });
  place('gift-cart', giftCart(m, vegetables, gift.size), gift, 2.144 * gift.size[0], 1.126 * gift.size[2], 1.61);
  for (const [id, pose] of Object.entries(islandScales(room))) {
    place(id, makeScale(m, pose.sample), pose, scaleSize.w, scaleSize.d, scaleSize.y,
      { type: 'scale', ...scaleBounds });
  }
  place('gift-baskets', vegetableBaskets(m, vegetables), { x: market.x + 5.27, z: veg - 0.801 }, 0.984, 0.97, 0.994);
  const nuts = new Model();
  place('pumpkin-baskets', pumpkins, { x: market.x + 5.521, z: north + 0.687 }, 1.09, 1.101, 1.071);
  nutBasket(nuts, m, 0, -0.221, 0.219, 0.895, 372);
  nutBasket(nuts, m, 0, 0.248, 0.214, 0.657, 532);
  place('nut-baskets', nuts, { x: citrus + 4.505, z: north + 1.001 }, 0.446, 0.924, 1.02);
  return exotic;
}

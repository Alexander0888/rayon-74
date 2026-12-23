import * as THREE from 'three';
import { Model, cylinder, lathe, plane, randomSource, rounded, tau } from '../model.js';
import { createCart } from '../cart.js';
import { cabbageScale } from './choux/balance.js';
import { giftCart } from './choux/giftCart.js';
import { vegetableBaskets } from './choux/neighbours.js';
import { makeScale } from '../surroundings.js';
import { quarter, room } from './plan.js';

const hamper = lathe([[0.02, 0], [0.7, 0], [0.73, 0.12], [0.98, 0.9], [1.01, 0.98], [1, 1],
  [0.95, 1], [0.907, 0.92], [0.896, 0.84], [0, 0.84]], 28);
const rim = new THREE.TorusGeometry(1, 0.031, 6, 32);
const squash = new THREE.SphereGeometry(1, 14, 9);

function basket(model, m, x, z, r, h, fill, seed) {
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
  const colors = { pumpkin: 0xea6614, slices: 0xe0a154, green: 0x77a63c, nuts: 0xcda870 };
  const count = fill === 'pumpkin' ? 6 : fill === 'nuts' ? 27 : 8;
  for (let j = 0; j < count; j++) {
    const angle = j * 2.4;
    const distance = r * 0.756 * Math.sqrt(j / count);
    const piece = top.child([distance * Math.cos(angle), 0.059 - distance * 0.37, distance * Math.sin(angle)],
      [rand() * 0.34, angle, 0.26 * rand()]);
    const color = new THREE.Color(colors[fill]).multiplyScalar(0.7 + 0.49 * rand());
    if (fill === 'pumpkin') {
      piece.put(squash, m.produce, [0, 0.017, 0], [0.089, 0.078, 0.088], undefined, color);
      piece.put(cylinder, m.dark, [0, 0.089, 0], [0.009, 0.034, 0.009]);
    } else if (fill === 'nuts') {
      piece.put(squash, m.produce, [0, 0.02, 0], [0.052, 0.047, 0.06], undefined, color);
    } else {
      piece.put(rounded, m.pack, [0, 0.014, 0], [0.126, 0.052, 0.168], undefined, color);
      piece.box(m.glass, [0, 0.024, 0], [0.132, 0.054, 0.174]);
      piece.box(m.cream, [0, 0.052, 0.014], [0.076, 0.004, 0.039]);
    }
  }
  top.box(m.frame, [0, 0.008, r + 0.007], [0.147, 0.096, 0.009], [-0.27, 0, 0]);
  top.box(m.cream, [0, 0.026, r + 0.009], [0.086, 0.006, 0.004]);
}

export function standingSign(m, heading, subheading) {
  const sign = new Model();
  sign.box(m.frame, [0, 0.014, 0], [0.44, 0.027, 0.398]);
  sign.rod(m.frame, [0, 0.02, 0], [0, 1.71, 0], 0.014);
  sign.box(m.frame, [0, 1.363, 0], [0.458, 0.782, 0.03]);
  sign.box(m.plain, [0, 1.363, 0.017], [0.435, 0.757, 0.009], undefined, 0x397362);
  m.letters(sign, heading, [0, 1.677, 0.023], 0.301, 0.074, 'white');
  m.letters(sign, subheading, [0, 1.622, 0.023], 0.393, 0.066, 'white');
  for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.123, y = 1.52 - j * 0.105;
    sign.put(plane, m.cream, [x, y - 0.041, 0.023], [0.071, 0.003, 1]);
    sign.put(squash, m.produce, [x, y, 0.024], [0.024, 0.025, 0.002], undefined, [0xf8b426, 0xb5222d, 0xe17e3e, 0xaabe40][(i + j) % 4]);
  }
  const back = sign.child([0, 0, -0.017], [0, Math.PI, 0]);
  back.box(m.plain, [0, 1.363, 0], [0.435, 0.757, 0.009], undefined, 0x537d44);
  m.letters(back, 'MANOR FOOD', [0, 1.674, 0.007], 0.372, 0.082, 'white');
  for (let j = 0; j < 4; j++) {
    const y = 1.528 - j * 0.137;
    back.box(m.cream, [0, y, 0.007], [0.392, 0.124, 0.003]);
    back.put(squash, m.produce, [-0.124, y, 0.011], [0.047, 0.047, 0.003], undefined, [0x8b9f4f, 0x87432e, 0xbb7929, 0xcc4a22][j]);
    for (let i = 0; i < 3; i++) back.box(m.dark, [0.064, y + 0.014 - 0.019 * i, 0.011], [0.169, 0.006, 0.003]);
  }
  return sign;
}

export function cartsAndScales(m, place, vegetables) {
  const { cart, gift, citrus, north, veg, fruit, appleFace, market } = room;
  const exotic = createCart(m, { includeFloorBaskets: false });
  place('charrette', exotic, cart, 2.22, 1.15, 1.48, { hudHost: true });
  place('gift-cart', giftCart(m, vegetables, gift.size), gift, 2.144 * gift.size[0], 1.126 * gift.size[2], 1.61);
  place('choux-scale', cabbageScale(m, vegetables), room.scale, 0.49, 0.421, 1.33, { type: 'scale' });
  place('fruit-sign', standingSign(m, 'Accords', 'fruits & fromages'),
    { x: cart.x + 0.153, z: appleFace + 0.4, yaw: 0.48 }, 0.46, 0.4, 1.76, { type: 'market-sign', thin: true });
  place('gift-baskets', vegetableBaskets(m, vegetables), { x: market.x + 5.27, z: veg - 0.801 }, 0.984, 0.97, 0.994);
  const pumpkins = new Model(), nuts = new Model();
  basket(pumpkins, m, -0.27, -0.015, 0.267, 0.766, 'slices', 12);
  basket(pumpkins, m, 0.25, -0.231, 0.277, 0.82, 'pumpkin', 4);
  basket(pumpkins, m, 0.242, 0.301, 0.244, 0.635, 'slices', 482);
  place('pumpkin-baskets', pumpkins, { x: market.x + 5.521, z: north + 0.687 }, 1.09, 1.101, 1.02);
  const snack = new Model();
  basket(snack, m, 0, 0, 0.17, 0.46, 'green', 148);
  place('berry-basket', snack, { x: citrus - 0.219, z: north + 0.694 }, 0.35, 0.35, 0.59, { radius: 0.17 });
  basket(nuts, m, 0, -0.221, 0.219, 0.895, 'nuts', 372);
  basket(nuts, m, 0, 0.248, 0.214, 0.657, 'nuts', 532);
  place('nut-baskets', nuts, { x: citrus + 4.505, z: north + 1.001 }, 0.446, 0.924, 1.02);
  for (const [id, x, z, yaw] of [
    ['berry-scale', citrus - 0.261, north + 0.09, -quarter + 0.24],
    ['fruit-scale', citrus - 0.275, fruit - 0.02, -quarter - 0.32],
    ['citrus-scale', citrus + 3.962, north + 1.045, 0],
  ]) place(id, makeScale(m), { x, z, yaw }, 0.4, 0.41, 1.36, { type: 'scale' });
  return exotic;
}

import * as THREE from 'three';
import { chassis } from '../../cart.js';
import { lathe, Model, plane, randomSource, tau, tubes } from '../../model.js';
import { batch, patch, print, variation } from './surfaces.js';

const level = 0.864;
const glass = lathe([[0, 0], [0.042, 0], [0.049, 0.006], [0.05, 0.014], [0.05, 0.101],
  [0.049, 0.111], [0.045, 0.118], [0.043, 0.126], [0, 0.126]], 24);
const lid = lathe([[0, 0.12], [0.044, 0.12], [0.047, 0.123], [0.047, 0.133], [0.0445, 0.1365],
  [0.039, 0.1365], [0.037, 0.135], [0, 0.135]], 28);
const seal = new THREE.TorusGeometry(0.046, 0.001, 4, 24);
function wrap(angle, height, cols) {
  return patch(cols, 2, (u, v) => {
    const a = (u - 0.5) * angle;
    return [Math.sin(a), v * height, Math.cos(a)];
  });
}
const label = wrap(2.19, 0.044, 16), labelBack = wrap(2.812, 0.044, 20);
const contents = wrap(tau / 3, 0.114, 10);
const band = new THREE.CylinderGeometry(0.0502, 0.0502, 0.044, 32, 1, true);
const brass = new THREE.SphereGeometry(1, 8, 5);
const bow = tubes([-1, 1].map((side) => Array.from({ length: 19 }, (_, i) => {
  const a = tau * i / 18;
  return [side * 0.027 * (1 - Math.cos(a)), 0.018 * Math.sin(a) + side * 0.009 * (1 - Math.cos(a)), 0.007 * Math.sin(a / 2)];
})), 0.0017, 5);

const slice = patch(8, 4, (u, v) => {
  const a = tau * u, r = v === 0 || v === 1 ? 0 : v === 0.5 ? 1 : 0.89;
  const soft = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.47);
  const x = r * soft(Math.sin(a));
  return [x, soft(v * 2 - 1) + 0.114 * x, r * soft(Math.cos(a)) - 0.55 * x * x];
});

function cardons(root, m, goods, paint, rand) {
  for (let k = 0; k < 3; k++) {
    paint.goods(root, contents, print.jar, [0, 0.004, 0], [0.045, 1, 0.045], [0, k * tau / 3, 0], 0xf1dc8c);
  }
  // Cardoon sections under the glass. A short rounded cut is recognisable
  // through both clear bands above and below the paper.
  for (let j = 0; j < 3; j++) for (let i = 0; i < 10; i++) {
    const a = (i + 0.236 * rand()) * tau / 10 + j * 0.37;
    const piece = root.child([0, 0, 0], [0, a, 0]);
    const y = [0.018, 0.083, 0.098][j] + 0.014 * (rand() - 0.5);
    piece.put(slice, m.pack, [0, y, j === 1 ? 0.0432 : 0.0426], [0.011 + 0.008 * rand(), 0.007 + 0.006 * rand(), 0.0048],
      [0.29 * rand() - 0.19, 0.187 * rand() - 0.098, rand() * 1.71 - 0.84],
      variation(rand, i % 3 ? 0xe1bf62 : 0xf1dd87, 0.45, j === 1 ? 0.834 : 0.62));
  }
  root.put(glass, goods.brine, [0, 0, 0]);
  root.put(seal, goods.brine, [0, 0.008, 0], [1, 1, 2.5], [Math.PI / 2, 0, 0]);
  root.put(band, goods.label, [0, 0.056, 0]);
  paint.goods(root, label, print.cardons, [0, 0.034, 0], [0.0506, 1, 0.0506]);
  paint.goods(root, labelBack, print.verso, [0, 0.034, 0], [0.0506, 1, 0.0506], [0, Math.PI, 0]);
  root.put(lid, goods.lid, [0, 0, 0]);
  root.put(seal, m.iron, [0, 0.122, 0], undefined, [Math.PI / 2, 0, 0]);
  root.box(goods.lid, [-0.049, 0.112, 0], [0.003, 0.044, 0.012], [0, 0, -0.093]);
  root.box(goods.label, [-0.0507, 0.112, 0], [0.001, 0.038, 0.007], [0, 0, -0.093]);
}

function timberBox(model, m, paint, w, h, d, rand) {
  for (const s of [-1, 1]) for (const side of [-1, 1]) {
    model.box(m.pine, [s * (w / 2 - 0.017), h / 2, side * (d / 2 - 0.017)], [0.021, h - 0.01, 0.021]);
  }
  const rows = Math.round(h / 0.063);
  for (let row = 0; row < rows; row++) for (const s of [-1, 1]) {
    const y = (row + 0.5) * h / rows;
    const color = variation(rand, 0xffe8c9, 0.22);
    model.box(m.pine, [0, y, s * (d / 2 - 0.005)], [w - 0.02, h / rows - 0.012, 0.01], undefined, color);
    paint.goods(model, plane, print.pine, [0, y, s * (d / 2 + 0.0003)], [w - 0.024, h / rows - 0.0125, 1],
      [0, s === 1 ? 0 : Math.PI, Math.PI * (row % 2)], color);
    model.box(m.pine, [s * (w / 2 - 0.005), y, 0], [0.01, h / rows - 0.012, d], undefined, color);
    for (const end of [-1, 1]) {
      model.put(brass, m.iron, [end * (w / 2 - 0.021), y, s * (d / 2 + 0.0006)], [0.002, 0.002, 0.0009]);
    }
  }
  for (let i = 0; i < 6; i++) {
    model.box(m.pine, [0, h - 0.006, (i - 2.5) * d / 6], [w, 0.012, d / 6 - 0.007], undefined, 0xffedcf);
  }
}

function gift(root, m, goods, paint, tile, w, h, withBow) {
  root.box(goods.label, [0, 0, 0], [w, h, 0.028]);
  root.box(m.oak, [0, 0, 0.013], [w - 0.011, h - 0.011, 0.007], undefined, 0x9c744f);
  paint.goods(root, plane, tile, [0, 0, 0.017], [w - 0.014, h - 0.015, 1]);
  root.box(m.glass, [0, 0, 0.018], [w - 0.013, h - 0.014, 0.001]);
  for (const s of [-1, 1]) {
    root.box(m.pine, [0, s * (h / 2 - 0.003), 0.016], [w, 0.006, 0.009]);
    root.box(m.pine, [s * (w / 2 - 0.003), 0, 0.016], [0.006, h, 0.009]);
  }
  root.box(goods.brass, [0, 0, 0], [0.005, h + 0.001, 0.044]);
  if (withBow) {
    root.box(goods.brass, [0, 0, 0], [w + 0.001, 0.004, 0.044]);
    root.put(bow, goods.brass, [0, 0, 0.022], [0.76, 0.83, 1]);
    root.put(brass, goods.brass, [0, 0, 0.024], [0.008, 0.007, 0.007]);
  }
}

export function giftCart(m, goods, size) {
  const base = new Model(), paint = batch(goods), rand = randomSource(7451);
  chassis(base.child([0, 0, 0], undefined, size), m, size.map((factor) => 1 / factor));
  const deck = base.child([0, level, 0]);
  // The three slatted risers face the choux. The paper gift boxes remain
  // accessible from the main aisle, along the other long edge of the cart.
  for (const s of [-1, 0, 1]) {
    const h = s ? 0.247 : 0.469, cols = s ? 3 : 5;
    const block = deck.child([s * 0.522, 0, -0.209]);
    timberBox(block, m, paint, s ? 0.387 : 0.643, h, 0.365, rand);
    for (let layer = 0; layer < 2; layer++) {
      const n = cols - layer;
      for (let i = 0; i < n; i++) for (let j = 0; j < 3 - layer; j++) {
        const x = (i + 0.5 - n / 2) * 0.109;
        const z = (j - 1 + layer * 0.5) * 0.108;
        const yaw = i === 0 && s === -1 ? -1.96 : j === 0 ? Math.PI : 0;
        const angle = (rand() - 0.5) * 0.68 + (rand() < 0.16 ? Math.PI : 0);
        const y = h + layer * 0.137;
        cardons(block.child([x, y, z], [0, yaw + angle, 0]), m, goods, paint, rand);
        if (!layer) goods.contact(block, x, y, z, 0.131, 0.133);
      }
    }
    if (s) gift(block.child([s * 0.228, 0.114, 0], [-0.19, s * Math.PI / 2, 0, 'YXZ']),
      m, goods, paint, print.fruits, 0.239, 0.223, true);
  }
  // Gift assortment from the reverse angle. Keep the taller centre
  // support in view, with a shallow shelf above the front row of boxes.
  deck.box(m.pine, [0, 0.249, 0.01], [0.639, 0.019, 0.093]);
  for (const i of [-1, 0, 1]) {
    const slot = deck.child([i * 0.199, 0.355, 0.008], [-0.115, 0, 0]);
    gift(slot, m, goods, paint, i ? print.squares : print.nuts, 0.184, 0.187, false);
  }
  const assortments = [
    [print.fruits, 0.268, 0.237],
    [print.candied, 0.178, 0.16, print.corbeille],
    [print.jelly, 0.168, 0.146, print.dattes],
    [print.sweets, 0.153, 0.147, print.massepain],
    [print.squares, 0.138, 0.148],
    [print.croquant, 0.178, 0.242],
    [print.citrus, 0.224, 0.238, print.collection],
    [print.figs, 0.24, 0.207],
  ];
  const pitch = 0.011;
  let left = -(assortments.reduce((w, [, width]) => w + width, 0) + pitch * (assortments.length - 1)) * 0.5;
  for (const [tile, width, height, slate] of assortments) {
    const x = left + width / 2;
    const tilt = -0.346 - rand() * 0.078;
    for (let j = 0; j < 8; j++) {
      const y = 0.008 + height * 0.5 * Math.cos(tilt);
      const slot = deck.child([x, y, 0.325 - j * 0.0385], [tilt, (rand() - 0.5) * 0.022, 0]);
      if (j === 0) gift(slot, m, goods, paint, tile, width, height, tile === print.citrus || tile === print.fruits);
      else {
        slot.box(goods.label, [0, 0, 0], [width, height, 0.031], undefined, variation(rand, tile === print.croquant ||
          tile === print.figs ? 0xc9976c : 0xffe9bf, 0.147));
        slot.box(goods.brass, [0, 0, 0], [0.004, height + 0.001, 0.032]);
        slot.box(m.oak, [0, height / 2, 0], [width - 0.018, 0.002, 0.003], undefined, 0x835f42);
      }
    }
    if (slate) {
      const clip = deck.child([x, 0.026, 0.456], [-0.55, 0, 0]);
      clip.box(m.frame, [0, 0, 0], [0.115, 0.075, 0.008]);
      clip.box(m.frame, [0, -0.04, -0.009], [0.039, 0.059, 0.008]);
      paint.goods(clip, plane, slate, [0, 0, 0.0044], [0.111, 0.071, 1]);
    }
    left += width + pitch;
  }
  paint.finish();
  return base;
}

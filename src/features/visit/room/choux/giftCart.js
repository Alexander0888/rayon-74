import * as THREE from 'three';
import { chassis } from '../../cart.js';
import { Model, plane, randomSource, tau, tubes } from '../../model.js';
import { batch, print, variation } from './surfaces.js';
import { cardonJar, jarHeight } from './cardons.js';

const level = 0.864;
const brass = new THREE.SphereGeometry(1, 8, 5);
const bow = tubes([-1, 1].map((side) => Array.from({ length: 19 }, (_, i) => {
  const a = tau * i / 18;
  return [side * 0.027 * (1 - Math.cos(a)), 0.018 * Math.sin(a) + side * 0.009 * (1 - Math.cos(a)), 0.007 * Math.sin(a / 2)];
})), 0.0017, 5);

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
  const filling = randomSource(152834);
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
        const y = h + layer * jarHeight;
        // The filling uses the second sample of each (jar, stalks) angle pair.
        filling();
        cardonJar(block.child([x, y, z], [0, yaw + angle, 0]), goods, tau * filling());
        // Keep the original jar orientations, wood and gifts after replacing
        // three rows of ten individually varied pieces with one shared mesh.
        for (let draw = 0; draw < 3 * 10 * 8; draw++) rand();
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

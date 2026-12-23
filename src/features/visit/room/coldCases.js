import * as THREE from 'three';
import { Model, cylinder, lathe, randomSource } from '../model.js';
import { batch, dot, print } from './choux/surfaces.js';
import { fourM, juiceCase, pizzaCase } from './fourM/cabinet.js';
import { coldShelves } from '../bakery/layout.js';
import { quarter, room } from './plan.js';

const flask = lathe([[0.001, 0], [0.026, 0], [0.03, 0.008], [0.03, 0.096],
  [0.029, 0.107], [0.016, 0.129], [0.015, 0.155], [0, 0.155]], 10);

function juice(row, m, span, start, y, front, depth, seed, fresh = false) {
  const colors = [0xf5af14, 0xfab644, 0xeac37e, 0x91b65c, 0xebda9d, 0xd0db99, 0xb7434e, 0xf9e6cd];
  const caps = [0xffaf13, 0x263369, 0xfef7ea, 0x19815e, 0x822555, 0xac207a, 0xb64344, 0x1f5787];
  const count = Math.floor(span / 0.071);
  for (let i = 0; i < count; i++) {
    const x = start + (i + 0.5) * span / count;
    const type = (Math.floor(i * 8 / count) + seed) % 8;
    const flavour = fresh ? [0xf99c04, 0xffc424, 0xf89409, 0x98a049, 0xf89e17, 0xfad780, 0xf1841d, 0xd63443][type] : colors[type];
    for (let j = 0; j < depth; j++) {
      const z = front - 0.053 - 0.071 * j;
      row.put(flask, m.pack, [x, y, z], undefined, undefined, flavour);
      row.put(cylinder, m.pack, [x, y + 0.15, z], [0.017, 0.021, 0.017], undefined, caps[type]);
      if (j > 1) continue;
      if (fresh) {
        m.contact(row, x, y, z, 0.103, 0.106);
        row.put(cylinder, m.pack, [x, y + 0.061, z], [0.0306, 0.053, 0.0306], undefined, 0xf9ebcb);
        row.put(cylinder, m.pack, [x, y + 0.081, z], [0.031, 0.011, 0.031], undefined, flavour);
        row.put(cylinder, m.pack, [x, y + 0.061, z + 0.0308], [0.014, 0.002, 0.014], [quarter, 0, 0], flavour);
        continue;
      }
      row.put(cylinder, m.interior, [x, y + 0.061, z], [0.0306, 0.062, 0.0306]);
      row.box(m.pack, [x, y + 0.061, z + 0.031], [0.026, 0.027, 0.001], undefined, caps[type]);
    }
  }
}

function sidePane() {
  const side = new THREE.Shape();
  side.moveTo(-0.53, 0.59);
  side.lineTo(0.521, 0.59);
  side.lineTo(0.521, 0.713);
  side.lineTo(0.17, 1.56);
  side.lineTo(-0.53, 1.56);
  side.closePath();
  return new THREE.ShapeGeometry(side);
}
const endGlass = sidePane();

const bowl = new THREE.CylinderGeometry(0.088, 0.072, 0.062, 18);

// Provisional take-away corner. Keep it distinct from the packed meals
// farther down the counter, without assigning products or prices.
function takeAwayBowls(model, m, paint, start, y, front) {
  for (let i = 0; i < 12; i++) {
    const x = start + 0.125 + i * 0.185;
    for (let j = 0; j < 2; j++) {
      const z = front - 0.105 - j * 0.188;
      for (let k = 0; k < 2; k++) {
        const base = y + k * 0.069;
        model.put(bowl, m.pack, [x, base + 0.031, z], undefined, undefined, 0xb18868);
        const lid = i % 4 < 2 ? print.salad : print.bowl;
        paint.goods(model, dot, lid, [x, base + 0.063, z], [0.086, 0.086, 1], [-1.57, 0, 0.124 * (i % 3)]);
        model.put(cylinder, m.glass, [x, base + 0.066, z], [0.089, 0.006, 0.089]);
        model.box(m.cream, [x - 0.021, base + 0.07, z], [0.025, 0.001, 0.17]);
      }
    }
    if (i % 4 === 0) {
      for (const height of [0.026, 0.073, 0.115]) {
        model.box(m.frame, [x - 0.09, y + height, front - 0.196], [0.004, 0.004, 0.381]);
      }
      for (const dz of [0.008, 0.38]) model.box(m.frame, [x - 0.09, y + 0.057, front - dz], [0.004, 0.115, 0.004]);
    }
  }
}

// The return and the opposite drinks cases have full-depth shelves.
export function chilledCase(m, width, label, takeAway) {
  const model = new Model();
  const h = width / 2;
  model.box(m.frame, [0, 0.058, -0.01], [width - 0.017, 0.114, 0.981]);
  model.box(m.dark, [0, 0.31, -0.04], [width - 0.012, 0.445, 0.97]);
  const panels = Math.round(width / 1.2);
  for (let i = 0; i < panels; i++) {
    const span = width / panels, x = -h + span * (0.5 + i);
    model.box(m.wood, [x, 0.296, 0.48], [span - 0.005, 0.405, 0.094]);
    model.box(m.steel, [x - span * 0.399, 0.418, 0.528], [0.081, 0.031, 0.015]);
    model.box(m.frame, [x - span * 0.399, 0.416, 0.537], [0.039, 0.012, 0.009]);
  }
  model.box(m.satin, [0, 0.54, 0.01], [width, 0.08, 1.041]);
  model.box(m.frame, [0, 0.56, 0.526], [width, 0.028, 0.017]);
  model.box(m.dark, [0, 1.045, -0.50], [width - 0.01, 0.981, 0.06]);
  model.box(m.wood, [0, 1.534, -0.175], [width, 0.102, 0.72]);
  model.box(m.cool, [0, 1.479, 0.117], [width - 0.015, 0.008, 0.042]);
  model.box(m.glass, [0, 0.665, 0.516], [width, 0.144, 0.011]);
  model.box(m.steel, [0, 0.734, 0.516], [width, 0.006, 0.013]);
  m.letters(model, label, [0, 1.534, 0.187], label.length * 0.054 + 0.07, 0.111, 'wood');
  for (const s of [-1, 1]) {
    model.put(endGlass, m.glass, [s * (h - 0.009), 0, 0], undefined, [0, -quarter, 0]);
    model.box(m.wood, [s * (h - 0.01), 0.295, 0], [0.017, 0.402, 1.047]);
    model.box(m.frame, [s * (h - 0.012), 1.045, -0.516], [0.024, 0.938, 0.027]);
    model.rod(m.frame, [s * (h - 0.009), 1.52, 0.176], [s * (h - 0.009), 0.709, 0.519], 0.011);
  }

  const paint = takeAway && batch(takeAway);
  coldShelves.forEach(({ y, front }, tier) => {
    model.box(m.satin, [0, y - 0.02, (front - 0.47) / 2], [width - 0.023, 0.039, front + 0.47]);
    model.box(m.satin, [0, y - 0.017, front], [width - 0.023, 0.042, 0.019]);
    model.box(m.cool, [0, y - 0.039, front - 0.013], [width - 0.032, 0.007, 0.023]);
    for (let x = -h + 0.152; x < h; x += 0.296) {
      model.box(m.interior, [x, y - 0.016, front + 0.012], [0.079, 0.028, 0.004]);
      model.box(m.dark, [x, y - 0.015, front + 0.015], [0.037, 0.008, 0.002]);
    }
    if (takeAway) {
      if (tier < 2) takeAwayBowls(model, m, paint, -h, y, front);
      const colors = [0x985641, 0xa77b53, 0xcc7848, 0x839449];
      const count = Math.floor(width / 0.248);
      for (let j = 0; j < 2; j++) for (let i = tier < 2 ? 9 : 0; i < count; i++) {
        const pos = [(i + 0.5 - count / 2) * 0.248, y, front - j * 0.235 - 0.119];
        const tray = model.child(pos, [0.087, 0, 0]);
        tray.box(m.frame, [0, 0.043, 0], [0.236, 0.063, 0.219]);
        tray.box(m.pack, [0, 0.076, 0], [0.206, 0.01, 0.197], undefined, colors[(tier + Math.floor(i / 3)) % colors.length]);
        tray.box(m.glass, [0, 0.086, 0], [0.23, 0.02, 0.211]);
        tray.box(m.cream, [0.043, 0.098, 0], [0.065, 0.003, 0.211]);
      }
    } else juice(model, m, width - 0.04, -h + 0.02, y, front, 3, tier);
  });
  paint?.finish();
  return model;
}

export function coldWall(m, width, height, panels, label) {
  const model = new Model(), pitch = width / panels;
  const rand = randomSource(332);
  const colors = [0xe8e4ce, 0xf3eff6, 0x97c296, 0xedc78f, 0xbad1ea, 0xecd2d3, 0xc66166, 0x6e879d, 0x7e9293, 0xf6f6ec];
  model.box(m.charcoal, [0, height / 2, -0.35], [width, height, 0.176]);
  for (const edge of [-1, 1]) model.box(m.frame, [(width / 2 - 0.022) * edge, height / 2, -0.012], [0.041, height, 0.876]);
  model.box(m.dark, [0, 0.116, 0], [width, 0.224, 0.857]);
  model.box(m.frame, [0, height - 0.051, 0], [width, 0.102, 0.841]);
  model.box(m.steel, [0, 0.127, 0.402], [width, 0.157, 0.039]);
  if (label) {
    model.box(m.frame, [0, height + 0.371, -0.187], [2.12, 0.562, 0.054]);
    m.letters(model, label, [0, height + 0.37, -0.156], 1.881, 0.327);
  }
  for (let col = 0; col < panels; col++) {
    const x = pitch * (col + 0.5) - width / 2;
    const bay = model.child([x, 0, 0]);
    bay.box(m.glass, [0, height / 2 + 0.06, 0.41], [pitch - 0.015, height - 0.32, 0.011]);
    bay.box(m.steel, [-pitch / 2, height / 2, 0.398], [0.019, height - 0.27, 0.045]);
    bay.box(m.cool, [pitch / 2 - 0.018, height / 2 + 0.06, 0.364], [0.008, height - 0.32, 0.02]);
    bay.box(m.frame, [pitch * 0.43, 1.012, 0.439], [0.018, 0.49, 0.032]);
    for (let row = 0; row < 7; row++) {
      const y = 0.237 + row * ((height - 0.341) / 7);
      bay.box(m.satin, [0, y - 0.016, 0.13], [pitch, 0.031, 0.501]);
      bay.box(m.cool, [0, y - 0.024, 0.36], [pitch - 0.008, 0.009, 0.027]);
      const n = 5 + row % 3;
      for (let i = 0; i < n; i++) {
        const itemX = ((i + 0.5) / n - 0.5) * pitch;
        const itemH = 0.13 + 0.087 * rand(), color = colors[Math.floor(rand() * colors.length)];
        bay.box(m.interior, [itemX, y + itemH / 2, 0.182], [pitch / n - 0.012, itemH, 0.272], undefined, color);
        bay.box(m.pack, [itemX, y + itemH / 2, 0.319], [pitch / n - 0.021, itemH * 0.38, 0.003],
          undefined, colors[(i + row + col) % colors.length]);
      }
    }
  }
  return model;
}

export function refrigeratorLine(m, place, cold) {
  const { pivot, face, bounds, chilledWidth, pizzaWidth } = room;
  const fixed = { fixed: true };
  place('herbes-4m', fourM(cold), { x: pivot + chilledWidth / 2, z: face - 0.53 },
    chilledWidth - 0.001, 1.06, 1.59, fixed);
  place('pizzas', pizzaCase(cold), { x: pivot + chilledWidth + pizzaWidth / 2, z: face - 0.53 },
    pizzaWidth - 0.001, 1.06, 1.89, fixed);
  const depth = face - 1.06 - 1.35;
  place('jus', juiceCase(cold, depth, juice), { x: pivot + 0.53, z: face - 1.07 - depth / 2, yaw: -quarter },
    depth, 1.06, 1.59, fixed);
  const width = -2.22 - bounds.left;
  place('cremerie', coldWall(m, width, 2.19, 9, 'CRÈMERIE'), { x: bounds.left + width / 2, z: 0.54 },
    width, 0.92, 2.2, fixed);
}

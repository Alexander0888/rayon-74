import * as THREE from 'three';
import { Model, cylinder, lathe, plane, randomSource } from '../model.js';
import { coldShelves } from '../bakery/layout.js';
import { quarter, room } from './plan.js';

const flask = lathe([[0.001, 0], [0.026, 0], [0.03, 0.008], [0.03, 0.096],
  [0.029, 0.107], [0.016, 0.129], [0.015, 0.155], [0, 0.155]], 10);

function juice(row, m, span, start, y, front, depth, seed) {
  const colors = [0xf5af14, 0xfab644, 0xeac37e, 0x91b65c, 0xebda9d, 0xd0db99, 0xb7434e, 0xf9e6cd];
  const caps = [0xffaf13, 0x263369, 0xfef7ea, 0x19815e, 0x822555, 0xac207a, 0xb64344, 0x1f5787];
  const count = Math.floor(span / 0.071);
  for (let i = 0; i < count; i++) {
    const x = start + (i + 0.5) * span / count;
    const type = (Math.floor(i * 8 / count) + seed) % 8;
    for (let j = 0; j < depth; j++) {
      const z = front - 0.053 - 0.071 * j;
      row.put(flask, m.pack, [x, y, z], undefined, undefined, colors[type]);
      row.put(cylinder, m.pack, [x, y + 0.15, z], [0.017, 0.021, 0.017], undefined, caps[type]);
      if (j > 1) continue;
      row.put(cylinder, m.interior, [x, y + 0.061, z], [0.0306, 0.062, 0.0306]);
      row.box(m.pack, [x, y + 0.061, z + 0.031], [0.026, 0.027, 0.001], undefined, caps[type]);
    }
  }
}

const pouch = new THREE.PlaneGeometry(1, 1, 7, 8);
const pos = pouch.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), y = pos.getY(i);
  const puff = Math.pow(Math.max(0, (1 - x * x * 4) * (1 - y * y * 4)), 0.49);
  pos.setXYZ(i, x * (1.0 - puff * 0.11), y, 0.43 * puff + 0.043 * Math.sin(41 * x + 11 * y) * (1.1 - puff));
}
pouch.computeVertexNormals();

function saladBags(model, m, start, span, y, front, tier, rand) {
  const colors = [0x8fc65a, 0x65b238, 0x2b8b3e, 0x187033, 0x81b63b, 0x12663f, 0x44933c];
  const labels = [0xf0eee0, 0xfae5b9, 0xfeeee7, 0xf3f4ca, 0xffdd7c];
  const count = Math.floor(span / 0.202);
  const step = span / count;
  const depth = [4, 3, 3, 2][tier];
  for (let i = 0; i < count; i++) {
    const x = start + (i + 0.5) * step;
    const green = colors[(i + tier * 2) % colors.length];
    const clear = tier >= 2 && i % 6 !== 0;
    model.box(m.steel, [x - step / 2, y + 0.016, front - 0.087 * depth], [0.003, 0.034, 0.149 * depth]);
    for (let j = 0; j < depth; j++) {
      const pos = [x + (rand() - 0.5) * 0.008, y + 0.073, front - 0.123 - j * 0.146];
      const bag = model.child(pos, [-0.88 + 0.08 * rand(), 0, (rand() - 0.5) * 0.052]);
      bag.box(m.pack, [0, 0, -0.008], [step * 0.83, 0.189, 0.039], undefined, green);
      bag.put(pouch, m.pack, [0, 0, 0.014], [step * 0.95, 0.219, 0.105], undefined, clear ? 0xadcd77 : green);
      for (const side of [-1, 1]) {
        bag.box(m.pack, [0, side * 0.101, 0.019], [step * 0.96, 0.014, 0.004], undefined, clear ? 0xf0edd6 : green);
      }
      if (j > 1) continue;
      bag.box(m.interior, [0.012, 0.011, 0.062], [clear ? 0.076 : 0.11, 0.083, 0.002], undefined, labels[i % labels.length]);
      bag.box(m.pack, [0.012, 0.033, 0.064], [0.062, 0.013, 0.0015], undefined, clear ? 0x6d9341 : 0x316330);
      bag.box(m.pack, [0.012, 0.007, 0.064], [0.038, 0.019, 0.0015], undefined, green);
    }
  }
}

function pizzas(model, m, width, y, front, tier) {
  const count = Math.floor(width / 0.3);
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5 - count / 2) * width / count;
    for (let j = 0; j < (tier < 1 ? 3 : 2); j++) {
      const pizza = model.child([x, y + 0.067, front - 0.148 - j * 0.255], [0.32, 0, 0]);
      pizza.put(cylinder, m.interior, [0, 0, 0], [0.139, 0.028, 0.139], undefined, 0xf5d5a6);
      pizza.put(cylinder, m.pack, [0, 0.015, 0], [0.119, 0.008, 0.119], undefined, i % 2 ? 0xe6aa6c : 0xce7845);
      for (let k = 0; k < 6; k++) {
        pizza.put(cylinder, m.pack, [0.085 * Math.cos(k), 0.022, 0.085 * Math.sin(k)], [0.024, 0.006, 0.024],
          undefined, k % 2 ? 0xf2d69b : 0xc55232);
      }
      pizza.box(m.interior, [0, 0.027, 0], [0.067, 0.003, 0.261]);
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

// Shared section through the salad, pizza, juice and drinks cases. All four shelf
// fronts line up with the existing pastry case, including the recessed top rail.
export function chilledCase(m, width, label) {
  const model = new Model();
  const random = randomSource(913);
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

  coldShelves.forEach(({ y, front }, tier) => {
    model.box(m.satin, [0, y - 0.02, (front - 0.47) / 2], [width - 0.023, 0.039, front + 0.47]);
    model.box(m.satin, [0, y - 0.017, front], [width - 0.023, 0.042, 0.019]);
    model.box(m.cool, [0, y - 0.039, front - 0.013], [width - 0.032, 0.007, 0.023]);
    for (let x = -h + 0.152; x < h; x += 0.296) {
      model.box(m.interior, [x, y - 0.016, front + 0.012], [0.079, 0.028, 0.004]);
      model.box(m.dark, [x, y - 0.015, front + 0.015], [0.037, 0.008, 0.002]);
    }
    if (label === 'Herbes fraîches') {
      const drinks = tier < 2 ? 1.04 : 0;
      if (drinks) juice(model, m, drinks, -h + 0.016, y, front, 6, tier);
      saladBags(model, m, -h + drinks + 0.018, width - drinks - 0.036, y, front, tier, random);
    } else if (label === 'Pizzas') pizzas(model, m, width - 0.023, y, front, tier);
    else if (label === 'Traiteur') {
      const colors = [0x985641, 0xa77b53, 0xcc7848, 0x839449];
      const count = Math.floor(width / 0.248);
      for (let j = 0; j < 2; j++) for (let i = 0; i < count; i++) {
        const pos = [(i + 0.5 - count / 2) * 0.248, y, front - j * 0.235 - 0.119];
        const tray = model.child(pos, [0.087, 0, 0]);
        tray.box(m.frame, [0, 0.043, 0], [0.236, 0.063, 0.219]);
        tray.box(m.pack, [0, 0.076, 0], [0.206, 0.01, 0.197], undefined, colors[(tier + Math.floor(i / 3)) % colors.length]);
        tray.box(m.glass, [0, 0.086, 0], [0.23, 0.02, 0.211]);
        tray.box(m.cream, [0.043, 0.098, 0], [0.065, 0.003, 0.211]);
      }
    } else juice(model, m, width - 0.04, -h + 0.02, y, front, 3, tier);
  });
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

export function refrigeratorLine(m, place) {
  const { pivot, face, bounds, chilledWidth, pizzaWidth } = room;
  const fixed = { fixed: true };
  place('herbes-4m', chilledCase(m, chilledWidth, 'Herbes fraîches'), { x: pivot + chilledWidth / 2, z: face - 0.53 },
    chilledWidth - 0.001, 1.06, 1.59, fixed);
  place('pizzas', chilledCase(m, pizzaWidth, 'Pizzas'), { x: pivot + chilledWidth + pizzaWidth / 2, z: face - 0.53 },
    pizzaWidth - 0.001, 1.06, 1.59, fixed);
  const depth = face - 1.06 - 1.35;
  place('jus', chilledCase(m, depth, 'Boissons'), { x: pivot + 0.53, z: face - 1.07 - depth / 2, yaw: -quarter },
    depth, 1.06, 1.59, fixed);
  const width = -2.22 - bounds.left;
  place('cremerie', coldWall(m, width, 2.19, 9, 'CRÈMERIE'), { x: bounds.left + width / 2, z: 0.54 },
    width, 0.92, 2.2, fixed);
}

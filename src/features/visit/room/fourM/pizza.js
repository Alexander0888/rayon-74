import * as THREE from 'three';
import { ball, cylinder, lathe, plane, randomSource, rounded } from '../../model.js';
import { bayWidth, capFront, capHeight, caseBack, shelves } from './layout.js';
import { patches } from './surface.js';

const half = Math.PI / 2;
// The crust, tray and wrap have different edges and thicknesses. Vary the
// rotation of the labels independently from the slope of the shelf.
const crust = lathe([[0, 0], [0.86, 0], [0.974, 0.002], [1, 0.006], [0.994, 0.014],
  [0.975, 0.019], [0.94, 0.023], [0.87, 0.024], [0, 0.023]], 36);
const face = patches();
face.add(36, 6, (u, v) => {
  const a = u * Math.PI * 2, x = Math.cos(a) * v, y = Math.sin(a) * v;
  const ripple = 0.00094 * Math.sin(a * 8 + v * 8) + 0.0006 * Math.sin(23 * a - 21 * v);
  return [x, y, (0.008 + ripple) * (1 - v * v) + 0.0015 * v, (x + 1) / 2, (y + 1) / 2];
}, true);
const topping = face.finish();

function pizza(root, m, batch, radius, type, spin) {
  const group = root.child([0, 0, 0], [0, spin, 0]);
  group.put(cylinder, m.pack, [0, 0.001, 0], [radius * 1.014, 0.002, radius * 1.014], undefined, 0xdeca9f);
  group.put(crust, m.pack, [0, 0.002, 0], [radius, 1, radius], undefined, 0xd28e59);
  const scale = [radius * 0.966, radius * 0.966, 1];
  batch.put(group, topping, m.pizzas, type, [0, 0.025, 0], scale, [-half, 0, 0]);
  group.put(topping, m.cellophane, [0, 0.0254, 0], scale, [-half, 0, 0]);
}

const stock = [
  [0, 1, 2, 3, 7, 7, 0, 3],
  [0, 1, 1, 2, 2, 3, 7, 7, 0, 0],
  [2, 6, 6, 7, 7, 3, 3, 2],
  [4, 5, 4, 4, 5, 5, 4, 5, 4, 4],
];

export function pizzaRows(model, m, batch) {
  const rand = randomSource(1716);
  for (const [tier, row] of stock.entries()) {
    const { z, y } = shelves[tier];
    const step = (2 * bayWidth - 0.048) / row.length;
    const count = [3, 2, 1, 1][tier];
    const radius = tier === 3 ? 0.107 : tier === 0 ? 0.135 : tier === 2 ? 0.141 : 0.117;
    const tilt = [0.16, 0.37, 0.387, 0.326][tier];
    // The second tray on the top shelf moves forward along the inclined normal.
    const inset = tier === 3 ? 0.041 : tier ? 0.029 : 0.008;
    const pitch = (z - caseBack - 0.029) / count;
    if (tier) {
      for (const x of [-0.625, 0.625]) {
        model.box(m.rack, [x, y + 0.003, (z + caseBack) * 0.5], [1.226, 0.006, z - caseBack - 0.026]);
        model.box(m.rack, [x, y + 0.023, z - 0.014], [1.226, 0.044, 0.006]);
      }
    }
    for (const [i, type] of row.entries()) {
      const x = step * (i + 0.5 - row.length / 2);
      for (let j = 0; j < count; j++) {
        const slope = tilt + (rand() - 0.5) * 0.025;
        const pz = z - inset - radius * Math.cos(slope) - j * pitch;
        const py = y + (tier ? 0.0065 : 0.001) + radius * 1.014 * Math.sin(slope);
        m.contact(model, x, y + (tier ? 0.006 : 0), pz + 0.013, radius * 2.37, radius * 2.08);
        const base = model.child([x, py, pz], [slope, 0, 0]);
        const stack = tier === 3 ? 2 : 1;
        for (let h = 0; h < stack; h++) {
          pizza(base.child([0, h * 0.034, 0]), m, batch, radius, type, (rand() - 0.5) * 0.422);
        }
      }
    }
  }
}

const grinder = lathe([[0, 0], [0.029, 0], [0.03, 0.005], [0.028, 0.045], [0.023, 0.056],
  [0.031, 0.064], [0.026, 0.078], [0.018, 0.082], [0.018, 0.103],
  [0.026, 0.108], [0.031, 0.122], [0.028, 0.148], [0.014, 0.155], [0, 0.155]], 18);
const jar = lathe([[0, 0], [0.033, 0], [0.037, 0.005], [0.037, 0.125],
  [0.032, 0.139], [0.032, 0.151], [0, 0.151]], 24);
const surface = patches();
surface.add(24, 1, (u, v) => {
  const a = (u - 0.5) * 2.79;
  return [0.0374 * Math.sin(a), 0.014 + v * 0.108, 0.0374 * Math.cos(a)];
});
const jarLabel = surface.finish();

// The flour, grinders and red gift box sit on the wooden cap, just beyond BIO.
export function pizzaTop(model, m, batch) {
  const cap = model.child([-0.82, capHeight, capFront - 0.107]);
  function shadow(x, z, w, d) { m.contact(cap, x, 0, z, w * 1.65, d * 1.65); }
  for (const [i, tint] of [0xb40014, 0x114520].entries()) {
    const x = -0.22 + i * 0.074;
    cap.put(grinder, m.pack, [x, 0, -0.009], undefined, undefined, tint);
    cap.put(cylinder, m.frame, [x, 0.154, -0.009], [0.02, 0.008, 0.02]);
    cap.put(cylinder, m.satin, [x, 0.161, -0.009], [0.006, 0.006, 0.006]);
    shadow(x, 0, 0.066, 0.065);
  }
  for (const [i, tint] of [0x69602d, 0x251919].entries()) {
    const x = -0.068 + i * 0.085;
    cap.put(jar, m.pack, [x, 0, 0], undefined, undefined, tint);
    cap.put(jar, m.lacquer, [x, 0, 0], [1.011, 1, 1.011]);
    cap.put(cylinder, m.cream, [x, 0.151, 0], [0.035, 0.014, 0.035]);
    batch.put(cap, jarLabel, m.pizzas, 8 + i, [x, 0, 0]);
    shadow(x, 0, 0.089, 0.089);
  }
  for (let i = 0; i < 3; i++) {
    const x = [0.12, 0.128, 0.289][i], z = i === 1 ? -0.102 : -0.009;
    const pack = cap.child([x, i === 2 ? 0.062 : 0.101, z], [0, -0.115 * i, i === 2 ? half : 0]);
    pack.put(rounded, m.cream, [0, 0, 0], [0.116, 0.198, 0.078]);
    batch.put(pack, plane, m.pizzas, 10, [0, 0, 0.04], [0.104, 0.177, 1]);
    pack.box(m.pack, [0, 0.013, 0], [0.117, 0.038, 0.0785], undefined, 0x2f6b37);
    pack.box(m.cream, [0, 0.099, -0.017], [0.116, 0.013, 0.045]);
    shadow(x, z, 0.145, 0.101);
  }
  const box = cap.child([0.43, 0, -0.141], [0, -0.097, 0]);
  box.put(rounded, m.pack, [0, 0.165, 0], [0.3, 0.33, 0.135], undefined, 0xb40017);
  box.box(m.pack, [0, 0.165, 0], [0.04, 0.332, 0.138], undefined, 0x7d0818);
  box.box(m.pack, [0, 0.154, 0], [0.302, 0.04, 0.139], undefined, 0x800519);
  for (const side of [-1, 1]) {
    box.put(ball, m.pack, [0.038 * side, 0.15, 0.084], [0.042, 0.021, 0.017], [0, 0, side * 0.54], 0x9d001e);
    box.put(ball, m.pack, [0.048 * side, 0.043, 0.117], [0.042, 0.043, 0.042], undefined, 0xb70c23);
  }
  shadow(0.43, -0.144, 0.396, 0.205);
}

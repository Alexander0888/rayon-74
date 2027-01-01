import { cylinder, lathe } from '../../../model.js';
import { bevel, line, shadow, soft } from './tools.js';

export function crate(model, m, x, y, z, w, h, d, light = false) {
  const tint = light ? 0xb8babe : 0x26252a;
  const c = model.child([x, y, z]);
  c.box(m.polymer, [0, 0.006, 0], [w, 0.012, d], undefined, tint);
  for (const s of [-1, 1]) {
    for (const level of [0.014, h - 0.013]) {
      c.box(m.polymer, [0, level, s * (d / 2 - 0.006)], [w, 0.019, 0.012], undefined, tint);
      c.box(m.polymer, [s * (w / 2 - 0.006), level, 0], [0.012, 0.019, d], undefined, tint);
    }
    for (const sign of [-1, 1])
      c.box(m.polymer, [sign * (w / 2 - 0.016), h / 2, s * (d / 2 - 0.016)], [0.028, h, 0.028], undefined, tint);
    for (let j = -5; j <= 5; j++) {
      c.box(m.polymer, [(j * (w - 0.036)) / 12, h / 2, s * (d / 2 - 0.009)], [0.012, h - 0.02, 0.01], undefined, tint);
      c.box(m.polymer, [s * (w / 2 - 0.008), h / 2, (j * (d - 0.034)) / 12], [0.01, h - 0.02, 0.012], undefined, tint);
    }
    for (let j = 1; j < 4; j++) {
      c.box(m.polymer, [0, (h * j) / 4, s * (d / 2 - 0.011)], [w, 0.009, 0.009], undefined, tint);
      c.box(m.polymer, [s * (w / 2 - 0.012), (h * j) / 4, 0], [0.009, 0.009, d], undefined, tint);
    }
    c.put(bevel, m.polymer, [0, h - 0.031, s * (d / 2 - 0.001)], [w * 0.48, 0.048, 0.009], undefined, tint);
    c.put(soft, m.dark, [0, h - 0.03, s * (d / 2 + 0.004)], [w * 0.32, 0.021, 0.004]);
  }
}

export function pot(model, m, x, y, z, r, h, finish = m.polished) {
  const g = model.child([x, y, z]);
  shadow(g, m, 0, 0, 0, 2.44 * r, 2.36 * r);
  const profile = [
    [0, 0],
    [r - 0.012, 0],
    [r - 0.004, 0.004],
    [r, 0.011],
    [r, h - 0.009],
    [r + 0.005, h - 0.006],
    [r + 0.006, h - 0.002],
    [r + 0.001, h],
    [r - 0.003, h - 0.007],
    [r - 0.004, 0.013],
    [r - 0.013, 0.008],
    [0, 0.008],
  ];
  g.put(lathe(profile, 42), finish, [0, 0, 0]);
  for (const s of [-1, 1]) {
    line(
      g,
      m.trim,
      0.005,
      [
        [s * (r - 0.008), h * 0.739, -0.045],
        [s * (r + 0.038), h * 0.795, -0.044],
        [s * (r + 0.052), h * 0.82, 0],
        [s * (r + 0.038), h * 0.795, 0.044],
        [s * (r - 0.008), h * 0.739, 0.045],
      ],
      16,
    );
  }
}

export function carton(model, m, x, y, z, w, h, d, open = false) {
  const box = model.child([x, y, z]);
  const kraft = 0xb27b4e;
  if (open) {
    for (const s of [-1, 1]) {
      box.box(m.polymer, [0, h / 2, s * (d / 2 - 0.003)], [w, h, 0.006], undefined, kraft);
      box.box(m.polymer, [s * (w / 2 - 0.003), h / 2, 0], [0.006, h, d - 0.012], undefined, 0xc99364);
    }
    box.box(m.polymer, [0, 0.004, 0], [w - 0.012, 0.008, d - 0.012], undefined, 0x765136);
  } else {
    box.put(bevel, m.polymer, [0, h / 2, 0], [w, h, d], undefined, kraft);
    box.put(soft, m.polymer, [0, h, d * 0.125], [w * 0.95, 0.002, 0.042], undefined, 0xc19668);
  }
  box.put(soft, m.polymer, [0, h - 0.021, d / 2 + 0.001], [w * 0.24, 0.023, 0.002], undefined, 0x482d20);
  for (let i = 0; i < 3; i++)
    box.box(m.polymer, [-0.31 * w, 0.023 + i * 0.007, d / 2 + 0.0005], [0.047, 0.003, 0.001], undefined, 0x66442a);
  shadow(box, m, 0, 0, 0, w * 1.18, d * 1.14);
}

export function cups(model, m, x, y, z, count) {
  const stack = model.child([x, y, z]);
  stack.put(
    lathe(
      [
        [0, 0],
        [0.027, 0],
        [0.036, 0.091],
        [0.038, 0.092],
        [0.038, 0.095],
        [0.035, 0.096],
        [0.033, 0.092],
        [0.025, 0.004],
        [0, 0.004],
      ],
      22,
    ),
    m.polymer,
    [0, 0, 0],
    undefined,
    undefined,
    0xc9cdd2,
  );
  for (let i = 1; i < count; i++) {
    stack.put(
      cylinder,
      m.polymer,
      [0, 0.094 + 0.006 * i, 0],
      [0.0378, 0.005, 0.0378],
      undefined,
      i % 2 ? 0xc7ced2 : 0xeeeef4,
    );
  }
  stack.put(cylinder, m.etched, [0, 0.091 + 0.006 * count, 0], [0.034, 0.001, 0.034]);
  stack.put(cylinder, m.pane, [0, 0.053 + 0.003 * count, 0], [0.041, 0.106 + count * 0.006, 0.041]);
}

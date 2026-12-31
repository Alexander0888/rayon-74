import { Surface } from './grid.js';
import { randomSource, tau } from '../../../model.js';
import { surface as kind } from '../foodGeometry.js';
import * as T from 'three';

// Replace B's opaque low-cost backing with loose overlapping leaf fragments.
// All sit below the dressed rosettes; every fold has a closed reverse.
export function lowLeaves(recipe) {
  const shapes = [];
  const dark = recipe.type === 'rampon';
  const rnd = randomSource(recipe.leaves[0].seed);
  const palette = dark ? [0x366716, 0x447321, 0x315d18] : [0xadc34e, 0x728524, 0x7d264a, 0xe0e89d];
  for (let i = 0; i < 76; i++) {
    const f = i * 2.39996 + 0.22 * rnd(),
      r = i < 33 ? 65 + 2 * rnd() : Math.sqrt((i - 33) / 43) * 58;
    const x = Math.sin(f) * r,
      z = Math.cos(f) * r;
    const a = f + (i < 33 ? 0.32 * rnd() : rnd() * tau);
    const color = new T.Color(palette[i % palette.length]);
    const item = {
      kind: 'lower-leaf',
      position: [x * 0.001, 0.012, z * 0.001],
      rotation: [0, a, 0],
      size: [0.03, 0.007, 0.043],
      seed: recipe.leaves[i % recipe.leaves.length].seed,
    };
    const sheet = new Surface(),
      s = Math.sin(a),
      c = Math.cos(a),
      phase = rnd() * tau;
    const first = sheet.grid(8, 8, false, (p, u, v) => {
      const left = 2 * u - 1,
        width = dark ? 0.55 + 0.46 * Math.sin(Math.PI * v) : 1;
      const dx = left * (16.7 + 1.4 * Math.sin(13 * v + phase)) * width;
      const dz = 19 - 42 * v + 1.75 * Math.cos(left * 4.3 + phase);
      const mx = x + c * dx + s * dz,
        mz = z - s * dx + c * dz,
        edge = Math.min(1, 80.07 / Math.hypot(mx, mz));
      p[0] = mx * edge;
      p[2] = mz * edge;
      p[1] = 11.04 + 2.22 * Math.cos(5.3 * v + phase) + 1.66 * left * left + 1.17 * Math.sin(3 * left + phase);
      p[1] = Math.max(8.64, p[1]);
      p[3] = color.r;
      p[4] = color.g;
      p[5] = color.b;
      p[6] = left;
      p[7] = v;
      p[8] = dark ? kind.lamb : kind.greens;
      p[9] = 0.4;
      p[10] = u;
      p[11] = v;
      p[12] = 1;
      p[13] = 0;
    });
    sheet.blade(first, 8, 8, 0.16);
    shapes.push({ item, sheet });
  }
  return shapes;
}

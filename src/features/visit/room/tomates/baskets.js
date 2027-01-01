import { atlasUV, lathe, Model, randomSource, ring, tau, tubes, printFace } from '../../model.js';
import { bud, patch, twig, variation } from '../choux/surfaces.js';
import { panel } from './materials.js';

const { cos, sin, abs, sqrt, PI } = Math;
const wicker = lathe([[0.004, 0], [0.139, 0], [0.147, 0.021], [0.188, 0.537], [0.187, 0.553],
  [0.166, 0.565], [0.18, 0.582], [0.217, 0.646], [0.232, 0.7], [0.223, 0.7],
  [0.207, 0.65], [0.179, 0.605], [0.001, 0.594]], 48);
const uv = wicker.attributes.uv;
for (let i = 0; i < uv.count; i++) uv.setY(i, wicker.attributes.position.getY(i) * 3.56);
const trim = tubes([ring(0.231, 0.7), ring(0.229, 0.689), ring(0.14, 0.009),
  ring(0.188, 0.544), ring(0.184, 0.556), ring(0.174, 0.577)], 0.0063, 6);
const braid = tubes([-1, 1].map((s) => Array.from({ length: 161 }, (_, i) => {
  const a = i * tau / 160, r = 0.23 + s * 0.005 * cos(22 * a);
  return [r * sin(a), 0.702 + s * 0.006 * sin(22 * a), r * cos(a)];
})), 0.0046, 5);

function straw(body, m, rand) {
  body.put(bud, m.reed, [0, 0.616, 0], [0.197, 0.036, 0.197], undefined, 0x956942);
  for (let j = 0; j < 423; j++) {
    const a = j * 2.4, r = 0.186 * sqrt(j / 423);
    body.box(m.reed, [r * cos(a), 0.646 - 0.193 * r * r + 0.014 * rand(), r * sin(a)],
      [0.048 + 0.036 * rand(), 0.0021, 0.0038], [rand(), 3.6 * rand() - a, 0.37 * rand() - 0.19],
      variation(rand, 0xffdfac, 0.81, 1.22));
  }
}

// Broad Portuguese cabbage leaves, rolled around a compact heart.
// The petiole continues along the centre fold of each wrapping leaf.
function leaf(u, v) {
  const s = u * 2 - 1, edge = abs(s);
  const a = s * (0.42 + 0.819 * sin(v * 2.7) ** 0.72);
  const wave = 0.038 * sin(v * 26 + 4 * s) + 0.037 * sin(s * 24 - 5 * v) + 0.021 * sin(36 * v + 12 * s);
  const b = v * (2.721 + wave - 0.413 * edge ** 2) - 1.438;
  const vein = Math.exp(-145 * s * s);
  const lift = 0.039 + edge ** 3 * (0.05 + 0.093 * sin(23 * v)) + v ** 4 * 0.145;
  const r = 0.98 + 0.094 * vein + wave + lift;
  return [sin(a) * cos(b) * r, cos(a) * cos(b) * r, -sin(b) * r,
    u, v, (0.581 + 0.39 * v + 0.488 * vein + wave * 1.75) * (1 - 0.098 * edge)];
}
const cabbage = patch(18, 17, leaf);
atlasUV(cabbage, 14, 4, 4, 0.027, 0.027);
const spine = tubes([Array.from({ length: 14 }, (_, i) => leaf(0.5, i * 0.046).slice(0, 3))], 0.057, 6);

function choux(p, h, m, random) {
  for (let i = 0; i < 3; i++) {
    const a = tau * i / 3 + 0.17 + 0.16 * random();
    const head = p.child([0.109 * sin(a), h + 0.017, 0.109 * cos(a)],
      [0.093, a + 1.364 + 0.373 * random(), 0.65 * random() - 0.325, 'YXZ'], [0.069, 0.066, 0.098]);
    head.put(bud, m.produce, [0, 0, 0], [0.784, 0.808, 0.883], undefined, 0x5b792f);
    for (let j = 0; j < 7; j++) {
      const turn = (j - 6) * 2.4;
      const t = 0.94 + 0.034 * j;
      const wrapper = head.child([0, 0, j * 0.016], [0.046 * cos(turn), -0.076 * sin(turn), turn],
        [t, t, 0.99 - 0.012 * j]);
      wrapper.put(cabbage, m.leaves, [0, 0, 0], undefined, undefined,
        variation(random, j < 4 ? 0xf1ffbd : i === 1 ? 0xd8faa3 : 0xbddc98, 0.29, 1.02));
      if (j >= 4) wrapper.put(spine, m.produce, [0, 0, 0], undefined, undefined, 0xc9d990);
    }
    head.put(twig, m.produce, [0, 0, 0.986], [0.124, 0.34, 0.122], [PI / 2, 0, 0], 0xb8c86c);
  }
}

const blade = patch(8, 13, (u, v) => {
  const s = 2 * u - 1;
  const w = sin(PI * v) ** 0.67 * (0.487 - 0.128 * sin(29 * v + 4 * s) + 0.044 * sin(45 * v));
  const lift = 0.068 * sin(19 * v + s * 4) + w * s * s * 0.216;
  return [s * w, lift + 0.079 * sin(v * PI), -v, u, v, 0.49 + 0.534 * v + 0.152 * cos(s * 17)];
});
atlasUV(blade, 14, 4, 4, 0.027, 0.027);
const stem = tubes([[[0, 0, 0], [0.002, 0.002, -0.064], [-0.004, 0.006, -0.132],
  [0.005, 0.011, -0.203]]], 0.0031, 6);

function wrapping(u, v) {
  const x = u - 0.5, z = v - 0.5;
  const top = (1 - (2 * x) ** 8) * (1 - (2 * z) ** 10);
  const crease = 0.0048 * sin(43 * u + 16 * v) + 0.0029 * sin(54 * v - 36 * u);
  const smooth = Math.min(1, 20 * (x * x + (z - 0.11) ** 2));
  const tuck = 1 - 0.58 * (2 * z) ** 8;
  return [x * (0.144 - 0.036 * z) * tuck, (0.081 - 0.029 * z) * top ** 0.22 + crease * smooth, z * 0.321, u, v];
}
const sleeve = patch(24, 22, wrapping, true);
const label = patch(9, 7, (u, v) => {
  const [x, y, z] = wrapping(0.346 + u * 0.302, 0.556 + v * 0.1);
  return [x, y + 0.001, z, u, 1 - v];
}, true);
atlasUV(label, 29, 6, 7, 0.009, 0.012);

function cime(p, h, m, random) {
  for (const s of [-1, 1, 0]) {
    const bunch = p.child([s * 0.108, h - 0.039, s * 0.006],
      [0.092, s * -0.088, -s * 0.05]);
    for (let j = 0; j < 16; j++) {
      const x = (random() - 0.5) * 0.082;
      const base = bunch.child([x, random() * 0.033, 0.148 - random() * 0.034],
        [0, -0.36 * x + (random() - 0.5) * 0.139, 0]);
      base.put(stem, m.produce, [0, 0, 0], undefined, undefined, variation(random, 0x7ba534, 0.62));
      for (const side of [-1, 1]) {
        base.put(blade, m.leaves, [0, 0.006, -0.106 + side * 0.04],
          [0.069, 0.064, 0.106 + random() * 0.023], [random() * 0.091, side * 0.093, random() * 0.62 - 0.31],
          variation(random, 0xb3d383, 0.578));
      }
    }
    bunch.put(sleeve, m.film, [0, 0, 0]);
    bunch.put(label, m.paper, [0, 0, 0]);
  }
}

function slate(p, m, h, tile, back) {
  const z = back ? -0.214 : 0.231;
  p.box(m.lip, [0, h + 0.024, z], [0.031, 0.097, 0.02]);
  p.box(m.lip, [0, h + 0.074, z], [0.021, 0.024, 0.039]);
  const clip = p.child([0, h + 0.086, z + (back ? 0.015 : -0.013)], [-0.532, 0, 0]);
  clip.box(m.lip, [0, 0, 0], [0.147, 0.099, 0.008]);
  clip.put(panel(tile), m.paper, [0, 0, printFace(0.008)], [0.143, 0.096, 1]);
}

export function vegetableBaskets(m, materials, tomatoes) {
  const model = new Model(), random = randomSource(453);
  for (const dx of [-0.252, 0.252]) for (const dz of [-0.242, 0.242]) {
    const back = dz > 0;
    const h = back && dx < 0 ? 0.786 : dx > 0 ? 0.672 : 0.71;
    const p = model.child([dx, 0, dz], [0, dx > 0 ? 2.46 : 2.994, 0]);
    const body = p.child([0, 0, 0], undefined, [1, h / 0.7, 1]);
    materials.contact(p, 0, 0.011, 0, 0.549, 0.555);
    body.put(wicker, m.wicker, [0, 0, 0], undefined, undefined, 0xf5dcca);
    body.put(trim, m.reed, [0, 0, 0], undefined, undefined, 0xffe8d1);
    body.put(braid, m.reed, [0, 0, 0], undefined, undefined, 0xffefcb);
    straw(body, m, random);
    materials.contact(body, 0, 0.666, 0, 0.421, 0.423);
    if (back) cime(p, h, tomatoes, random);
    else choux(p, h, tomatoes, random);
    if (back === (dx < 0)) slate(p, tomatoes, h, back ? 23 : 24, back);
  }
  return model.finish('Paniers de légumes');
}

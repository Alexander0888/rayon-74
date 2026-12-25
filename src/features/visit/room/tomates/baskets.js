import { atlasUV, lathe, Model, randomSource, ring, tau, tubes } from '../../model.js';
import { bud, patch, twig, variation } from '../choux/surfaces.js';
import { panel } from './materials.js';

const { cos, sin, abs, sqrt } = Math;
const wicker = lathe([[0.004, 0], [0.15, 0], [0.163, 0.036], [0.202, 0.568], [0.231, 0.658],
  [0.236, 0.7], [0.229, 0.7], [0.216, 0.667], [0.193, 0.619], [0.001, 0.602]], 40);
const uv = wicker.attributes.uv;
for (let i = 0; i < uv.count; i++) uv.setY(i, wicker.attributes.position.getY(i) * 4.52);
const trim = tubes([ring(0.233, 0.7), ring(0.232, 0.686), ring(0.161, 0.018)], 0.007, 6);
const braid = tubes([-1, 1].map((s) => Array.from({ length: 201 }, (_, i) => {
  const a = i * tau / 200, r = 0.233 + s * 0.006 * cos(32 * a);
  return [r * sin(a), 0.703 + s * 0.006 * sin(32 * a), r * cos(a)];
})), 0.0043, 4);

function straw(body, m, rand) {
  body.put(bud, m.reed, [0, 0.613, 0], [0.202, 0.036, 0.202], undefined, 0x997054);
  for (let j = 0; j < 360; j++) {
    const a = j * 2.4, r = 0.194 * sqrt(j / 360);
    body.box(m.reed, [r * cos(a), 0.648 - 0.358 * r * r + 0.013 * rand(), r * sin(a)],
      [0.052 + 0.036 * rand(), 0.0022, 0.0034], [rand(), 0.49 * rand() - a + 1.32, 0.23 * rand()],
      variation(rand, 0xffddad, 0.93));
  }
}

// Fold the outer leaves around a pale, elongated heart. The frontmost
// wrapping leaf faces the aisle and carries a raised central rib.
const cabbage = patch(16, 14, (u, v) => {
  const s = u * 2 - 1, a = s * 1.018, edge = abs(s);
  const wave = 0.042 * sin(v * 27 + 4 * s) + 0.026 * sin(s * 24 - 7 * v);
  const b = v * (2.373 + wave - 0.416 * edge * edge) - 1.194;
  const vein = Math.exp(-128 * s * s);
  const r = 1.037 + 0.049 * vein + wave + 0.078 * (edge * edge + v * v);
  return [sin(a) * cos(b) * r, cos(a) * cos(b) * r, -sin(b) * r,
    u, v, (0.85 + 0.33 * v + 0.74 * vein + wave * 2) * (1 - 0.15 * edge)];
});
atlasUV(cabbage, 14, 4, 4, 0.027, 0.027);
function choux(p, h, m, random) {
  for (let i = 0; i < 3; i++) {
    const a = tau * i / 3 + 0.25;
    const head = p.child([0.106 * sin(a), h + 0.023, 0.106 * cos(a)],
      [0.16, a + 1.5 + 0.22 * random(), 0.28 * random() - 0.08, 'YXZ'], [0.074, 0.071, 0.099]);
    head.put(bud, m.produce, [0, 0, 0], [0.94, 0.93, 0.998], undefined, 0x557732);
    for (let j = 0; j < 6; j++) {
      const turn = j * 2.4;
      const t = 0.996 + 0.024 * j;
      head.put(cabbage, m.leaves, [0, 0, j * 0.014],
        [t, t, 1.01 - 0.026 * j], [0.13 * cos(turn), -0.1 * sin(turn), turn],
        variation(random, j % 2 ? 0xf1ffd1 : 0xcae39c, 0.24));
    }
    head.put(twig, m.produce, [0, 0, 0.947], [0.153, 0.34, 0.144], [1.57, 0, 0], 0xc0ce67);
  }
}

const blade = patch(7, 16, (u, v) => {
  const s = 2 * u - 1;
  const w = sin(Math.PI * v) ** 0.53 * (0.46 - 0.071 * sin(43 * v + 4 * s));
  const lift = 0.061 * sin(13 * v + s * 4) + w * s * s * 0.16;
  return [s * w, lift + 0.069 * sin(v * Math.PI), -v, u, v, 0.56 + 0.61 * v + 0.16 * cos(s * 17)];
});
atlasUV(blade, 14, 4, 4, 0.027, 0.027);
const sleeve = patch(18, 13, (u, v) => {
  const x = u - 0.5, z = v - 0.5;
  const crown = (1 - (2 * x) ** 6) * (1 - (2 * z) ** 10);
  return [x * (0.985 - 0.23 * z), 0.073 * crown ** 0.22 + 0.0034 * sin(41 * u + 17 * v), z, u, v];
}, true);
function cime(p, h, m, random) {
  for (const s of [-1, 1, 0]) {
    const bunch = p.child([s * 0.111, h - 0.041 + (s === 0 ? 0.042 : 0), s * 0.023], [0.073, s * -0.091, 0]);
    for (let j = 0; j < 15; j++) {
      const base = bunch.child([(random() - 0.5) * 0.084, random() * 0.031, 0.161 - random() * 0.056],
        [0, (random() - 0.5) * 0.142, 0]);
      base.put(twig, m.produce, [0, 0, -0.087], [0.003, 0.176, 0.003], [-1.57, 0, 0], 0xa7ce4e);
      for (const side of [-1, 1]) {
        base.put(blade, m.leaves, [0, 0, -0.115 + side * 0.03],
          [0.067, 0.095, 0.122 + random() * 0.044], [random() * 0.133, side * 0.155, random() * 0.66 - 0.33],
          variation(random, 0xb8dc88, 0.69));
      }
    }
    bunch.put(sleeve, m.film, [0, -0.002, 0], [0.142, 1, 0.367]);
    bunch.put(panel(29), m.paper, [0, 0.075, 0.052], [0.043, 0.033, 1], [-1.57, 0.13, 0, 'YXZ']);
  }
}

function slate(p, m, h, tile, back) {
  const z = back ? -0.214 : 0.231;
  p.box(m.lip, [0, h + 0.024, z], [0.031, 0.097, 0.02]);
  const clip = p.child([0, h + 0.086, z + 0.015], [-0.532, 0, 0]);
  clip.box(m.lip, [0, 0, 0], [0.147, 0.099, 0.008]);
  clip.put(panel(tile), m.paper, [0, 0, 0.0042], [0.143, 0.096, 1]);
}

export function vegetableBaskets(m, materials, tomatoes) {
  const model = new Model(), random = randomSource(453);
  for (const dx of [-0.252, 0.252]) for (const dz of [-0.242, 0.242]) {
    const back = dz > 0;
    const h = back && dx < 0 ? 0.786 : dx > 0 ? 0.672 : 0.71;
    const p = model.child([dx, 0, dz], [0, dx > 0 ? 2.46 : 2.994, 0]);
    const body = p.child([0, 0, 0], undefined, [1, h / 0.7, 1]);
    materials.contact(p, 0, 0.011, 0, 0.549, 0.555);
    body.put(wicker, m.wicker, [0, 0, 0], undefined, undefined, 0xd1ac86);
    body.put(trim, m.reed, [0, 0, 0], undefined, undefined, 0xd2ac87);
    body.put(braid, m.reed, [0, 0, 0], undefined, undefined, 0xffefcb);
    straw(body, m, random);
    if (back) cime(p, h, tomatoes, random);
    else choux(p, h, tomatoes, random);
    if (back === (dx < 0)) slate(p, tomatoes, h, back ? 23 : 24, back);
  }
  return model.finish('Paniers de légumes');
}

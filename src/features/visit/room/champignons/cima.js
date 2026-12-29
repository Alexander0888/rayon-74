import { atlasUV, cylinder } from '../../model.js';
import { panel } from '../tomates/materials.js';
import { covered, shape } from './surface.js';

const { sin, cos, PI, abs } = Math;

// 400 g bunches in transparent sleeves (24 December, 16:01:00–16:01:14).
// The cut stalks face the aisle. The veined blades widen behind the band.
const blade = shape('Feuille de cima di rapa', (add, far) => {
  add(null, far ? 4 : 10, far ? 7 : 21, (u, v) => {
    const s = 2 * u - 1;
    const lobe = .83 + .12 * sin(26 * v + 1.1 * s) + .05 * cos(49 * v - s);
    const half = sin(PI * v) ** .59 * (.37 + .204 * v) * lobe;
    const midrib = Math.exp(-111 * s * s);
    const vein = Math.exp(-21 * sin(13 * v - 1.375 * abs(s)) ** 2);
    const lift = .076 * sin(PI * v) + .077 * s * s + .037 * sin(17 * v + 3 * s) * s;
    return [s * half, lift + .011 * midrib, -v, u, v,
      .67 + .43 * v + .564 * midrib + .141 * vein - .14 * abs(s)];
  });
});
for (const mesh of [blade, covered(blade)]) atlasUV(mesh, 14, 4, 4, .027, .027);

function wrap(u, v, top) {
  const a = u * 2 - 1, b = v * 2 - 1;
  const crown = ((1 - a ** 10) * (1 - b ** 12)) ** .42;
  const crimp = .0022 * sin(49 * u - 32 * v) + .0019 * sin(35 * u + 48 * v);
  const y = .036 + (top ? 1 : -1) * (.036 * crown + crimp * crown * (1 - crown * .73));
  return [a * (.067 - .003 * b) * (1 - .32 * b ** 8), y, b * .17, u, v];
}
const packet = shape('Sachet de cima di rapa', (add, far) => {
  for (const top of [true, false]) {
    add(null, far ? 8 : 22, far ? 12 : 32, (u, v) => wrap(u, v, top), top);
  }
});
const label = shape('Cima di rapa · 400 g', (add) => {
  add(null, 8, 6, (u, v) => {
    const [x, y, z] = wrap(.347 + u * .306, .529 + v * .117, true);
    return [x, y + .0018, z, u, 1 - v];
  }, true);
});
atlasUV(label, 29, 6, 7, .009, .012);

function bunch(p, m, rand, hidden) {
  const count = hidden ? 12 : 22;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const x = ((i % 5) - 2) * .013 + (rand() - .5) * .009;
    const y = .011 + t * .036;
    const z = .105 + .036 * rand();
    const end = -.061 - .057 * rand();
    const stem = p.child([x, y, 0], [0, .64 * x + (rand() - .5) * .071, 0]);
    stem.put(cylinder, m.produce, [0, 0, (z + end) / 2], [.00226, z - end, .00226],
      [PI / 2, 0, 0], i % 2 ? 0x97b83b : 0x729725);
    for (const s of [-1, 1]) {
      const length = .087 + rand() * .039;
      const tint = [0xb0da86, 0x93c459, 0xc8e582, 0x83b86e][i % 4];
      stem.put(blade, m.leaves, [0, .002, s > 0 ? -.022 : .049 + .031 * rand()], [.059, .074, length],
        [rand() * .036, .85 * x + s * .043, rand() * .481 - .245], tint);
    }
  }
  p.put(packet, m.film, [0, 0, 0]);
  if (!hidden) p.put(label, m.paper, [0, 0, 0]);
}

export function fillCima(top, m, rand, level) {
  const load = top.child([0, level + .0105, 0], [0, .77, 0]);
  for (const row of [0, 1]) for (const side of [-1, 0, 1]) {
    const group = load.part('cima-' + row + '/' + side).child(
      [side * .14, .0741 * row, side ? -.002 + side * .007 : .016], [0, -.037 * side, 0],
      [1, 1, row ? 1 : .954]);
    bunch(group, m, rand, !row);
  }
}

export function cimaTicket(card, m) {
  card.box(m.lip, [0, 0, 0], [.147, .099, .006]);
  card.put(panel(23), m.paper, [0, 0, .0032], [.143, .096, 1]);
}

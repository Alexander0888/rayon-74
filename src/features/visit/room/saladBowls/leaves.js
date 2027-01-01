import { randomSource, tau } from '../../model.js';
import { blend, surface as skin } from './foodGeometry.js';
import { insideRadius, lidClearance } from './dimensions.js';
import { drape } from './contact.js';

const { sin, cos, abs, pow, min, max } = Math;
const greens = [0xd6e75d, 0xc2dd62, 0xf1ed91, 0xe1ed8c, 0xc6df58, 0xa8cd45, 0xecf1bf, 0x87b740, 0xd8e997];
const purples = [0x9e114c, 0x66102f, 0x8a133e, 0x841443, 0x720e3c];

function fragment(g, item, deform) {
  const random = randomSource(item.seed);
  const [w, h, l] = item.size.map((n) => n * 1000);
  const f = random() * tau,
    cut = random() - 0.45;
  const violet = item.kind === 'radicchio',
    rib = item.kind === 'rib';
  const palette = violet ? purples : greens;
  const color = palette[Math.floor(random() * palette.length)];
  const kind = violet ? skin.radicchio : rib ? skin.rib : skin.greens;
  const wave = rib ? 0.27 : 0.82;
  const deeper = item.position[1] < 0.032;
  g.patch(
    deeper ? 6 : 10,
    deeper ? 5 : 9,
    (u, t) => {
      const a = 2 * u - 1,
        b = 2 * t - 1;
      const edge = pow(abs(a), 3),
        end = pow(abs(b), 3);
      const nick = wave * (random() - 0.48);
      const turn = 0.14 * sin(t * 5 + f) + cut * b * 0.36;
      const x = w * (a * (0.43 + 0.103 * sin(3 * t + f) + 0.039 * sin(8 * t + f) + 0.088 * nick * edge) + turn);
      const z = -l * (b * 0.46 + 0.067 * sin(3 * a + f) * b + end * (nick * 0.16 + cut * a * 0.17));
      const ruffle = edge * (0.23 * cos(t * 12 + f) + 0.21 * sin(t * 20 + 3 * a + f) + 0.3 * nick);
      const crease = pow(1 - abs(a), 4);
      const y =
        h *
        ((0.26 + 0.46 * sin(f)) * edge +
          0.41 * sin(a * 7 + t * 3 + f) * a +
          wave * (ruffle + 0.21 * sin(a * 13 + f) * b) +
          (rib ? 0.2 : 0.38) * b * b +
          (rib ? 0.32 * crease + 0.088 * sin(13 * a + t) : 0.23 * crease) +
          0.18 * sin(4 * a + f) * cos(t * 4 + f));
      const pith = rib ? 0.68 + 0.21 * crease : (0.05 + 0.5 * crease) * (1 - 0.75 * t);
      const base = blend(color, violet ? 0xefbed2 : 0xfffee6, pith * (violet ? 0.59 : 1));
      return [x, y, z, base, 0.91 + 0.139 * sin(a * 6 + f + t) + 0.092 * end + 0.117 * edge, kind, a, t];
    },
    { wrap: false, deform },
  );
}

export function saladBed(g, recipe, blade = fragment) {
  const ceiling = drape(g),
    limit = lidClearance() * 1000 - 0.38;
  const radius = (p) => {
    const r = Math.hypot(p.x, p.z);
    const cap = insideRadius(p.y * 0.001) * 1000 - 0.7;
    if (r > cap - 5) {
      const scale = (cap - 5 + 5 * Math.tanh((r - cap + 5) / 5)) / r;
      p.x *= scale;
      p.z *= scale;
    }
  };
  let layer = 0;
  function drapeLeaf(p) {
    radius(p);
    const roof = min(limit, ceiling(p) - 1.71) - layer;
    const slack = max(0, limit - roof);
    const rest = p.y - 0.36 * slack;
    // Preserve separation between consecutive leaves in a compressed pocket.
    const soft = max(0.1, min(roof - 9, 3 + slack * 0.08));
    const flex = max(0, rest - roof + soft);
    // The kraft lining ends at 8.4 mm. Compressed leaf patches must
    // not turn into a second copy of that flat surface.
    p.y = max(8.45, rest - flex + soft * Math.tanh(flex / soft));
    radius(p);
  }
  // The shadowed lower layer is a continuous crumpled surface. The large
  // visible leaves, ribs and stems are individual folded patches above it.
  const dark = recipe.type === 'rampon';
  g.start({ kind: 'bed', position: [0, 0, 0], rotation: [0, 0, 0] });
  g.patch(
    56,
    12,
    (u, v, i, j) => {
      const a = tau * u,
        r = j === 0 ? 80 : (1 - v) * 87;
      const y = j === 0 ? 8.4 : 16 + 2.5 * sin(a * 9 + r) + 1.35 * sin(a * 13 - r * 0.33);
      return [r * sin(a), y, r * cos(a), dark ? 0x537823 : 0x808a26, j === 0 ? 0.49 : 0.84, skin.stalk];
    },
    { deform(p) {
      // Seat the perimeter of the bed on the lining. Only the first
      // ring touches it, so no triangle shares the floor's entire plane.
      if (p.y === 8.4) radius(p);
      else drapeLeaf(p);
    }, caps: false },
  );
  // Each cut rests on a small fold from the middle layer. Centre it at
  // the actual lowest vertex, including for pieces lying on their cut.
  for (let j = 0; j < recipe.items.length; j++) {
    if (recipe.items[j].support >= 0) continue;
    let low = 3 * g.spans[j].start;
    for (let i = low + 3; i < 3 * g.spans[j + 1].start; i += 3) {
      if (g.positions[i + 1] < g.positions[low + 1]) low = i;
    }
    const width = recipe.items[j].kind === 'lardon' ? 3.45 : 7.5;
    const x = g.positions[low],
      y = g.positions[low + 1],
      z = g.positions[low + 2];
    g.patch(
      8,
      6,
      (u, v) => {
        const s = 2 * u - 1,
          t = 2 * v - 1;
        const bend = (4.1 + s * 1.3) * s * s + 5 * t * t;
        return [x + s * width, y - bend, z - t * width * 1.11, dark ? 0x51711f : 0xb9ca5a, 0.64, skin.stalk];
      },
      {
        wrap: false,
        deform(p) {
          radius(p);
          p.y = max(8.45, min(p.y, ceiling(p) + 0.17));
        },
      },
    );
  }
  for (const item of recipe.leaves) {
    layer = item.face ? 0 : 0.47 + (item.seed % 61) * 0.066;
    g.start(item);
    blade(g, item, drapeLeaf);
  }
}

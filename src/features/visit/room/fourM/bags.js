import { Box3, Vector3 } from 'three';
import { randomSource, tau } from '../../model.js';
import { saladLanes, shelves } from './layout.js';
import { patches } from './surface.js';

const { sin, cos, abs, sqrt, pow, min, max } = Math;

const ribbons = new Set(['carrot', 'celery', 'julienne']);
const smallLeaves = new Set(['rocket', 'fine', 'treviso', 'frisee', 'evasion', 'beans', 'vegetables']);

function cutFor(product) {
  if (product.startsWith('bio')) return 'bio';
  if (ribbons.has(product)) return 'julienne';
  return smallLeaves.has(product) ? 'small' : 'leaf';
}

// Film is heat sealed across the short edges. As the centre fills out, the
// sides pull in and the wrinkles taper away from both welds into the pillow.
function pillow(variant) {
  const phase = variant * 2.252;
  return (u, v, back = false) => {
    const x = u * 2 - 1, y = v * 2 - 1;
    const dx = max(0, 1 - x * x), dy = max(0, 1 - y * y);
    const seam = max(0, min(1, (0.924 - abs(y)) * 3));
    const volume = pow(dx * dy, 0.285) * sqrt(seam);
    const fold = sin(17 * x + y * 6 + phase) * sin(y * 11 - x * 8) * 0.031
      + sin(37 * x - y * 14 + phase) * 0.017 + sin(67 * x + 13 * sin(3 * y) + phase) * 0.009;
    const rib = sin(8 * x + y + phase) * 0.052 * y * y + sin(13 * y + phase) * 0.027 * x * x;
    const p = x * (0.494 - dy * 0.036 + 0.012 * sin(y * 8 + phase))
      + 0.009 * y * sin(phase) + 0.005 * sin(y * 16 + x * 2);
    const q = y * (0.493 + 0.009 * sin(8 * x - phase) + 0.016 * cos(3 * x + phase));
    const curl = 0.062 * sin(x * 4.8 + phase) * y * y + 0.027 * sin(x * 3.2 + y * 4 + phase);
    const r = rib + curl + fold * (1 - volume * 0.61) + (back ? -0.49 : 0.49) * volume;
    return [p, q, r];
  };
}

function wrapper(variant, distant) {
  const profile = pillow(variant);
  const skin = patches(), print = patches();
  const dx = distant ? 8 : 22, dy = distant ? 10 : 20;
  for (const back of [false, true]) skin.add(dx, dy, (u, v) => profile(u, v, back), back);
  print.add(dx, dy, (u, v) => {
    const [x, y, z] = profile(u, v);
    const shade = 0.99 + 0.083 * sin(25 * u + 6 * v + variant) - 0.32 * pow(abs(x * 2), 5);
    return [x, y, z - 0.003, u, v, shade];
  });
  return { film: skin.finish(), print: print.finish() };
}

function fillingShape(variant, cut, distant) {
  const rand = randomSource(314 + variant * 823);
  const profile = pillow(variant);
  const food = patches();
  // The narrow Eisberg window shows the lower part of the bag. The white
  // vertical bands leave visible leaves nearly up to the top seal.
  const tall = cut === 'bio';
  const crop = variant < 2 ? 0.96 : 0.858;
  const leafU = (u) => 0.5 + ((variant & 1) ? 0.5 - u : u - 0.5) * crop;
  const leafV = (v) => tall ? v : 1 - abs(1 - v * 1.74);
  for (const back of [false, true]) {
    // The salad occupies a separate, slightly more compact volume. Both
    // faces use a window of real leaves, with the two sides meeting at a fold.
    food.add(distant ? 8 : 16, distant ? 8 : 16, (u, v) => {
      const [x, y, z] = profile(u, v, back);
      const relief = sin(u * 33 + v * 26) * cos(u * 48 - v * 31 + variant) * 0.05;
      const r = z * (0.835 + relief);
      return [x * 0.97, y * 0.894 - 0.008, r, leafU(u), leafV(v), 0.42 + 0.46 * abs(r) * 2 + 0.12 * v];
    }, back);
  }

  // Irregular, curled pieces rest at different depths directly under the
  // clear film. The julienne cuts use fine, long ribbons in the same volume.
  const fine = cut === 'julienne', narrow = cut === 'small';
  const count = distant ? 0 : fine ? 79 : narrow ? 32 : 23;
  for (let i = 0; i < count; i++) {
    const x = 0.105 + rand() * 0.79, y = 0.145 + rand() * (tall ? 0.665 : 0.472);
    const w = (fine ? 0.010 : narrow ? 0.037 : 0.073) * (0.68 + rand() * 0.72);
    const h = 0.048 + rand() * (fine ? 0.135 : 0.079);
    const angle = rand() * tau;
    const tint = 0.92 + rand() * 0.19;
    const depth = 0.835 + rand() * 0.046;
    const drift = (rand() - 0.5) * 0.053;
    food.add(fine ? 1 : 4, fine ? 4 : 6, (s, t) => {
      const a = 2 * s - 1, b = 2 * t - 1;
      const blade = pow(1 - b * b, 0.51) * (1 + 0.21 * b + 0.093 * sin(10 * b + angle));
      const side = w * (a * (fine ? 1 : 0.018 + blade) + sin(4 * b + angle) * 0.13);
      const u = min(0.975, max(0.025, x + side * cos(angle) - b * h * sin(angle)));
      const v = min(0.909, max(0.091, y + side * sin(angle) + b * h * cos(angle)));
      const [px, py, pz] = profile(u, v);
      const arch = (1 - b * b) * (1 - a * a);
      const curl = 0.069 * arch + 0.014 * sin(9 * b + angle) - 0.052 * (a * a + b * b);
      const vein = (narrow || fine) ? 0 : 0.067 * (1 - abs(a));
      const s0 = min(0.983, max(0.017, (u - 0.5) * 1.032 + 0.5 + drift));
      const t0 = min(0.979, max(0.021, (v - 0.49) / 0.9 + 0.5 + drift));
      return [px, py, pz * (depth + curl), leafU(s0), leafV(t0), tint * (0.77 + 0.19 * arch + vein)];
    });
  }
  return food.finish();
}

// Anchor the flexible film by its actual support point after all rotations.
// Bound only the lateral extent so the tips never cross a neighbouring lane.
function onShelf(root, film, lane, index) {
  const p = film.attributes.position, v = new Vector3(), box = new Box3();
  for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(root.matrix));
  const { y, z } = shelves[lane.tier];
  const shift = Math.min(1, lane.width / (box.max.x - box.min.x));
  const e = root.matrix.elements;
  e[0] *= shift;
  e[4] *= shift;
  e[8] *= shift;
  e[12] = lane.x - (box.max.x + box.min.x) * 0.5 * shift;
  e[13] = y - box.min.y + 0.0003;
  e[14] = z - (lane.tier ? 0.013 : 0.004) - box.max.z - lane.step * index;
}

export function addSaladRows(model, m, batch, distant = false) {
  const rand = randomSource(230714);
  const wrappers = Array.from({ length: 4 }, (_, i) => wrapper(i, distant));
  const fillings = new Map();
  for (const [index, lane] of saladLanes().entries()) {
    const { tier, step, count, sheet, filling, height, thickness, width } = lane;
    const shelf = shelves[tier];
    const cut = cutFor(lane.product);
    for (let i = 0; i < count; i++) {
      const variant = (i + index * 3 + tier + sheet) % wrappers.length;
      const { film, print } = wrappers[variant];
      const key = (distant && cut !== 'bio' ? 'compact' : cut) + variant;
      if (!fillings.has(key)) fillings.set(key, fillingShape(variant, cut, distant));
      const tilt = lane.tilt + (rand() - 0.5) * 0.106;
      const depth = thickness * (0.91 + 0.109 * rand());
      const h = height * (0.94 + 0.068 * rand());
      const root = model.child([0, 0, 0], [tilt - Math.PI / 2, (rand() - 0.5) * 0.119,
        (rand() - 0.5) * 0.074], [width, h, depth]);
      onShelf(root, film, lane, i);
      const shade = [0xffffff, 0xeae9eb, 0xd6d7dc, 0xc7c8cd, 0xb6b8bf, 0xa9abb4][i];
      batch.put(root, fillings.get(key), m.contents, filling, [0, 0, 0], undefined, undefined, shade);
      batch.put(root, print, m.ink, sheet, [0, 0, 0], undefined, undefined, shade);
      root.put(film, m.film, [0, 0, 0]);
      m.contact(model, lane.x, shelf.y, root.matrix.elements[14] + h * 0.135, width * 1.32, step * 1.28);
    }
  }
}

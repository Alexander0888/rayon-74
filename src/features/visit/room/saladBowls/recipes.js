import { piles } from './piles.js';
import { randomSource, tau } from '../../model.js';

// Local positions and full spans are in metres. Rotation order YXZ, radians.
// The origin of a cut piece is the centre of the cut, its normal is +Y.
// A leaf starts at its stem. Other intact pieces use their centre.
export const saladVariants = Object.freeze({
  bianca: Object.freeze([0, 1, 2]),
  rampon: Object.freeze([0, 1, 2]),
});

export function variantOf({ id, type, variant }) {
  const choices = saladVariants[type];
  if (!Object.hasOwn(saladVariants, type) || typeof id !== 'string' || !id.trim())
    throw new TypeError('Expected a salad type and a stable id');
  if (variant !== undefined) {
    if (!choices.includes(variant)) throw new RangeError('Unknown salad variant');
    return variant;
  }
  let key = 0;
  for (const char of id) key = (Math.imul(31, key) + char.codePointAt(0)) >>> 0;
  return choices[key % choices.length];
}

function pose(kind, x, y, z, w, h, l, tilt, yaw, roll, random) {
  return {
    kind,
    position: [x * 0.001, y * 0.001, z * 0.001],
    size: [w * 0.001, h * 0.001, l * 0.001],
    rotation: [tilt, yaw, roll],
    seed: Math.floor(random() * 0x100000000),
  };
}

function cut(kind, x, z, w, h, l, tilt, yaw, roll, peak, random) {
  const edge = 0.5 * Math.hypot(Math.sin(tilt) * l, Math.cos(tilt) * Math.sin(roll) * w);
  const raised = Math.max(0, -Math.cos(tilt) * Math.cos(roll)) * h;
  const item = pose(kind, x, peak - Math.hypot(edge, raised), z, w, h, l, tilt, yaw, roll, random);
  item.cutUp = Math.cos(tilt) * Math.cos(roll) > 0;
  return item;
}

function eggs(random) {
  return [
    cut('egg', 47, -12, 40.3, 18.8, 50, 0.145, 1.06, -0.137, 48.6, random),
    cut('egg', 33, 30, 40.5, 19.2, 50.3, -0.315, 0.73, 0.218, 49.1, random),
  ];
}

function bianca(variant, random) {
  const items = eggs(random);
  // 27/110911. Two tomato skins face up. Keep the lower face even for
  // overturned halves. A six-piece serving omits one rear half.
  const tomatoes = [
    [-61, -23, 29, 0.65, 1.54, -0.03],
    [-33, -22, 30, -0.22, 0.45, 0.29],
    [-66, 4, 28, -0.72, -1.06, 0.14],
    [-21, 9, 31, 0.07, 0.43, -0.09],
    [-55, 31.35, 27.5, 2.94, 0.34, 0.17],
    [-34, 51, 30, 0.27, -0.43, 0.18],
    [-5, 60, 29.7, 3.54, -0.52, -0.08],
  ];
  if (variant === 1) tomatoes.splice(1, 1);
  for (const [x, z, d, angle, yaw, roll] of tomatoes) {
    const tilt = angle + (random() - 0.5) * 0.18;
    items.push(
      cut(
        'cherry',
        x,
        z,
        d * 0.98,
        d * 0.509,
        d * 1.06,
        tilt,
        yaw + random() * 0.27,
        roll,
        46.3 + random() * 2.6,
        random,
      ),
    );
  }
  for (const [x, z, d] of [
    [-48, -45, 18.6],
    [-30, -57, 20.4],
    [-8, -64, 20.9],
    [16, -61, 20.3],
    [35, -51, 20],
    [-13.55, -40.2, 18.2],
    [6, -40.9, 18.5],
    [17.2, -23.4, 17.9],
    [-3.3, -19, 20.4],
  ]) {
    const y = 34.65 + random() * 3.23;
    items.push(
      pose(
        'mozzarella',
        x,
        y,
        z,
        d * 0.988,
        d * 1.01,
        d * 1.03,
        random() * 0.8,
        random() * tau,
        random() * 1.8,
        random,
      ),
    );
  }
  return items;
}

function choppedLeaves(random) {
  const items = [];
  for (let i = 0; i < 113; i++) {
    const a = i * 2.39996 + random() * 0.18,
      r = Math.sqrt(((i % 53) + 0.42) / 53) * 76;
    const blade = random(),
      kind = blade < 0.121 ? 'radicchio' : blade < 0.29 ? 'rib' : 'lettuce';
    const w = (kind === 'rib' ? 10 : 19) + random() * 16,
      l = 21 + random() * 17;
    items.push(
      pose(
        kind,
        r * Math.sin(a),
        i < 53 ? 20 + random() * 12 : 27 + random() * 14,
        r * Math.cos(a),
        w,
        7 + random() * 5,
        l,
        (random() - 0.5) * 0.78,
        random() * tau,
        (random() - 0.5) * 0.75,
        random,
      ),
    );
  }
  // The broad ribs and red leaves visible between the three groups.
  for (const [kind, x, z, yaw, w, l] of [
    ['radicchio', -40, -3, 1.47, 19, 26],
    ['radicchio', 30, 54, 0.13, 18, 34],
    ['rib', 4, 15, 0.49, 21, 38],
    ['lettuce', 63, 15, -0.43, 26, 33],
    ['rib', -4, -3, 1.61, 14, 34],
    ['lettuce', 10, 54, 0.59, 20, 26],
  ]) {
    const item = pose(kind, x, 42 + random() * 2, z, w, 7, l, 0.15, yaw, 0.04, random);
    item.face = true;
    items.push(item);
  }
  return items;
}

function rampon(variant) {
  const eggs = [
    [-50, 42.9, 11, 40.3, 18.8, 50, 0.21, 2.24, -0.115, 54],
    [-17, 42.5, 48, 40.5, 19.2, 50.3, -0.14, -0.34, 0.25, 88],
  ];
  const groups = { egg: eggs, ...piles[variant] };
  return Object.entries(groups).flatMap(([kind, rows]) =>
    rows.map(([x, y, z, w, h, l, tilt, yaw, roll, seed, support = -1]) => {
      const item = {
        kind,
        position: [x * 0.001, y * 0.001, z * 0.001],
        size: [w * 0.001, h * 0.001, l * 0.001],
        rotation: [tilt, yaw, roll],
        seed,
        support,
      };
      if (kind === 'egg') item.cutUp = true;
      return item;
    }),
  );
}

function rosettes(random) {
  const leaves = [];
  for (let i = 0; i < 27; i++) {
    const a = i * 2.39996 + random() * 0.39,
      r = Math.sqrt(((i % 13) + 0.35) / 13) * 63;
    const item = pose(
      'rosette',
      r * Math.sin(a),
      i < 13 ? 18 + random() * 9 : 28 + random() * 9,
      r * Math.cos(a),
      20 + random() * 12,
      5.5 + random() * 5,
      31 + random() * 11,
      (random() - 0.5) * 0.31,
      random() * tau,
      (random() - 0.5) * 0.26,
      random,
    );
    item.blades = 3 + Math.floor(3 * random());
    leaves.push(item);
  }
  for (let i = 0; i < 11; i++) {
    const a = (i * tau) / 11 + 0.1 * random(),
      r = 56 + random() * 9;
    const item = pose(
      'rosette',
      r * Math.sin(a),
      20 + random() * 11,
      r * Math.cos(a),
      23 + random() * 7,
      7 + random() * 3,
      35 + random() * 8,
      0.15,
      a + 0.3 * random(),
      0.15,
      random,
    );
    item.blades = 3;
    leaves.push(item);
  }
  return leaves;
}

function turn(item, angle) {
  const [x, y, z] = item.position;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  item.position = [c * x + s * z, y, c * z - s * x];
  item.rotation[1] += angle;
}

export function saladRecipe(piece) {
  const { type } = piece,
    variant = variantOf(piece);
  const random = randomSource(20261228 + variant * 547);
  const dark = type === 'rampon';
  const items = dark ? rampon(variant) : bianca(variant, random);
  const leaves = dark ? rosettes(random) : choppedLeaves(random);
  const angle = (dark ? [0, -1.31, 2.18] : [0, -0.61, 2.65])[variant];
  for (const item of [...items, ...leaves.filter((v) => v.face)]) turn(item, angle);
  return { type, variant, items, leaves };
}

import { cylinder, plane, rounded, tau, tubes } from '../../model.js';
import { shape, withDetailLevels } from '../champignons/surface.js';
import { deck } from './layout.js';
import { sizes, surface } from './profiles.js';

const { sin, cos, PI } = Math;
const nets = new Map();
const stickers = new Map();
const bags = new Map();

// Both sets of strands sit on the peel. The open ends leave the fruit
// visible through the white diamond sleeve even from underneath.
function foam(type, far) {
  const large = type === 'formosa';
  const count = far ? 9 : large ? 20 : 16;
  const steps = far ? 9 : large ? 22 : 15;
  const paths = [];
  for (const hand of [-1, 1]) for (let i = 0; i < count; i++) {
    paths.push(Array.from({ length: steps + 1 }, (_, j) => {
      const t = j / steps;
      const a = tau * i / count + hand * (t - 0.5) * (large ? 2.57 : 1.58);
      const v = (large ? 0.119 : 0.096) + t * (type === 'yellow' ? 0.56 : 0.703);
      const [x, y, z] = surface(type, a, v);
      const r = 1.061 + 0.089 * (2 * t - 1) ** 6;
      return [x * r, y * 1.056, z * r];
    }));
  }
  const net = tubes(paths, far ? 0.0024 : 0.00202, 3);
  net.name = 'Filet • ' + type;
  return net;
}

function bag(type) {
  const [rx, ry, rz] = sizes[type];
  return shape('Sachet • ' + type, (add, far) => {
    add(null, far ? 12 : 26, far ? 8 : 15, (u, t) => {
      const a = tau * u;
      const v = Math.min(1, t * 1.22);
      const tip = Math.max(0, t - 1 / 1.22) * 5.55;
      const phase = sin(7 * a + 3 * t) * cos(4 * a - t);
      const puff = sin(v * PI) ** 0.44;
      const r = 0.18 + 0.96 * puff + 0.674 * tip + 0.082 * phase;
      return [rx * r * sin(a), ry * (1.078 * (2 * v - 1) + tip * (0.572 + 0.184 * phase)),
        rz * (r - tip * 0.592) * cos(a), u, t];
    }, false, true);
  });
}

// Project the sticker onto a patch of the curved peel instead of placing
// a flat disk tangent to the fruit.
function sticker(type) {
  return shape('Pastille • ' + type, (add, far) => {
    add(null, far ? 9 : 20, far ? 2 : 5, (u, v) => {
      const x = sin(tau * u) * v, y = cos(tau * u) * v;
      const [a, b, c] = surface(type, PI + x * 0.324, (type === 'yellow' ? 0.754 : 0.53) + y * 0.068);
      return [a, b, c - 0.00064, 0.5 + x * 0.483, 0.5 + y * 0.478];
    }, false, true);
  });
}

function tray(piece, m, print) {
  // The local +Z axis is the open face of the carton.
  piece.box(m.plain, [0, 0, -0.0375], [0.078, 0.122, 0.0014], undefined, 0xc9a26f);
  for (const side of [-1, 1]) {
    piece.box(m.plain, [side * 0.0387, 0, -0.017], [0.0013, 0.122, 0.042], undefined, 0xd6b17d);
    piece.box(m.plain, [0, side * 0.0605, -0.017], [0.078, 0.0013, 0.042], undefined, 0xd6b17d);
    print.put(piece, plane, m.ink, 20, [side * 0.03945, 0, -0.017], [0.121, 0.041, 1],
      [PI / 2, 0, side * PI / 2, 'ZXY']);
    print.put(piece, plane, m.ink, 21, [0, side * 0.06125, -0.017], [0.077, 0.041, 1], [-side * PI / 2, 0, 0]);
  }
}

const tags = { granadilla: 25, hass: 27, xxl: 24, papaya: 24, yellow: 26 };
export function dressFruit(piece, m, print, type, index) {
  if (type === 'kiwano') tray(piece, m, print);
  if (type === 'starfruit' || type === 'guava') {
    if (!bags.has(type)) bags.set(type, bag(type));
    piece.put(bags.get(type), m.film, [0, 0, 0]);
  }
  if (['yellow', 'cherimoya', 'formosa'].includes(type)) {
    if (!nets.has(type)) nets.set(type, withDetailLevels(foam(type, false), foam(type, true)));
    piece.put(nets.get(type), m.net, [0, 0, 0]);
  }
  if (Object.hasOwn(tags, type) && (index % 3 || type === 'xxl')) {
    if (!stickers.has(type)) stickers.set(type, sticker(type));
    print.put(piece, stickers.get(type), m.ink, tags[type], [0, 0, 0]);
  }
}

export function edgePacks(model, m, print) {
  // Four standing tamarind boxes beside the inverted crates on the pear side.
  for (let i = 0; i < 4; i++) {
    const box = model.child([-0.879 + 0.004 * cos(i), deck + 0.086, -0.449 + i * 0.094],
      [0, 0.046 * sin(i * 3.6), 0]);
    box.put(rounded, m.plain, [0, 0, 0], [0.231, 0.17, 0.08], undefined, 0xa31619);
    print.put(box, plane, m.ink, 22, [0, 0.0852, 0], [0.229, 0.078, 1], [-PI / 2, 0, PI]);
    print.put(box, plane, m.ink, 22, [0, 0, -0.0402], [0.228, 0.161, 1], [0, PI, 0]);
    box.put(rounded, m.film, [0, 0, 0], [0.233, 0.172, 0.081]);
  }

  // The pale stalks rest lengthwise inside the oak edging, next to the kumquats.
  for (let i = 0; i < 5; i++) {
    const stick = model.child([0.824 + i * 0.039, deck + 0.0135, 0.353 + 0.009 * sin(i * 3)],
      [-PI / 2, 0.087 * sin(i * 3.5), 0, 'YXZ']);
    for (const side of [-1, 1]) {
      stick.put(cylinder, m.plain, [side * 0.007, 0, 0], [0.0064, 0.26, 0.0064], undefined, 0xe1e7ac);
      stick.put(cylinder, m.sleeves, [side * 0.007, -0.087, 0], [0.008, 0.083, 0.008]);
    }
    stick.put(rounded, m.film, [0, 0, 0], [0.033, 0.269, 0.027]);
    stick.put(cylinder, m.cream, [0, -0.052, 0], [0.0169, 0.033, 0.0124]);
    print.put(stick, plane, m.ink, 23, [0, -0.052, 0.0126], [0.025, 0.032, 1]);
  }
}

import { plane, randomSource, tau } from '../../model.js';
import { covered } from '../champignons/surface.js';
import { fold, peel, shade } from './surface.js';

const { abs, sin, cos, PI, min, max } = Math;
const height = 0.147;
const heel = 0.025;
const collar = 0.010;
const goldenAngle = PI * (3 - Math.sqrt(5));

// Rounded heel, full shoulders and a narrow neck. Close and distant fruit
// share the same cut plane and the same attachment point for the crown.
function radius(t) {
  return 0.0508 * (1 - 0.088 * t - 0.11 * t ** 3)
    - (0.0508 - heel) * (1 - t) ** 15 - (0.0508 * 0.802 - collar) * t ** 11;
}

// Interleaved eyes, with a slightly upturned bract in the centre of each
// one. Vertex tint keeps the seams green and the exposed ridges golden.
const rind = peel('Ananas', (add, far) => {
  const segments = far ? 20 : 36;
  add(14, segments, 16, (u, t) => {
    const a = u * tau, r = radius(t);
    return [r * sin(a), t * height, r * cos(a), fold(u * 4), fold(t * 2), far ? 0.79 : 0.41];
  }, false, true);
  add(14, segments, 1, (u, v) => [v * heel * sin(u * tau), 0, v * heel * cos(u * tau)], false, true);
  if (far) return;

  const rows = 12, around = 10;
  for (let j = 0; j < rows; j++) for (let i = 0; i < around; i++) {
    const phi = tau * (i + (j % 2) / 2 + 0.052 * sin(17 * i + j) + 0.073 * j) / around;
    const mid = 0.05 + (j + 0.5) * 0.9 / rows + 0.006 * cos(phi * 3);
    const warmth = 0.98 + 0.239 * sin(phi * 7 + j * 4);
    add(14, 12, 4, (u, v) => {
      const b = u * tau;
      const arc = v / (abs(cos(b)) + abs(sin(b))) ** 0.55;
      const x = arc * sin(b), y = arc * cos(b);
      const t = mid + y * 0.071 + x * 0.009;
      const a = phi + x * PI / around;
      const r = radius(t) + 0.00025 + 0.0043 * sin(PI * (0.22 + 0.78 * v))
        + 0.00071 * sin(4 * b + phi) * v + 0.00068 * y;
      const value = warmth * (0.5 + 0.68 * sin(PI * v) + 0.08 * y);
      return [r * sin(a), height * t, r * cos(a), 0.45 + 0.155 * x + 0.19 * sin(phi),
        0.47 + 0.124 * y + 0.23 * cos(j), value];
    }, false, true);
    add(6, 4, 3, (u, v) => {
      const w = 2 * u - 1;
      const a = phi + w * 0.16 * (1 - 0.94 * v);
      const t = mid - 0.024 + 0.038 * v + 0.017 * w * w;
      const r = radius(t) + 0.0024 + 0.0041 * v + 0.0024 * abs(w);
      return [r * sin(a), height * t, r * cos(a), u, v, 0.69 + 1.13 * v + 0.58 * abs(w)];
    });
  }
});

for (const level of new Set([rind, covered(rind)])) {
  const { position, color } = level.attributes;
  for (let i = 0; i < position.count; i++) {
    const a = Math.atan2(position.getX(i), position.getZ(i));
    const t = position.getY(i) / height;
    const relief = Math.hypot(position.getX(i), position.getZ(i)) - radius(t);
    const green = min(1, max(0, 1.14 * t - 0.4 + 0.25 * sin(a * 6 + t * 13)
      + 0.41 * max(0, 1 - relief * 333)));
    const pigment = shade(0xfff3cb).lerp(shade(0x66b04a), green).multiplyScalar(color.getX(i));
    color.setXYZ(i, pigment.r, pigment.g, pigment.b);
  }
}

const stem = peel('Cœur de la couronne', (add, far) => {
  add(13, far ? 12 : 28, 8, (u, t) => {
    const a = tau * u, rib = cos(7 * a - 3 * t);
    const r = 0.0108 - 0.0033 * t + 0.00072 * rib * (1 - t);
    return [r * sin(a), -0.001 + 0.028 * t, r * cos(a), u, t, 0.44 + 0.47 * t + 0.16 * rib];
  }, false, true);
  add(13, far ? 8 : 14, 1, (u, t) => [
    0.0075 * t * sin(tau * u), 0.027, 0.0075 * t * cos(tau * u),
  ], true, true);
});

// Each blade begins inside the same stem. Outer leaves curve downwards,
// middle leaves arch out and the inner spear leaves stand almost upright.
function blade(drop) {
  return peel('Feuille d’ananas', (add, far) => {
    const rows = far ? 6 : 18;
    add(13, far ? 4 : 8, rows, (u, t) => {
      const w = 2 * u - 1, edge = abs(w);
      const serration = !far && edge === 1 && Math.round(t * rows) % 2 ? 0.034 : 0;
      const taper = (0.29 + 0.9 * sin(PI * t ** 0.67)) * (1 - t ** 1.85);
      const x = w * taper * (1 + serration);
      const ridge = (0.038 * edge ** 2 - 0.012 * cos(w * PI)) * taper;
      const y = t - drop * t ** 3 + ridge;
      const z = 0.32 * t + 0.68 * t * t - ridge;
      const vein = 0.126 * cos(w * PI * 4) + 0.33 * edge ** 6;
      const light = (0.29 + 0.81 * sin(PI * t * 0.68)) * (1 + vein);
      return [x, y, z, u, t, light];
    });
  });
}

const leaves = [blade(0.84), blade(0.451), blade(0.071)];
const pigments = [0x587a61, 0x91aa74, 0x719367, 0x658c6c, 0x9ca372];

function crown(fruit, m, rng) {
  const tuft = fruit.child([0, height, 0], [0, tau * rng(), 0]);
  const heightScale = 0.72 + 0.35 * rng();
  const spread = 0.88 + 0.20 * rng();
  tuft.put(stem, m.paper, [0, 0, 0], undefined, undefined, 0x71823e);
  for (let i = 0; i < 33; i++) {
    const t = i / 32, a = i * goldenAngle + 0.14 * rng();
    const layer = i < 9 ? 0 : i < 22 ? 1 : 2;
    const reach = (0.056 + 0.015 * sin(PI * t) - 0.049 * t ** 1.8) * (0.83 + 0.29 * rng()) * spread;
    const rise = (0.04 + 0.083 * t) * (0.84 + 0.26 * rng()) * heightScale;
    const width = 0.0113 + 0.0032 * rng() - 0.0034 * t;
    const r = 0.0058 - 0.0038 * t;
    tuft.put(leaves[layer], m.paper, [r * sin(a), 0.0015 + 0.021 * t, r * cos(a)],
      [width, rise, reach], [0, a, (rng() - 0.5) * 0.295, 'YXZ'], pigments[i % pigments.length]);
  }
}

const sites = Array.from({ length: 7 }, (_, i) => {
  const a = i * tau / 6 + 0.302 + 0.04 * sin(i * 11);
  const r = i === 6 ? 0 : 0.138 + 0.005 * sin(i * 3.7);
  return { x: r * sin(a), z: r * cos(a), a };
});

// A fitted coir mat, with pressed darker fibres at the seven points of contact.
const mat = peel('Fond en fibres', (add, far) => {
  const distance = (x, z) => min(...sites.map(p => Math.hypot(x - p.x, z - p.z)));
  add(12, far ? 36 : 80, far ? 14 : 35, (u, v) => {
    const r = 0.204 * (1 - v), x = r * sin(tau * u), z = r * cos(tau * u);
    const d = distance(x, z);
    const light = (0.036 + 0.41 * min(1, d ** 2 / 0.005)) * (0.93 + 0.17 * sin(48 * v));
    return [x, 0.00015, z, fold(u * 12), fold(v * 3), light];
  }, false, true);
  if (far) return;
  const random = randomSource(3888);
  for (let i = 0; i < 630; i++) {
    const a = tau * random(), r = 0.199 * Math.sqrt(random());
    const x = r * sin(a), z = r * cos(a);
    const d = distance(x, z);
    if (d < 0.042) continue;
    const yaw = a + (random() - 0.5) * 1.87;
    const l = min(0.025, 0.204 - r, d - 0.034);
    const light = (0.23 + 0.55 * random()) * min(1, d / 0.072);
    add(12, 1, 4, (u, v) => {
      const along = (2 * v - 1) * l, across = 0.0027 * (u - 0.5) + 0.002 * sin(6 * v);
      return [x + along * cos(yaw) + across * sin(yaw), 0.0002 + 0.002 * sin(PI * v),
        z - along * sin(yaw) + across * cos(yaw), u, v, light];
    });
  }
});

export function pineapple(fruit, m, rng, label = true, tint = 0xfff6e4) {
  fruit.put(rind, m.produce, [0, 0, 0], undefined, [0, tau * rng(), 0], tint);
  crown(fruit, m, rng);
  if (label) {
    fruit.rod(m.reed, [0, height + 0.002, 0.009], [0.006, 0.119, 0.054], 0.00058);
    fruit.put(plane, m.pineappleTag, [0.006, 0.106, 0.055], [0.043, 0.025, 1], [-0.166, 0.084, 0.142]);
  }
}

export function pineapples(root, m, rng) {
  root.put(mat, m.paper, [0, 0, 0]);
  for (let i = 0; i < 7; i++) {
    const center = i === 6;
    const { x, z, a } = sites[i];
    const size = (center ? 1.05 : 0.949) + 0.057 * rng();
    const tilt = center ? 0.021 : 0.077 + 0.061 * rng();
    const fruit = root.child([x, size * heel * sin(tilt), z],
      [tilt, a, 0, 'YXZ'], [size, size, size]);
    pineapple(fruit, m, rng, !center && i % 2 === 0,
      [0xfff6e4, 0xffddbb, 0xc8e399, 0xfcebbe, 0xffe5b5, 0xdcec9d, 0xfff4e4][i]);
  }
}

import * as THREE from 'three';
import { randomSource, tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { pile } from '../tropical/pile.js';
import { fruit } from './fruit.js';
import { offsets } from './seating.js';

const { sin, cos, PI, abs, max, min } = Math;
const pole = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI / 2);
const packs = {
  orangeFilet: {
    seeds: [706, 1121, 1690], colour: 0xc90a20, end: 0.128, band: 0.073, pitch: 43,
    fill: { cols: 2, rows: 3, layers: [1, 1, 0.28], r: 0.0333, length: 1.005, width: 0.159, depth: 0.242, gather: 0.004 },
  },
  citronFilet: {
    seeds: [187, 231, 232], colour: 0xffde59, end: 0.087, band: 0.062, pitch: 45,
    fill: { cols: 2, layers: [1, 1], r: 0.0307, length: 1.199, width: 0.162, depth: 0.163, gather: 0.016 },
  },
  limeFilet: {
    seeds: [8173, 8815, 5278], colour: 0x40684f, end: 0.084, band: 0, pitch: 39,
    fill: { cols: 3, layers: [1, 0.72], r: 0.0266, length: 1.113, width: 0.15, depth: 0.135, gather: 0.031 },
  },
};

// A taut mesh spans neighbouring fruit. Sample the support of the pile
// and its two closures, then fit both the net and its print to this hull.
function wrap(items, centre, { end, band }) {
  const planes = [];
  for (let i = 0; i < 32; i++) for (let j = -10; j <= 10; j++) {
    const a = tau * i / 32, b = PI * j / 20.16;
    const x = cos(a) * cos(b), y = sin(a) * cos(b), z = sin(b);
    let h = (band / 2 + 0.001) * abs(x) + 0.001 * abs(y) + end * abs(z);
    for (const p of items) {
      const axis = x * p.axis.x + y * p.axis.y + z * p.axis.z;
      const extent = Math.sqrt(p.r ** 2 + p.stretch * axis * axis);
      h = max(h, p.x * x + (p.y - centre) * y + p.z * z + extent + 0.0012);
    }
    planes.push({ x, y, z, h });
  }
  planes.push({ x: 0, y: 0, z: 1, h: end }, { x: 0, y: 0, z: -1, h: end });
  return (x, z, dx, dy, dz) => {
    let radius = Infinity;
    for (const p of planes) {
      const dot = dx * p.x + dy * p.y + dz * p.z;
      if (dot > 0.00001) radius = min(radius, (p.h - x * p.x - z * p.z) / dot);
    }
    return radius;
  };
}

// Last quarter of the atlas. Tape runs over the crown, around both
// shoulders and under the packet. The narrow lime ticket has one crimp.
function print(column, u, v) {
  return [(column + 0.009 + 0.982 * u) / 4, (0.992 - 0.984 * v) / 4];
}

function makeBag(type, variant) {
  const spec = packs[type];
  const { end, band, pitch, seeds, fill } = spec;
  const items = pile(randomSource(seeds[variant]), { rows: 2, ...fill, relax: 110, pitch: 1.35, floor: 0.0024 });
  for (const p of items) p.rotation.multiply(pole);
  const centre = max(...items.map((p) => p.y + p.ry)) * 0.5;
  const reach = wrap(items, centre, spec);
  const net = shape('Filet • ' + type, (add, far) => {
    add(null, far ? 24 : 48, far ? 18 : 38, (u, v) => {
      const x = sin(tau * u), y = cos(tau * u), z = -end * cos(PI * v);
      const r = reach(0, z, x, y, 0);
      return [r * x, centre + r * y, z, u * pitch, v];
    }, true, true);
  });
  const ribbon = shape('Bandeau • ' + type, (add, far) => {
    if (band) {
      const front = type === 'orangeFilet' ? 0 : variant === 2 ? 2 : 1;
      for (const upper of [true, false]) {
        const column = upper || !front ? front : 3 - front;
        add(null, far ? 4 : 12, far ? 14 : 40, (u, v) => {
          const a = (upper ? 0 : PI) + PI * v;
          const x = (u - 0.5) * band + (0.016 * (variant - 1) + 0.011 * cos(a)) * sin(a);
          const dy = sin(a), dz = -cos(a);
          const ripple = 0.0013 * sin(a * 10 + u * 7 + variant) * sin(u * 22 - a * 5);
          const r = reach(x, 0, 0, dy, dz) + 0.00135 + (upper ? ripple * dy : 0);
          return [x, centre + r * dy, r * dz, ...print(column, u, v), 0.93 + ripple * 99];
        }, true);
      }
    } else {
      add(null, 4, far ? 9 : 26, (u, v) => {
        const a = (2.16 + 0.14 * variant) * v, y = sin(a), z = cos(a);
        const w = 0.008 + 0.032 * THREE.MathUtils.smoothstep(v, 0.32, 0.41) - 0.007 * v ** 54;
        const x = (u - 0.5) * w + 0.03 * (variant - 1) * v;
        const r = reach(x, 0, 0, y, z) + 0.0016 + 0.008 * v ** 2 + 0.002 * sin(a * 6) * v;
        return [x, centre + r * y, r * z, ...print(3, u, min(1, (1 - v) * 1.68))];
      });
    }
  });
  // Leave room for variations in the rind, then seat the actual geometry
  // against the inside of the stretched mesh, not a flat crate floor.
  const seed = seeds[variant];
  items.forEach((p, i) => {
    p.full = p.y > 0.049;
    p.r *= 0.992;
    p.l *= 0.992;
    p.y += (offsets[seed]?.[i] ?? 0) * 0.0001;
  });
  return { items, net, ribbon, centre, seed };
}

const patterns = new Map();
export function bagPattern(type, variant) {
  const key = type + variant;
  if (!patterns.has(key)) patterns.set(key, makeBag(type, variant));
  return patterns.get(key);
}

export function bag(model, m, type, variant, random) {
  const { items, net, ribbon, centre } = bagPattern(type, variant);
  for (const p of items) fruit(model, m, type, p, random, p.full);
  model.put(net, m.net, [0, 0, 0], undefined, undefined, packs[type].colour);
  model.put(ribbon, m.ribbon, [0, 0, 0]);
  if (type === 'limeFilet') {
    for (const z of [-packs[type].end, packs[type].end]) {
      model.box(m.crimp, [0, centre, z], [0.008, 0.005, 0.004]);
    }
  }
}

// x, z, yaw (degrees) and the variant of each packet. The upper packets
// bridge the gaps between the lower ones. Heights are in millimetres.
export const placements = {
  orangeFilet: [
    [-89, -135, -4, 2], [89, -135, 184, 1], [-89, 135, 176, 0], [89, 135, 5, 2],
    [-83, -8, -11, 0, 132.15], [82, 11, -12, 2, 131.7],
  ],
  citronFilet: [
    [-89, -182, 184, 2], [89, -182, -4, 1], [-89, 0, -5, 1],
    [89, 0, 175, 0], [-89, 182, -3, 0], [89, 182, 3, 2],
    [-76, -99, -25, 0, 111.75], [88, -95, 157, 0, 122.9], [-17, 103, 21, 0, 92.8],
  ],
  limeFilet: [
    [-89, -182, -9, 2], [89, -182, 189, 1], [-89, 0, 12, 1],
    [89, 0, -11, 2], [-89, 182, 172, 0], [89, 182, 4, 1],
    [-78, -124, 85, 1, 114.43], [81, -138, -46, 1, 113.45], [-79, 137, 121, 2, 117.68],
    [78, 137, -19, 1, 113.91], [5, 3, 83, 2, 90.81],
  ],
};

export function fillBags(model, m, { type, seed }) {
  const random = randomSource(seed);
  for (const [x, z, yaw, variant, lift = 0] of placements[type]) {
    const offset = type === 'limeFilet' ? -1.2 : 0.15;
    const base = model.child([x / 1000, (26.5 + lift + offset) / 1000, z / 1000], [0, yaw * PI / 180, 0]);
    bag(base, m, type, variant, random);
  }
}

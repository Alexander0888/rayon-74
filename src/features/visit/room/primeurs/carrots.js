import * as THREE from 'three';
import { tau } from '../../model.js';
import { bed, footprint } from './bed.js';
import { patchwork, putHarvest } from './mesh.js';

const { lerp, smoothstep } = THREE.MathUtils;
const { cos, sin, min, max, abs, PI } = Math;

// Distance from the crown and radius, relative to the shoulder. The loose
// roots have washed, rounded ends. Bunched carrots retain the fine taproot.
const loose = [
  [0, 0.33],
  [0.01, 0.51],
  [0.031, 0.77],
  [0.065, 0.95],
  [0.097, 1],
  [0.155, 1],
  [0.23, 0.98],
  [0.34, 0.95],
  [0.45, 0.91],
  [0.55, 0.864],
  [0.64, 0.822],
  [0.73, 0.75],
  [0.81, 0.68],
  [0.88, 0.6],
  [0.92, 0.53],
  [0.956, 0.438],
  [0.978, 0.315],
  [0.993, 0.18],
  [1, 0],
];
const bunch = [
  [0, 0.29],
  [0.008, 0.53],
  [0.025, 0.82],
  [0.046, 0.958],
  [0.083, 1],
  [0.127, 0.99],
  [0.182, 0.963],
  [0.258, 0.932],
  [0.334, 0.903],
  [0.415, 0.855],
  [0.502, 0.789],
  [0.586, 0.71],
  [0.662, 0.636],
  [0.738, 0.615],
  [0.812, 0.533],
  [0.875, 0.428],
  [0.936, 0.284],
  [0.972, 0.167],
  [1, 0.051],
  [1.047, 0.023],
  [1.087, 0],
];

export function carrot(random, length, radius, tied = false) {
  const bend = (random() - 0.5) * radius * (tied ? 1.16 : 1.22);
  const twist = (random() - 0.5) * radius * 0.41,
    phase = random() * tau;
  const taper = tied ? 0.68 + random() * 0.509 : 0.54 + random() * 0.835;
  const tint = new THREE.Color(tied ? 0xff8718 : 0xeb6d11);
  tint.g *= 0.78 + random() * 0.429;
  tint.r *= 0.827 + random() * 0.24;
  const stub = !tied ? 0.0013 + random() ** 1.5 * 0.0075 : 0;
  const tip = (random() - 0.5) * 0.015;
  const sections = (tied ? bunch : loose).map(([t, r]) => ({
    d: (t - 0.415) * length,
    r: radius * r * (1 + (1 - taper) * (r - 1) * smoothstep(t, 0.15, 0.91)),
    rise: twist * sin(t * PI) * cos(phase + t * 4),
    offset:
      bend * sin(PI * t) +
      twist * sin(t * tau) +
      tip * smoothstep(t, 0.95, 1.09) +
      (tied ? 0.007 * sin(phase) * sin((t - 1) * 23) * smoothstep(t, 0.95, 1) : 0),
    t,
  }));
  if (!tied) {
    const d = sections[0].d;
    sections.unshift(
      ...[
        [1, 0],
        [0.98, 0.21],
        [0.76, 0.238],
        [0.24, 0.27],
        [0.12, 0.35],
      ].map(([s, r]) => ({
        d: d - s * stub,
        r: r * radius,
        t: -s,
        offset: 0,
        rise: 0,
      })),
    );
  }
  return { sections, tint, phase, length, tied };
}

const crown = new THREE.Color(0x9d7337);
const green = new THREE.Color(0x789442),
  cut = new THREE.Color(0xdeb97b);
const tip = new THREE.Color(0xe3ba71);

export function drawCarrot(mesh, root, pose) {
  const { phase, tint, sections, tied } = root;
  const { x, y, z, dx, dz, slope } = pose;
  const color = new THREE.Color();
  const rows = sections.length - 1;
  mesh.grid(
    16,
    rows,
    (u, v, i, j) => {
      const { d, offset, rise, r, t } = sections[j];
      const a = u * tau;
      const ripple = cos(3 * a + phase + t * 5) * 0.018 + sin(5 * a - phase + 8 * t) * 0.012;
      const scar = sin(9 * a + phase) + 0.36 * sin(17 * a - phase);
      const radius = r * (1 + ripple + (t < 0 ? scar * 0.131 : 0.019 * sin(92 * t + phase + sin(a))));
      const cross = offset + radius * cos(a);
      const height = y + d * slope + rise + radius * sin(a);
      if (t < 0) {
        color
          .copy(crown)
          .lerp(green, 0.45 - 0.41 * t)
          .lerp(cut, smoothstep(-t, 0.83, 1))
          .multiplyScalar(0.815 + 0.22 * scar);
      } else {
        color
          .copy(tint)
          .lerp(crown, (tied ? 0.59 : 0.83) * (1 - smoothstep(t + 0.014 * scar, 0, 0.082)))
          .lerp(tip, tied ? smoothstep(t, 0.906, 1.04) : 0.28 * smoothstep(t, 0.949, 1));
      }
      color.multiplyScalar(0.79 + 0.21 * sin(a));
      return [
        x + dx * d + dz * cross,
        height,
        z + dz * d - dx * cross,
        color,
        u + phase / tau,
        0.04 + max(t, 0) * 0.87 + 0.028 * sin(phase),
      ];
    },
    { closed: true, step: 3 },
  );
}

export function loosePile(random) {
  const pile = [],
    tray = bed();
  for (let i = 0; i < 123; i++) {
    const base = i < 30;
    const size = (base ? 0.66 : 1) * random();
    const length = 0.112 + size * 0.088;
    const radius = 0.0135 + size * 0.0038 + (base ? 0.0021 : 0.0042) * random();
    const root = carrot(random, length, radius);
    let best;
    for (let trial = 0; trial < (base ? 6 : 38); trial++) {
      const angle = base ? PI * (i % 2) + (random() - 0.5) * 0.155 : random() * tau;
      const { dx, dz, left, right, back, front } = footprint(root.sections, angle);
      const x = base
        ? THREE.MathUtils.clamp(((i % 10) - 4.5) * 0.0354 + (random() - 0.5) * 0.004, left, right)
        : lerp(left, right, 0.5 + 0.5 * cos(PI * random()));
      const z = base
        ? THREE.MathUtils.clamp((Math.floor(i / 10) - 1) * 0.181 + (random() - 0.5) * 0.018, back, front)
        : lerp(back, front, 0.5 + 0.5 * cos(PI * random()));
      const pose = tray.fit(root.sections, { x, z, dx, dz });
      if (pose.top > 0.159 + 0.023 * (1 - abs(z) / 0.275) || (z - back < 0.032 && abs(x) < 0.117 && pose.top > 0.135))
        continue;
      const cost = pose.y + 0.36 * pose.top - min(pose.empty, 630) * 0.000105 + 0.021 * random();
      if (!best || cost < best.cost) best = { ...pose, cost };
    }
    if (!best) continue;
    tray.add(root.sections, best);
    pile.push({ root, pose: best });
  }
  return pile;
}

export function looseCrate(model, materials, random) {
  const mesh = patchwork('Carottes en vrac');
  for (const { root, pose } of loosePile(random)) drawCarrot(mesh, root, pose);
  putHarvest(model, [mesh, materials.carrot]);
}

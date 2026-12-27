import * as THREE from 'three';
import { tau } from '../../model.js';
import { bed, footprint } from './bed.js';
import { patchwork, putHarvest } from './mesh.js';
import { confine, veinUV } from './lettuce.js';

const { clamp, smoothstep } = THREE.MathUtils;
const { sin, cos, PI, exp, abs } = Math;
const pale = new THREE.Color(0xd6e49d),
  rind = new THREE.Color(0xe6e8b5),
  cut = new THREE.Color(0xb59666);
const outer = new THREE.Color(0x78a74e),
  heart = new THREE.Color(0xc4df68);

function envelope(t) {
  return 0.246 * (1 - t) + 0.897 * sin(PI * t * 0.832) ** 1.19;
}

// The stems of the next row nest between the open crowns beneath them.
const rows = [
  [-0.115, -0.149, 0.086, 0.246],
  [0.002, -0.151, 3.067, 0.248],
  [0.116, -0.144, 0.148, 0.263],
  [-0.117, 0.133, 3.236, 0.246],
  [0.006, 0.128, -0.109, 0.263],
  [0.117, 0.142, 3.046, 0.243],
  [-0.069, -0.007, 3.358, 0.285],
  [0.054, 0.067, 2.944, 0.277],
];

export function romainePile(random) {
  const tray = bed();
  return rows.map(([cx, cz, yaw, length]) => {
    const radius = 0.0477 + random() * 0.0044;
    const curve = (random() - 0.5) * 0.029;
    const sections = Array.from({ length: 21 }, (_, j) => {
      const t = j / 20;
      return { d: (t - 0.562) * length, offset: curve * sin(PI * t), rise: 0, r: radius * envelope(t) };
    });
    const { dx, dz, left, right, back, front } = footprint(sections, yaw);
    const pose = tray.fit(sections, { dx, dz, x: clamp(cx, left, right), z: clamp(cz, back, front) }, 0.21);
    tray.add(sections, pose);
    return { ...pose, radius, length, curve };
  });
}

function romaine(mesh, root, random) {
  const { x, y, z, dx, dz, slope, length, radius, curve } = root;
  const color = new THREE.Color();
  const shift = random() * tau;
  function blade(t, cross, rise, tile, u, v) {
    const d = (t - 0.562) * length,
      lateral = cross + curve * sin(PI * t);
    return [
      ...confine(x + d * dx + lateral * dz, y + d * slope + rise, z + d * dz - lateral * dx),
      color,
      ...veinUV(tile, u, v),
    ];
  }
  mesh.grid(
    16,
    5,
    (u, v) => {
      const a = tau * u,
        r = 0.018 * Math.min(1, v * 2.7) * (1 + 0.064 * cos(a * 4));
      color.copy(cut).lerp(rind, smoothstep(v, 0.18, 0.61));
      return blade(0.131 * smoothstep(v, 0.33, 1), r * cos(a), r * sin(a), 0, 0.27 + u * 0.23, 0.37 + v * 0.19);
    },
    { closed: true },
  );
  for (let i = 0; i < 15; i++) {
    const n = i < 6 ? 0 : i < 11 ? 1 : 2;
    const angle = (i < 6 ? i / 6 : i < 11 ? 0.092 + (i - 6) / 5 : 0.162 + (i - 11) / 4) * tau + shift;
    const yaw = (random() - 0.5) * 0.739;
    const phase = random() * tau;
    const reach = 1.072 - n * 0.073 - random() * 0.141;
    const hue = 0.81 + 0.31 * random();
    const width = 0.748 + 0.142 * n + 0.153 * random();
    mesh.grid(n ? 10 : 16, n ? 14 : 22, (u, v) => {
      const q = u * 2 - 1,
        edge = abs(q);
      const t = v * reach + 0.029 * n - 0.133 * edge ** 2 * v ** 3 + 0.011 * v * sin(q * 12 + phase);
      const ribs = exp(-q * q * (14 + 73 * v)) * (1 - 0.67 * v);
      const curl = 0.57 * sin(27 * v + 4 * q + phase) + 0.43 * cos(42 * v - 3 * q);
      const fold = sin(11 * v + phase + 6 * q) * sin(5 * q - 18 * v);
      const margin = (0.029 + 0.108 * edge ** 3) * v;
      const al = angle + yaw * v + q * width * (0.536 + 0.45 * smoothstep(v, 0.04, 0.46)) + curl * margin;
      const fringe = n ? 0 : v ** 3 + 0.54 * edge * edge * v;
      const r =
        radius * envelope(t) * (1 - 0.246 * n - 0.062 * q + 0.128 * ribs + 0.061 * fold + 0.131 * edge ** 3 * curl) +
        fringe * (0.012 + 0.009 * curl + 0.004 * sin(q * 13 + phase));
      const rise = r * cos(al);
      const cross = r * sin(al) * 1.423;
      color
        .copy(outer)
        .lerp(heart, n * 0.28)
        .lerp(pale, 0.826 * (1 - smoothstep(t, 0.05, 0.51)))
        .lerp(rind, ribs * 0.87)
        .multiplyScalar(hue * (1 + 0.111 * fold + 0.103 * curl));
      return blade(t, cross, rise, i % 2 ? 2 : 1, u, v);
    });
  }
}

export function romaineCrate(model, m, random) {
  const leaves = patchwork('Laitues romaines');
  for (const root of romainePile(random)) romaine(leaves, root, random);
  putHarvest(model, [leaves, m.leaf]);
}

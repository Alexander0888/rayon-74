import * as THREE from 'three';
import { tau } from '../../model.js';
import { bed, footprint } from './bed.js';
import { patchwork, putHarvest } from './mesh.js';
import { carrot, drawCarrot } from './carrots.js';
import { bind, inside, point, tube, up } from './stems.js';

const { clamp, lerp } = THREE.MathUtils;
const { cos, sin, PI } = Math;
const celery = new THREE.Color(0xc5d56c),
  green = new THREE.Color(0x77a538);
const shades = [0x3d7726, 0x34732e, 0x5d912d, 0x4a802a, 0x27622b, 0x659c33].map((c) => new THREE.Color(c));

// Shoulder centres. Opposing bundles cradle the next row. The two front
// fans expose their ties, with the left bundle opened further towards centre.
const layout = [
  [-0.083, -0.041, PI + 0.04, 0.89],
  [0.089, -0.055, PI - 0.09, 0.88],
  [-0.085, 0.027, -0.06, 0.88],
  [0.092, 0.035, 0.116, 0.91],
  [-0.091, -0.028, PI + 0.02, 0.94],
  [0.086, -0.046, PI - 0.07, 0.935],
  [-0.081, 0.036, -0.074, 0.992],
  [0.076, 0.027, 0.084, 0.92],
  [-0.039, -0.02, PI + 0.125, 1.02],
  [-0.111, 0.069, 0.32, 0.97],
  [0.077, 0.056, 0.08, 1.09],
];

export function bunchPile(random) {
  const tray = bed();
  return layout.map(([x, z, yaw, scale], index) => {
    const roots = [];
    for (let j = 0; j < 7; j++) {
      const rank = j < 4 ? j - 1.5 : j - 5;
      const angle = yaw + rank * (index === 9 ? 0.261 : 0.168) + 0.067 * (random() - 0.5);
      const length = (0.161 + random() * 0.043 - 0.009 * Math.abs(rank)) * scale;
      const root = carrot(random, length, (0.0128 + random() * 0.0032) * scale, true);
      const { dx, dz, left, right, back, front } = footprint(root.sections, angle);
      const across = rank * 0.031,
        along = 0.032 * (random() - 0.5) + (j < 4 ? 0 : 0.008);
      const cx = x + across * cos(yaw) + along * sin(yaw) + dx * length * 0.415;
      const cz = z - across * sin(yaw) + along * cos(yaw) + dz * length * 0.415;
      const pose = tray.fit(root.sections, { x: clamp(cx, left, right), z: clamp(cz, back, front), dx, dz }, 0.255);
      tray.add(root.sections, pose);
      const d = root.sections[0].d;
      const crown = point(pose.x + d * dx, pose.y + d * pose.slope, pose.z + d * dz);
      roots.push({ root, pose, crown });
    }
    const direction = point(-sin(yaw), 0, -cos(yaw));
    const tie = roots.reduce((p, r) => p.add(r.crown), point(0, 0, 0)).divideScalar(roots.length);
    tie.addScaledVector(direction, 0.039);
    tie.y += 0.004;
    return { roots, direction, tie };
  });
}

function leaflet(mesh, start, tip, width, color, roll) {
  const dir = tip.clone().sub(start).normalize();
  const across = up.clone().cross(dir).normalize().applyAxisAngle(dir, roll);
  const light = new THREE.Color();
  mesh.grid(2, 3, (u, t) => {
    const f = t === 0 || t === 1 ? 0.035 : t < 0.5 ? 0.83 : 1;
    const w = (u * 2 - 1) * f * width;
    const y = f * (u === 0.5 ? 0.0015 : 0.0002);
    light.copy(color).multiplyScalar((0.8 + 0.24 * t) * (u === 0.5 ? 1.22 : 0.91));
    return [
      lerp(start.x, tip.x, t) + w * across.x,
      lerp(start.y, tip.y, t) + w * across.y + y,
      lerp(start.z, tip.z, t) + w * across.z,
      light,
    ];
  });
}

// A divided carrot leaf has a long bare petiole and paired pinnae. Give each
// blade its own roll, with the terminal blade following the end of the rib.
function frond(stems, crown, knot, tip, color, random, lift) {
  const elbow = knot.clone().lerp(tip, 0.49);
  elbow.y += lift;
  elbow.x += 0.061 * (random() - 0.5);
  inside(elbow);
  const path = new THREE.CatmullRomCurve3([crown, knot, elbow, tip]);
  tube(stems, path, 16, 6, 0.00314, 0.00029, celery, green);
  for (let i = 0; i < 6; i++) {
    for (const sign of [-1, 1]) {
      const t = 0.454 + 0.077 * i + random() * 0.087;
      const start = path.getPoint(t),
        dir = path.getTangent(t);
      const roll = 1.66 * (random() - 0.5);
      const across = up.clone().cross(dir).normalize().applyAxisAngle(dir, roll);
      const axis = dir.multiplyScalar(0.6).addScaledVector(across, 0.8 * sign);
      const side = up.clone().cross(axis).normalize();
      const length = (0.052 - 0.0053 * i) * (0.81 + 0.39 * random());
      const end = inside(start.clone().addScaledVector(axis, length));
      leaflet(stems, start, end, 0.0014, color, roll);
      for (let j = 0; j < 3; j++) {
        for (const s of [-1, 1]) {
          const p = start.clone().lerp(end, 0.1 + 0.243 * j + 0.11 * random());
          const w = length * (0.38 - 0.053 * j) + 0.004;
          const q = p
            .clone()
            .addScaledVector(axis, w * 0.84)
            .addScaledVector(side, w * 0.59 * s);
          q.y += (random() - 0.6) * 0.012;
          leaflet(stems, p, inside(q), w * (0.091 + 0.102 * random()), color, roll + s * 0.47);
        }
      }
    }
  }
}

export function bunchCrate(model, m, random) {
  const roots = patchwork('Carottes en bottes'),
    tops = patchwork('Fanes, tiges et liens');
  for (const [i, bundle] of bunchPile(random).entries()) {
    const { tie, direction: dir } = bundle;
    const across = point(dir.z, 0, -dir.x);
    for (const [j, { root, pose, crown }] of bundle.roots.entries()) {
      drawCarrot(roots, root, pose);
      const a = (tau * j) / 7;
      const knot = tie.clone().addScaledVector(across, 0.0069 * cos(a));
      knot.y += 0.0051 * sin(a);
      const reach = (j % 3 ? 0.202 : 0.151) + random() * 0.066;
      const tip = tie
        .clone()
        .addScaledVector(dir, reach)
        .addScaledVector(across, (j - 3) * 0.032 + (random() - 0.5) * 0.044);
      if (i === 9) tip.x += 0.024;
      if (i >= 9) tip.x = (i === 9 ? -1 : 1) * (0.067 + Math.abs(tip.x) * 0.463);
      const top = i >= 9;
      if (dir.z > 0 && j % 3) tip.z = 0.258;
      tip.y = (top ? 0.139 : i < 4 ? 0.044 : dir.z > 0 ? 0.079 : 0.082) + 0.035 * random();
      if (i === 8) tip.z = 0.264;
      const lift = top ? 0.009 + random() * 0.017 : i === 8 ? -0.036 : -0.013;
      frond(tops, crown, knot, inside(tip, 0.016), shades[(i + j) % shades.length], random, lift);
    }
    if (i === 8 || i === 4 || i === 5) {
      for (let j = 0; j < 4; j++) {
        const sign = i === 8 ? (j % 2 ? 1 : -1) : i === 4 ? -1 : 1;
        const tip = point(sign * (0.121 + 0.052 * random()), 0.109 + 0.047 * random(), 0.242 + random() * 0.027);
        frond(tops, bundle.roots[j].crown, tie, tip, shades[j], random, -0.018);
      }
    }
    // Shorter lateral fronds emerge from the same band, then bend along
    // the gaps between the two fans and curl up beside the rim.
    if (i >= 4) {
      const side = tie.x > 0 ? 1 : -1;
      for (let j = 0; j < (i >= 9 ? 6 : 4); j++) {
        const knot = tie.clone().addScaledVector(across, (j % 2 ? 1 : -1) * 0.004);
        const lateral = i < 9 && !(j % 2);
        const x = lateral ? (j ? 0.168 * side : 0.025 * side) : tie.x + 0.209 * (random() - 0.5);
        const z = lateral ? 0.029 - 0.104 * random() : dir.z * (0.182 + 0.102 * random());
        const tip = inside(point(x, (lateral ? 0.121 : i >= 9 ? 0.146 : 0.088) + 0.034 * random(), z), 0.013);
        if (i >= 9) tip.x = side * (0.063 + Math.abs(tip.x) * 0.541);
        frond(
          tops,
          bundle.roots[j].crown,
          knot,
          tip,
          shades[(i + j + 3) % shades.length],
          random,
          i >= 9 ? 0.024 : lateral ? 0.003 : -0.028,
        );
      }
    }
    bind(tops, tie, dir.x, dir.z, 0.0105);
  }
  putHarvest(model, [roots, m.carrot], [tops, m.stem]);
}

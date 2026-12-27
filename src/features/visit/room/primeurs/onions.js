import * as THREE from 'three';
import { tau } from '../../model.js';
import { bed, footprint } from './bed.js';
import { patchwork, putHarvest } from './mesh.js';
import { bind, inside, point, tube, up } from './stems.js';

const { clamp, smoothstep } = THREE.MathUtils;
const { sin, cos, PI } = Math;
const ivory = new THREE.Color(0xece3cd),
  pearl = new THREE.Color(0xd6e7a5),
  collar = new THREE.Color(0x9bc058);
const root = new THREE.Color(0xab8759),
  fibre = new THREE.Color(0xecd8b5);
const foliage = [0x407441, 0x3d7737, 0x326331, 0x547e42, 0x3b6d46].map((c) => new THREE.Color(c));
const basal = [
  [0, 0.31],
  [0.004, 0.64],
  [0.013, 0.85],
  [0.029, 0.96],
  [0.043, 1],
  [0.062, 0.953],
  [0.097, 0.752],
  [0.147, 0.592],
  [0.201, 0.512],
  [0.261, 0.493],
  [0.289, 0.441],
  [0.336, 0.389],
  [0.374, 0.306],
  [0.392, 0],
];
const profile = [...basal.slice(0, 11), [0.51, 0.571], [0.677, 0.577], [0.851, 0.526], [1, 0.312]];

function group(tray, x, z, length, angle, random) {
  const stems = [];
  for (let j = 0; j < 4; j++) {
    const span = (j - 1.5) * 0.021;
    const l = length * (0.952 + 0.091 * random());
    const width = 0.0105 + 0.0022 * random();
    const yaw = PI + angle + span * 1.38;
    const offset = (random() - 0.5) * 0.015;
    const sections = profile.map(([t, r]) => ({
      d: (t - 0.279) * l,
      r: r * width,
      offset: offset * sin(t * PI),
      rise: 0.005 * sin(t * PI),
    }));
    const { dx, dz, left, right, back, front } = footprint(sections, yaw);
    const cx = clamp(x + span + dx * 0.279 * l, left, right);
    const cz = clamp(z + (random() - 0.5) * 0.035 + dz * 0.279 * l, back, front);
    const pose = tray.fit(sections, { x: cx, z: cz, dx, dz }, 0.151);
    tray.add(sections, pose);
    function at(t) {
      const d = (t - 0.279) * l,
        bend = offset * sin(t * PI);
      return point(cx + dx * d + dz * bend, pose.y + d * pose.slope + 0.005 * sin(t * PI), cz + dz * d - dx * bend);
    }
    stems.push({ at, width, dx, dz });
  }
  return stems;
}

function bulb(mesh, roots, { at, width, dx, dz }, random) {
  const base = at(0),
    color = new THREE.Color();
  const phase = random() * tau;
  mesh.grid(
    12,
    basal.length - 1,
    (u, v, i, j) => {
      const a = tau * u,
        [t, r] = basal[j];
      const point = at(t),
        radius = width * r * (1 + 0.039 * cos(5 * a + t * 2 + phase));
      const w = radius * cos(a);
      color
        .copy(ivory)
        .lerp(pearl, smoothstep(t, 0.032, 0.149))
        .lerp(collar, smoothstep(t, 0.092, 0.312));
      color.multiplyScalar(0.876 + 0.114 * sin(a) + 0.046 * cos(a * 9 + t));
      return [point.x + dz * w, point.y + radius * sin(a), point.z - dx * w, color];
    },
    { closed: true },
  );
  for (let j = 0; j < 11; j++) {
    const turn = random() * tau;
    const tip = inside(
      base.clone().add(point((random() - 0.5) * 0.03, -0.004 + sin(turn) * 0.013, 0.023 + 0.027 * random())),
      0.001,
    );
    const mid = base
      .clone()
      .lerp(tip, 0.56)
      .add(point(0.004 * cos(turn), 0.005 * sin(turn), 0));
    tube(roots, new THREE.QuadraticBezierCurve3(base, mid, tip), 5, 3, 0.00049, 0.00012, root, fibre);
  }
}

function stalk(mesh, base, through, tip, tone, radius, roll) {
  const joint = through.clone().lerp(tip, 0.43);
  joint.y += 0.009;
  joint.x += 0.012 * cos(roll);
  const path = new THREE.CatmullRomCurve3([base, through, inside(joint), tip]);
  const color = new THREE.Color();
  const axis = point(0, 0, 0),
    right = point(0, 0, 0),
    normal = point(0, 0, 0),
    centre = point(0, 0, 0);
  // The green tubes end in a pale cut edge surrounding a darker opening.
  mesh.grid(
    8,
    12,
    (u, v, i, j) => {
      const t = Math.min(1, j / 10);
      if (!i) {
        path.getPoint(t, centre);
        path.getTangent(t, axis);
        right.crossVectors(up, axis).normalize();
        normal.crossVectors(axis, right);
      }
      const a = tau * u + roll,
        r = radius * (0.83 + 0.17 * sin(PI * t)) * (j === 11 ? 0.846 : j === 12 ? 0.15 : 1);
      const p = centre
        .clone()
        .addScaledVector(right, r * cos(a))
        .addScaledVector(normal, r * 0.831 * sin(a));
      if (j === 12) p.addScaledVector(axis, -0.004);
      color.copy(collar).lerp(tone, smoothstep(t, 0.022, 0.388));
      color.multiplyScalar((0.857 + 0.086 * cos(a * 5) + 0.177 * sin(a)) * (j === 11 ? 1.72 : j === 12 ? 0.049 : 1));
      return [p.x, p.y, p.z, color];
    },
    { closed: true },
  );
}

export function onionCrate(model, m, random) {
  const bulbs = patchwork('Oignons tiges'),
    leaves = patchwork('Tiges creuses'),
    roots = patchwork('Radicelles et liens');
  const tray = bed();
  for (let row = 0; row < 3; row++) {
    const count = 4;
    for (let i = 0; i < count; i++) {
      const angle = (random() - 0.5) * 0.146;
      const x = (i + 0.5 - count / 2) * 0.087;
      const z = [0.058, 0.206, 0.116][row] + 0.054 * (random() - 0.5);
      const length = [0.298, 0.408, 0.359][row];
      const bunch = group(tray, x, z, length, angle, random);
      const tie = bunch.reduce((v, a) => v.add(a.at(0.488)), point(0, 0, 0)).multiplyScalar(0.25);
      inside(tie, 0.026);
      for (const [j, item] of bunch.entries()) {
        bulb(bulbs, roots, item, random);
        for (let k = 0; k < 3; k++) {
          const yaw = (k * tau) / 3 + j * 0.77;
          const via = tie.clone().add(point((j - 1.5) * 0.009, 0.008 * sin(yaw), 0));
          const tip = item.at(1 - random() * 0.19);
          tip.y += 0.006 + random() * 0.018;
          tip.x += 0.065 * (random() - 0.5);
          stalk(
            leaves,
            item.at(0.214 + 0.029 * k),
            via,
            inside(tip, 0.009),
            foliage[(i + j + k) % 5],
            0.0039 + random() * 0.00166,
            yaw,
          );
        }
      }
      bind(roots, tie, 0, 1, 0.021);
    }
  }
  putHarvest(model, [bulbs, m.stem], [leaves, m.stem], [roots, m.stem]);
}

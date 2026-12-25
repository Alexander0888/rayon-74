import * as THREE from 'three';
import { plane, randomSource, tau, tubes } from '../../model.js';
import { shape, withDetailLevels } from '../champignons/surface.js';
import { filets } from './layout.js';

const { sin, cos, PI } = Math;
const stakes = 26;
const courses = 38;
const bottom = 0.009,
  top = filets.rim - 0.023;

const profile = (t) => filets.foot + 0.051 * t + 0.0021 * sin(t * PI);

// Bending one course over, then under, the 26 uprights leaves the air
// gaps and the characteristic facets visible from the side. The following
// course is offset by exactly one stake so the crossings alternate.
const reeds = [-1, 1].map((direction) =>
  shape('Brin d’osier', (add, far) => {
    add(
      null,
      stakes * (far ? 2 : 4),
      far ? 3 : 6,
      (u, v) => {
        const a = tau * u,
          b = tau * v;
        const weave = direction * cos((a * stakes) / 2);
        const offset = 0.042 * weave + 0.009 * sin(5 * a + 0.65) + 0.004 * sin(11 * a);
        const r = 1 + offset + 0.027 * cos(b);
        const y = 0.00496 * sin(b) + 0.0031 * cos((stakes * a) / 2 + 0.28) + 0.00076 * sin(a * 7);
        return [r * sin(a), y, r * cos(a), 2 * u, v, 0.62 + 0.29 * cos(b) + 0.157 * weave + 0.045 * sin(a * 6)];
      },
      false,
      true,
    );
  }),
);

const braid = shape('Rebord croisé', (add, far) => {
  add(
    null,
    far ? 52 : 156,
    far ? 4 : 7,
    (u, v) => {
      const a = tau * u,
        b = tau * v,
        turn = 13 * a;
      const r = 0.18 + 0.0068 * cos(turn) + 0.0048 * cos(b) + 0.0015 * sin(9 * a) + 0.0005 * sin(37 * a);
      const y = 0.0074 * sin(turn) + 0.0047 * sin(b) + 0.0013 * sin(6 * a + 0.5) + 0.00048 * sin(17 * a);
      return [r * sin(a), y, r * cos(a), 2 * u, v, 0.816 + 0.122 * cos(b) + 0.098 * sin(b)];
    },
    false,
    true,
  );
});

const ribs = Array.from({ length: stakes }, (_, i) => {
  const a = (tau * i) / stakes;
  return Array.from({ length: 8 }, (_, j) => {
    const t = j / 7,
      r = profile(t);
    return [r * sin(a), bottom + (filets.rim - 0.016) * t, r * cos(a)];
  });
});
const farRibs = tubes(
  ribs.map((p) => [p[0], p.at(-1)]),
  0.0037,
  4,
);
const uprights = withDetailLevels(tubes(ribs, 0.0035, 6), farRibs);
uprights.name = farRibs.name = 'Montants du panier';

const shell = shape('Fond et doublure', (add, far) => {
  const segments = far ? 26 : 52;
  add(
    null,
    segments,
    6,
    (u, v) => {
      const a = u * tau,
        r = profile(v) - 0.011;
      return [r * sin(a), 0.003 + v * (filets.straw - 0.003), r * cos(a), u, v, 0.27 + 0.19 * v];
    },
    false,
    true,
  );
  for (const side of [0, 1]) {
    add(
      null,
      segments,
      1,
      (u, v) => {
        const a = u * tau,
          r = (1 - v) * (side ? 0.165 : 0.125);
        return [r * sin(a), side ? filets.straw : 0, r * cos(a), u, v, side ? 0.63 : 0.34];
      },
      !side,
    );
  }
});

const foot = shape('Pied en osier', (add, far) => {
  add(
    null,
    far ? 30 : 78,
    far ? 4 : 8,
    (u, v) => {
      const a = u * tau,
        b = v * tau,
        r = filets.foot + 0.0049 * cos(b);
      return [r * sin(a), 0.005 + 0.005 * sin(b), r * cos(a), u, v, 0.6 + 0.27 * cos(b)];
    },
    false,
    true,
  );
});

function packing(far) {
  const rand = randomSource(91603),
    paths = [];
  for (let i = 0; i < (far ? 44 : 310); i++) {
    const a = rand() * tau,
      radius = 0.05 + Math.sqrt(rand()) * 0.101;
    const y = filets.straw + rand() * 0.009,
      extent = 0.013 + rand() * 0.058;
    const rise = rand() * 0.013;
    paths.push(
      [-0.5, 0, 0.5].map((t) => [
        radius * sin(a) + extent * t * cos(a),
        y + rise * (0.65 - Math.abs(t)),
        radius * cos(a) - extent * t * sin(a),
      ]),
    );
  }
  // A few curled strands peek through between the rolls and the rim.
  for (let i = 0; i < (far ? 65 : 465); i++) {
    const a = rand() * tau,
      r = 0.154 + 0.012 * rand(),
      y = filets.straw + 0.008 + 0.029 * rand();
    const curl = (rand() - 0.5) * 0.013,
      length = 0.1 + 0.37 * rand();
    paths.push(
      Array.from({ length: far ? 3 : 5 }, (_, j) => {
        const f = j / (far ? 2 : 4),
          angle = a + f * length;
        const radius = r + curl * (f - 0.5);
        return [radius * sin(angle), y + 0.006 * sin(PI * f) + 0.006 * (f - 0.5), radius * cos(angle)];
      }),
    );
  }
  const strands = tubes(paths, 0.00102, 3);
  const points = strands.attributes.position;
  const colors = new THREE.Float32BufferAttribute(new Float32Array(points.count * 3), 3);
  for (let i = 0; i < points.count; i++) {
    const light = 0.36 + 0.38 * rand() + 0.29 * Math.max(0, (points.getY(i) - filets.straw) / 0.044);
    colors.setXYZ(i, light, light * 0.93, light * 0.76);
  }
  strands.setAttribute('color', colors);
  return strands;
}
const farStraw = packing(true);
const straw = withDetailLevels(packing(false), farStraw);
straw.name = farStraw.name = 'Paille sous les filets';

export function wicker(model, m) {
  const rand = randomSource(160355);
  model.put(plane, m.footprint, [0, 0.001, 0], [0.417, 0.417, 1], [-PI / 2, 0, 0]);
  model.put(shell, m.lining, [0, 0, 0]);
  model.put(straw, m.straw, [0, 0, 0]);
  model.put(uprights, m.ribs, [0, 0, 0]);
  model.put(foot, m.wicker, [0, 0, 0], undefined, undefined, 0x88644d);
  for (let i = 0; i < courses; i++) {
    const t = (i + 0.5) / courses;
    const radius = profile(t);
    const tint = new THREE.Color([0xf4dcc1, 0xffebce, 0xf7e4cd, 0xeed4b6, 0xfff7df][i % 5]).multiplyScalar(
      (0.76 + rand() * 0.31) * (0.48 + 0.47 * t),
    );
    model.put(
      reeds[i % 2],
      m.wicker,
      [0, bottom + t * (top - bottom), 0],
      [radius, 0.96 + rand() * 0.118, radius],
      [0.007 * (rand() - 0.5), 0.016 * (rand() - 0.5), 0.006 * (rand() - 0.5)],
      tint,
    );
  }
  for (const i of [0, 1]) {
    model.put(
      reeds[i],
      m.wicker,
      [0, top - 0.002 + i * 0.0054, 0],
      [0.18, 1, 0.18],
      [0, PI / stakes, 0],
      0xf0dbbb,
    );
    model.put(reeds[i], m.wicker, [0, 0.01 + i * 0.0051, 0], [0.128, 0.87, 0.128], [0, PI / stakes, 0], 0xb58f6e);
  }
  for (let i = 0; i < 4; i++) {
    model.put(
      braid,
      m.wicker,
      [0, filets.rim - 0.012, 0],
      undefined,
      [0, (i * PI) / stakes, 0],
      [0xf4d4ac, 0xffeddd, 0xf2d7b8, 0xfff6ea][i],
    );
  }
}

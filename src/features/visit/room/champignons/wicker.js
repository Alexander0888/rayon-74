import * as THREE from 'three';
import { cylinder, tau, tubes } from '../../model.js';
import { ticket } from './details.js';
import { shape } from './surface.js';

const { sin, cos, PI } = Math;
const pairs = 14;

// Alternating over-under weave. All courses and all the baskets share
// one curved strand. Rotating it one stake reverses the crossings.
const strand = shape('Osier', (add, far) => {
  add(
    13,
    far ? 28 : 84,
    far ? 3 : 5,
    (u, v) => {
      const a = tau * u,
        b = tau * v;
      const weave = cos(a * pairs),
        grain = sin(a * 7 + 0.41);
      const r = 1 + 0.017 * weave + 0.024 * cos(b) + 0.007 * grain;
      const y = sin(b) + 0.13 * grain + 0.11 * sin(3 * a);
      return [r * sin(a), y, r * cos(a), u, v, 0.63 + 0.309 * cos(b) + 0.139 * weave];
    },
    false,
    true,
  );
});
const braid = shape('Bord tressé', (add, far) => {
  add(
    13,
    far ? 48 : 168,
    far ? 4 : 7,
    (u, v) => {
      const a = tau * u,
        b = tau * v;
      const r = 1 + 0.026 * cos(b) + 0.027 * sin(pairs * a);
      return [r * sin(a), sin(b) + 1.24 * cos(pairs * a), r * cos(a), u, v, 0.772 + 0.172 * cos(b)];
    },
    false,
    true,
  );
});
const bed = shape('Paille', (add, far) => {
  add(
    15,
    far ? 32 : 80,
    far ? 5 : 10,
    (u, v) => {
      const a = tau * u,
        r = 1 - v;
      return [
        r * sin(a),
        0.013 * r * r + 0.004 * sin(a * 5) * r,
        r * cos(a),
        1 - Math.abs(1 - ((16 * u) % 2)),
        1 - Math.abs(1 - ((5 * v) % 2)),
        0.117 + 0.256 * r ** 3,
      ];
    },
    false,
    true,
  );
});

function lining(radius, height, foot, rows, flared) {
  // The December 28 baskets have a shallow bowl resting on a tall wicker base.
  const curve = flared ? (v) => radius * (.602 + .233 * v + .165 * v ** 8 -
    .061 * Math.exp(-((v - .784) ** 2) / .00085)) :
    (v) => radius * (0.606 + 0.356 * v + 0.038 * v ** 8);
  const base = shape('Corbeille', (add, far) => {
    add(
      12,
      far ? 28 : 56,
      far ? 8 : rows,
      (u, v) => {
        const a = tau * u,
          r = curve(v * 0.806) - 0.012;
        const shade = far ? 0.44 : 0.225;
        return [
          r * sin(a),
          foot + (height - foot) * v * 0.806,
          r * cos(a),
          0.5 + 0.5 * sin(a * 4),
          v,
          shade * (0.56 + 0.49 * v),
        ];
      },
      false,
      true,
    );
  });
  const supports = [];
  for (let i = 0; i < pairs * 2; i++) {
    const a = (i * PI) / pairs;
    supports.push(
      Array.from({ length: 11 }, (_, step) => {
        const v = step / 10,
          r = curve(v);
        return [r * sin(a), foot + (height - foot) * v, r * cos(a)];
      }),
    );
  }
  return { curve, base, ribs: tubes(supports, 0.0042, 5) };
}

function fibres(rand) {
  const paths = [];
  for (let i = 0; i < 432; i++) {
    const a = rand() * tau,
      r = 0.69 + 0.269 * rand();
    const x = r * sin(a),
      z = r * cos(a),
      angle = a + rand() * 2.15;
    const y = 0.01 + rand() * 0.023,
      len = 0.048 + 0.082 * rand();
    paths.push([
      [x, y, z],
      [x + len * cos(angle), y + 0.009 * rand(), z - len * sin(angle)],
      [x + 2 * len * cos(angle), y + 0.021 * rand(), z - 2 * len * sin(angle)],
    ]);
  }
  return tubes(paths, 0.0026, 3);
}

export function basket(model, m, random, { x, z, r, h, level, tag, yaw, flared = false, floorY = 0 }) {
  const shell = model.child([x, 0, z]),
    foot = flared ? .009 : .066,
    rows = Math.round((h - foot) / 0.0125);
  const { curve, base, ribs } = lining(r, h, foot, rows, flared);
  const black = r * 1.057;
  if (flared) shell.put(cylinder, m.reed, [0, (foot + floorY) / 2, 0], [r * .602, foot - floorY, r * .602]);
  else shell.box(m.charcoal, [0, foot * 0.5, 0], [black, foot, black]);
  shell.put(base, m.paper, [0, 0, 0]);
  shell.put(ribs, m.reed, [0, 0, 0], undefined, undefined, 0xb1947c);
  for (let j = 0; j < rows; j++) {
    const v = (j + 0.5) / rows,
      radius = curve(v);
    const color = new THREE.Color(flared ? 0xb8b7bb : 0xc0b39e)
      .multiplyScalar((.657 + random() * .6) * (.75 + .315 * v));
    shell.put(
      strand,
      m.paper,
      [0, foot + (h - foot) * v, 0],
      [radius, flared ? .00685 : .0061, radius],
      [(random() - 0.5) * 0.007, ((j % 2) * PI) / pairs, (random() - 0.5) * 0.007],
      color,
    );
  }
  for (let i = 0; i < 4; i++) {
    shell.put(
      braid,
      m.paper,
      [0, h - 0.004, 0],
      [r, 0.0067, r],
      [0, (i * PI) / (2 * pairs), 0],
      (flared ? [0xc6bfc0, 0xa5a0a1, 0xc6c3c0, 0xb2b4b4] : [0xd4c4b9, 0xa89789, 0xdaccb4, 0xb4ad9a])[i],
    );
  }
  const top = shell.child([0, h, 0]);
  const floor = curve(1 + (level - (flared ? 0 : .044)) / (h - foot)) - .013;
  const inner = flared ? floor - .022 : floor;
  top.put(cylinder, m.charcoal, [0, level - .022, 0], [inner, .038, inner]);
  top.put(bed, m.paper, [0, level + (flared ? .008 : 0), 0], [floor + .014, flared ? .13 : 1, floor + .014]);
  top.put(fibres(random), m.reed, [0, level, 0], [floor + 0.006, 1, floor + 0.006], undefined, 0xbaa179);
  if (tag == null) return top;
  const clip = top.child([0, 0, 0], [0, yaw, 0]);
  clip.box(m.charcoal, [0, 0.006, r + 0.011], [0.031, 0.062, 0.012]);
  clip.box(m.charcoal, [0, 0.017, r], [0.026, 0.012, 0.038]);
  ticket(clip, m, tag, [0, 0.057, r + 0.031], -0.48, 0, 0.148);
  return top;
}

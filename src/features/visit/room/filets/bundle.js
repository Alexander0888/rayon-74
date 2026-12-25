import * as THREE from 'three';
import { tau, tubes } from '../../model.js';
import { shape, withDetailLevels, covered } from '../champignons/surface.js';
const { sin, cos, PI, abs } = Math;

// A packet points along +Y, with the label facing +Z. The middle is
// compressed by the sleeve. The two loose ends fold in different ways.
const halfBand = 0.039;
function radius(a, t) {
  return 0.0254 * (1 + 0.018 * cos(3 * a + 0.5) + 0.015 * sin(5 * a + 2 * t) - 0.043 * cos(4 * a));
}
const paper = shape('Bandeau Veggiebags', (add, far) => {
  function sleeve(a, t) {
    const r = radius(a, t);
    return [r * sin(a), halfBand * t + 0.00042 * sin(2 * a + 0.7), 0.955 * r * cos(a)];
  }
  add(
    null,
    far ? 18 : 48,
    far ? 2 : 6,
    (u, v) => {
      const a = tau * (u - 0.5),
        t = 2 * v - 1;
      return [...sleeve(a, t), u, v, 0.98 - 0.09 * abs(t) ** 5];
    },
    false,
    true,
  );
  for (const s of [-1, 1]) {
    add(
      null,
      far ? 18 : 48,
      1,
      (u, v) => {
        const [x, y, z] = sleeve(tau * (u - 0.5), s);
        return [x * (1 - 0.08 * v), y - s * v * 0.00037, z * (1 - 0.08 * v), u, s > 0 ? 1 : 0, 0.7 - 0.22 * v];
      },
      s < 0,
    );
  }
});

function net(variant) {
  const phase = variant * 2.08;
  function edge(a, s, v) {
    const gathered = s > 0;
    const fold = sin(4 * a + phase + v * 1.26) + 0.35 * cos(7 * a - v * 3);
    const ripple = sin(9 * a + phase + 4 * v);
    const hem = Math.exp(-Math.pow((v - 0.849) * 15, 2));
    const r =
      radius(a, s) -
      0.0012 +
      sin(PI * v) * (0.0023 + 0.0014 * fold) +
      v * (0.0015 * fold + 0.00046 * ripple - (gathered ? 0.0023 : 0.0008)) +
      0.0009 * hem;
    const y =
      0.037 +
      v * 0.032 +
      v ** 2 *
        ((gathered ? 0.0034 : 0.00135) * fold + 0.00125 * sin(3 * a + phase) + 0.0011 * cos(a * 2 + variant));
    return [r * sin(a) + 0.0025 * v * sin(phase + s), s * y, r * 0.952 * cos(a) + 0.0017 * v * sin(phase)];
  }
  return shape('Filet replié', (add, far) => {
    for (const s of [-1, 1]) {
      const w = far ? 13 : 39;
      add(
        null,
        w,
        far ? 3 : 10,
        (u, v) => {
          const a = tau * u;
          return [...edge(a, s, v), u, v, 0.77 + 0.23 * sin(v * PI * 0.79) + 0.054 * sin(4 * a + 5 * v + phase)];
        },
        s < 0,
        true,
      );
      // Continuous curved cap. On the cut end the high and low ridges
      // follow a winding spiral into the centre of the rolled fabric.
      add(
        null,
        w,
        far ? 5 : 33,
        (u, v) => {
          const a = tau * u,
            [x, y, z] = edge(a, s, 1);
          const t = 1 - v;
          const ridge = cos(3.82 * tau * v + a + phase);
          const pleat = sin(5 * a + phase + v * 0.8);
          const swell = s < 0 ? 0.0018 * ridge : 0.004 * pleat;
          const dy = (0.0027 + swell) * Math.min(1, 8 * v) * Math.min(1, 6 * t);
          const pinch = t + sin(PI * v) * (0.103 * cos(2 * a + phase) + 0.057 * sin(3 * a + 5 * v));
          const shade = s < 0 ? 0.628 + 0.315 * ridge : 0.73 + 0.178 * pleat;
          return [
            x * pinch + 0.002 * sin(PI * v + phase) * v,
            y * t + s * ((s > 0 ? 0.069 : 0.057) * v + dy),
            z * pinch,
            u,
            v,
            shade * (0.69 + 0.31 * t),
          ];
        },
        s < 0,
        true,
      );
    }
  });
}

const nets = [0, 1, 2].map(net);

// Four drawcords emerge from the gathered end. Each has its own loop,
// white toggle and a short knotted tail, visible even with the packet tilted.
function lock(i) {
  const a = (i * tau) / 4 + 0.21;
  return { x: 0.015 * cos(a), y: 0.0794 + 0.0024 * sin(3 * a), z: 0.012 * sin(a), a };
}
const stops = shape('Bloque-cordons', (add, far) => {
  for (let i = 0; i < 4; i++) {
    const { x, y, z, a } = lock(i);
    add(
      null,
      far ? 6 : 12,
      far ? 4 : 8,
      (u, v) => {
        const t = tau * u,
          b = PI * (v - 0.5),
          h = 0.0068 * sin(b),
          r = 0.00645 * cos(b) ** 0.68;
        return [x + r * sin(t), y + h, z + r * cos(t), u, v, 0.85 + 0.13 * cos(t)];
      },
      false,
      true,
    );
    // The release tab on the outward side of each lock.
    add(
      null,
      far ? 5 : 10,
      3,
      (u, v) => {
        const t = tau * u,
          r = v < 1 ? 0.0035 : 0;
        const d = 0.003 + 0.0065 * Math.min(1, v * 1.5);
        return [
          x + d * cos(a) - r * sin(t) * sin(a),
          y + r * cos(t),
          z + d * sin(a) + r * sin(t) * cos(a),
          u,
          v,
          0.91,
        ];
      },
      false,
      true,
    );
  }
});

function strings(far) {
  const paths = [];
  for (let i = 0; i < 4; i++) {
    const { x, y, z, a } = lock(i);
    const points = [
      [x * 0.37, 0.06, z * 0.48],
      [x * 0.64, 0.073, z * 0.68],
      [x - 0.002, y - 0.002, z],
      [x, y + 0.005, z + 0.002],
      [x + 0.002, y + 0.01, z - 0.001],
      [x - 0.003, y + 0.0095, z - 0.002],
      [x - 0.004, y + 0.008, z + 0.002],
      [x + 0.003, y + 0.007, z + 0.002],
      [x + 0.004, y - 0.002, z],
      [x * 1.14, 0.071, z * 1.13],
      [x * 1.22, 0.059, z * 1.17],
    ];
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    paths.push(path.getPoints(far ? 8 : 26).map((v) => v.toArray()));
    const end = [
      [x - 0.002, y + 0.007, z],
      [x - 0.003, y + 0.011, z + 0.003],
      [x + 0.004 * cos(a), y + 0.0095, z + 0.004 * sin(a)],
    ];
    paths.push(end);
  }
  return tubes(paths, 0.00146, far ? 3 : 5);
}
const cords = withDetailLevels(strings(false), strings(true));
cords.name = covered(cords).name = 'Cordons et nœuds';

export function addBundle(root, m, variant, lower = false) {
  const detail = (geometry) => (lower ? covered(geometry) : geometry);
  root.put(paper, m.sleeve, [0, 0, 0]);
  root.put(detail(nets[variant]), m.net, [0, 0, 0]);
  root.put(detail(cords), m.cord, [0, 0, 0]);
  root.put(detail(stops), m.lock, [0, 0, 0]);
}

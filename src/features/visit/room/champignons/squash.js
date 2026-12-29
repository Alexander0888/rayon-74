import * as THREE from 'three';
import { tau } from '../../model.js';
import { shape } from './surface.js';

const { sin, cos, PI, abs } = Math;

// The cork stalk follows its own bent axis, with longitudinal ridges
// that widen into a star at the junction with the fruit.
function stalk(add, far, y, height, width, bend) {
  add(
    13,
    far ? 8 : 24,
    far ? 2 : 8,
    (u, v) => {
      const a = u * tau;
      const groove = 0.19 * cos(6 * a + v) + 0.085 * sin(3 * a);
      const r = width * (1 + groove + 0.83 * (1 - v) ** 4) * (1 - 0.15 * v);
      return [
        sin(a) * r + bend * v * v,
        y + height * v + 0.016 * v * sin(a + 0.4),
        cos(a) * r - 0.051 * v,
        u,
        v,
        (0.337 + groove * 0.84) * (0.64 + 0.41 * v),
      ];
    },
    false,
    true,
  );
  add(
    7,
    far ? 8 : 24,
    1,
    (u, v) => {
      const a = tau * u,
        r = width * (1 - v) * 0.86 * (1 + 0.19 * cos(6 * a + 1) + 0.085 * sin(3 * a));
      return [r * sin(a) + bend, y + height + 0.016 * (1 - v) * sin(a + 0.4), r * cos(a) - 0.051, u, v, 0.584];
    },
    false,
    true,
  );
}

function gourd(musquee) {
  const lobes = musquee ? 11 : 10;
  return shape(musquee ? 'Courge musquée' : 'Potimarron', (add, far) => {
    add(
      musquee ? 9 : 10,
      far ? 22 : lobes * 8,
      far ? 13 : 38,
      (u, v) => {
        const a = tau * u,
          t = (v - 0.5) * PI,
          crown = cos(t);
        const phase = a * lobes + 0.61 * sin(a * 3) + 0.393 * cos(t * 2.1 + 0.3) + 0.157 * sin(4 * a + v);
        const ridge = 0.5 + 0.5 * cos(phase);
        const groove = ridge ** (musquee ? 2.13 : 5);
        const uneven = 0.021 * sin(a * 3 + 0.37) + 0.013 * cos(a * 5 + v) + 0.015 * sin(a * 2);
        const r = (musquee ? 1 : 1 - 0.163 * sin(t)) * crown * (1 + uneven - groove * (musquee ? 0.15 : 0.048));
        const y = sin(t) * (musquee ? 0.727 : 0.86) * (1 - groove * (musquee ? 0.098 : 0.018));
        const basin = (musquee ? 0.29 : 0.074) * sin(t) * (1 - crown) ** 2.2;
        const flecks = 0.021 * sin(a * 32 + cos(t * 4)) + 0.019 * cos(a * 18 + t) + 0.031 * sin(13 * a + sin(t));
        const shade = 0.96 + flecks - (musquee ? 0.419 : 0.114) * groove + 0.064 * sin(a * 4 + v);
        return [
          r * sin(a),
          y - basin + uneven * crown,
          r * cos(a),
          0.5 + 0.464 * sin(a) * crown,
          0.5 + 0.459 * cos(a) * crown,
          shade * (0.494 + 0.557 * Math.min(1, 2.4 * v)),
        ];
      },
      false,
      true,
    );
    stalk(add, far, musquee ? 0.435 : 0.756, musquee ? 0.342 : 0.142, musquee ? 0.098 : 0.053, musquee ? 0.116 : 0.03);
    add(
      7,
      far ? 8 : 16,
      3,
      (u, v) => {
        const a = tau * u,
          r = 0.108 * v;
        return [r * sin(a), (musquee ? -0.456 : -0.802) - 0.021 * v, r * cos(a), u, v, 0.36 + 0.14 * cos(a * 7)];
      },
      false,
      true,
    );
  });
}

const musquee = gourd(true);
export const potimarron = gourd(false);
const butternut = shape('Butternut', (add, far) => {
  // A round seed cavity tapering into the narrower, slightly curved neck.
  const profile = [
    [0, -2.12],
    [0.355, -2.142],
    [0.613, -2.035],
    [0.822, -1.855],
    [0.963, -1.655],
    [1, -1.426],
    [0.967, -1.19],
    [0.89, -0.974],
    [0.774, -0.736],
    [0.696, -0.513],
    [0.647, -0.16],
    [0.644, 0.25],
    [0.669, 0.677],
    [0.697, 1.151],
    [0.706, 1.539],
    [0.657, 1.774],
    [0.552, 1.945],
    [0.386, 2.071],
    [0.184, 2.113],
    [0, 2.096],
  ];
  const rows = far ? profile.filter((_, i) => i % 2 === 0 || i === profile.length - 1) : profile;
  add(
    11,
    far ? 14 : 40,
    rows.length - 1,
    (u, v) => {
      const [rad, y] = rows[Math.round(v * (rows.length - 1))],
        a = tau * u;
      const flute = sin(8 * a + 0.264 * y) + 0.334 * cos(3 * a + 0.58);
      const r = rad * (1 + 0.016 * flute + 0.022 * sin(a * 2));
      const curve = Math.max(0, 1 - Math.abs(y / 2.15) ** 2);
      return [
        r * sin(a) + 0.167 * curve,
        y,
        r * cos(a) + 0.059 * curve,
        0.5 + 0.49 * sin(a * 2),
        v,
        0.98 + 0.045 * flute + 0.035 * cos(19 * a + 0.536 * y),
      ];
    },
    false,
    true,
  );
  stalk(add, far, 2.039, 0.184, 0.119, 0.049);
  add(7, 12, 2, (u, v) => [sin(tau * u) * v * 0.169, -2.147, cos(tau * u) * v * 0.169, u, v, 0.412]);
});

export function largePumpkin(top, m) {
  top.put(musquee, m.produce, [-0.01, 0.044, -0.009], [0.139, 0.145, 0.133], [0.102, -0.46, 0.079]);
}

export function littlePumpkins(top, m, random) {
  const colors = [0xffeec1, 0xfbbb7c, 0xf38f74, 0xffedac, 0xfda6a2, 0xffd48b];
  for (const [n, radius, y, shift] of [
    [5, 0.1, -0.033, 0],
    [8, 0.167, 0.046, 0.157],
    [1, 0, 0.039, 0],
    [3, 0.082, 0.144, 0.87],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n + shift + (random() - 0.5) * 0.076;
      const s = 0.062 + random() * 0.0129,
        r = radius + (random() - 0.5) * 0.012;
      const color = new THREE.Color(colors[Math.floor(random() * colors.length)]).multiplyScalar(y < 0 ? 0.78 : 1.024);
      const tilt = i % 3 === 1 ? random() * 2.98 : (random() - 0.5) * 2.21;
      top.put(
        potimarron,
        m.produce,
        [r * sin(a), y + random() * 0.018, r * cos(a)],
        [s, s * (0.974 + random() * 0.299), s * (0.934 + 0.097 * random())],
        [tilt, a, 0.57 - random(), 'YXZ'],
        color,
      );
    }
  }
}

export function winterSquash(top, m, random) {
  const fruits = [
    [-0.142, -0.04, -0.016, 0.05, 0.137],
    [-0.048, -0.049, 0.021, 3.14, -0.08],
    [0.045, -0.041, -0.023, 0.16, -0.153],
    [0.14, -0.044, 0.018, 3.225, 0.012],
    [-0.107, 0.042, 0.017, 0.469, 0.132],
    [0.012, 0.046, -0.027, 3.599, -0.29],
    [0.124, 0.047, 0.024, 0.405, 0.237],
    [0.015, 0.118, 0.038, -0.927, 0.096],
    [-0.015, 0.026, 0.16, 1.653, 0.135],
    [0.013, 0.017, -0.155, -1.553, -0.134],
  ];
  for (const [x, y, z, yaw, tilt] of fruits) {
    const r = 0.054 + random() * 0.008,
      length = 0.053 + random() * 0.008;
    const color = new THREE.Color(0xfff3d9).multiplyScalar((y < 0 ? 0.811 : 1.01) + 0.136 * random());
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2 + tilt, yaw, 0, 'YXZ'));
    rotation.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * tau));
    top.put(butternut, m.produce, [x, y, z], [r, length, r * 0.97], rotation, color);
  }
}

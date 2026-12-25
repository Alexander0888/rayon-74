import * as THREE from 'three';
import { tau } from '../../model.js';
import { shape } from '../champignons/surface.js';

const { abs, cos, exp, PI, sin } = Math;
const tiles = {
  grappe: 0, sanMarzano: 0, marinda: 1, coeur: 2, camone: 3,
  rougePoivron: 4, jaune: 5, vert: 6, aubergine: 7, courgette: 8, violetta: 9,
  cerise: 0, orange: 12, verte: 13, padron: 6,
};

// All fruit point up the local Y axis. The base and crown, including the
// calyx, are one instance so a small crate doesn't need a draw per sepal.
function body(type, a, v) {
  const b = (v - 0.5) * PI, t = sin(b), r = cos(b);
  const asymmetry = 0.018 * sin(3 * a + t) + 0.01 * sin(2 * a + t * 3);
  let w = r * (1 + asymmetry), y = t, bend = 0, light = 1;
  if (type === 'courgette' || type === 'padron') {
    const short = type === 'padron';
    const grooves = 0.024 * cos(8 * a + t) + 0.017 * cos(5 * a - t);
    w = r ** 0.49 * (0.94 + grooves + asymmetry - (short ? -0.32 : 0.123) * t);
    bend = (short ? 0.59 : 0.21) * t * t;
    light += grooves * 2;
  } else if (type === 'aubergine') {
    w = r ** 0.79 * (0.958 - 0.264 * t + asymmetry + 0.044 * cos(4 * a + t) * t * t);
    bend = 0.237 * t * t;
  } else if (type === 'violetta') {
    w *= 1 - 0.07 * t + 0.054 * sin(a * 6 + t);
    y = t * (1 - 0.128 * exp(-14 * r * r));
  } else if (['rougePoivron', 'jaune', 'vert'].includes(type)) {
    // The lobes continue around the bottom and dip in between the feet.
    const lobe = cos(4 * a + 0.38 * t + 0.24 * sin(a + t));
    const groove = ((1 - lobe) / 2) ** 2;
    w = r ** 0.585 * (1.012 + 0.133 * t - 0.186 * groove + 1.9 * asymmetry);
    y = t * (1 - (t > 0 ? 0.349 : 0.204) * exp(-r * r * 8)
      + 0.29 * r * (lobe * 0.53 + 0.23 * sin(a)) * abs(t) ** 4);
    bend = 0.102 * t;
    light -= 0.156 * groove;
  } else if (type === 'marinda' || type === 'coeur') {
    const heart = type === 'coeur';
    const ribs = 0.5 + 0.5 * cos(a * (heart ? 8 : 11) + 0.6 * sin(3 * a) + 0.43 * t);
    const cleft = ribs ** 2 * (1 + (heart ? -0.64 : 0.49) * t);
    w *= (1.054 + (heart ? -0.307 : 0.028) * t - 0.179 * cleft + 2.1 * asymmetry);
    y = t * (1 - (t > 0 ? 0.16 : 0.109) * exp(-r * r * 9) + 0.22 * r * (0.5 - ribs) * t ** 4);
    light -= 0.183 * cleft;
  } else if (type === 'sanMarzano') {
    w = r ** 0.68 * (0.946 + 0.062 * cos(a * 3 + t) + 0.037 * sin(2 * a));
    y = t * (1 - 0.066 * exp(-14 * r * r));
    bend = 0.13 * sin(3 * t);
  } else {
    w *= 1 + (0.024 + 0.034 * t * t) * sin(5 * a + 0.4 * t);
    y = t * (1 - (t > 0 ? 0.13 : 0.038) * exp(-17 * r * r));
  }
  return [w * sin(a) + bend, y, w * cos(a), light];
}

function stalk(add, far, x, y, length, width, curve) {
  const rows = far ? 3 : 7;
  add(11, far ? 5 : 10, rows, (u, v) => {
    const t = Math.min(1, v * rows / (rows - 1));
    const r = v === 1 ? 0 : width * (0.65 + 0.56 * (1 - t) ** 3 + 0.06 * cos(6 * u * tau));
    return [x + curve * t * t + r * sin(tau * u), y + length * t, r * cos(tau * u), u, v,
      v === 1 ? 1.52 : 0.65 + 0.33 * t];
  }, false, true);
}

function calyx(add, type, far) {
  const plum = type === 'aubergine' || type === 'violetta';
  const bell = ['rougePoivron', 'jaune', 'vert'].includes(type);
  const long = type === 'courgette' || type === 'padron';
  const x = { courgette: 0.21, padron: 0.59, aubergine: 0.237 }[type] ?? (bell ? 0.102 : 0);
  const y = bell ? 0.626 : long || type === 'aubergine' ? 0.93 : 0.843;
  const wide = bell || plum || long;
  const n = bell ? 6 : 5;
  if (wide) {
    add(10, far ? 12 : 36, far ? 3 : 7, (u, v) => {
      const a = u * tau;
      const tip = (0.5 + 0.5 * cos(n * a + 0.4 * sin(a))) ** 2;
      const reach = (plum ? 0.304 + 0.307 * tip : bell ? 0.24 + 0.176 * tip : 0.37 + 0.106 * tip);
      const r = (1 - v) * reach;
      const h = plum ? 1.032 - (type === 'violetta' ? 0.536 : 0.814) * r ** 2 : bell ? 0.801 + 0.608 * r ** 2 : 1.024 - 0.16 * r;
      return [x * (1 - 0.49 * r) + sin(a) * r, h, cos(a) * r, u, v, 0.79 + 0.21 * tip];
    }, false, true);
  } else {
    for (let i = 0; i < n; i++) {
      const heading = i * tau / n;
      add(10, far ? 1 : 3, far ? 2 : 6, (u, v) => {
        const side = 2 * u - 1;
        const len = type === 'grappe' ? 0.62 : type === 'sanMarzano' ? 0.46 : 0.38;
        const r = len * v * (0.867 + 0.142 * sin(i * 4.1));
        const w = 0.102 * side * (1 - v) ** 0.74 + 0.1 * sin(4 * v) * v;
        const h = 0.891 + 0.124 * sin(v * 2.82) + (0.061 + 0.076 * cos(i)) * v * v
          - (type === 'marinda' ? 0.061 : 0) + 0.025 * abs(side) * (1 - v);
        return [sin(heading) * r + cos(heading) * w, h, cos(heading) * r - sin(heading) * w, u, v, 0.733 + 0.24 * v];
      }, true);
    }
  }
  const length = bell ? 0.59 : long || plum ? 0.169 : type === 'grappe' ? 0.491 : 0.242;
  stalk(add, far, x, y, length, wide ? 0.167 : 0.064, bell ? 0.294 : 0.082);
}

const models = new Map();
export function fruitShape(type, stem = true) {
  const key = type + (stem ? '-tige' : '');
  if (!models.has(key)) models.set(key, shape(key, (add, far) => {
    const pleated = type === 'marinda' || type === 'coeur';
    const tiny = ['cerise', 'orange', 'verte', 'padron'].includes(type);
    const cols = far ? (tiny ? 6 : pleated ? 23 : 11) : tiny ? 13 : pleated ? 52 : 32;
    const rows = far ? (tiny ? 4 : 7) : tiny ? 9 : 19;
    add(tiles[type], cols, rows, (u, v) => {
      const [x, y, z, light] = body(type, tau * u, v);
      return [x, y, z, u, 1 - v, light * (1 - 0.16 * abs(2 * v - 1) ** 12)];
    }, false, true);
    if (stem && !(tiny && far)) calyx(add, type, far);
  }));
  return models.get(key);
}

export function orientation(tilt, yaw, twist) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ'));
  return q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), twist));
}

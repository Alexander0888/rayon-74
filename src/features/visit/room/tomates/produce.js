import * as THREE from 'three';
import { tau } from '../../model.js';
import { shape } from '../champignons/surface.js';

const { abs, cos, exp, PI, sin } = Math;
const tiles = {
  grappe: 0, sanMarzano: 0, marinda: 1, coeur: 2, camone: 3,
  rougePoivron: 4, jaune: 5, vert: 6, aubergine: 7, courgette: 8, violetta: 9,
  cerise: 0, orange: 12, verte: 13, padron: 6,
};
const bell = (type) => ['rougePoivron', 'jaune', 'vert'].includes(type);
const small = (type) => ['cerise', 'orange', 'verte', 'padron'].includes(type);

// v runs from the blossom scar to the stalk. The calyx and the curved
// organic sticker below sample this same skin, including its asymmetry.
export function body(type, a, v, lobes = 4) {
  const b = (v - 0.5) * PI, t = sin(b), r = cos(b);
  const asymmetry = 0.021 * sin(3 * a + t) + 0.016 * sin(2 * a + t * 3);
  let w = r * (1 + asymmetry), y = t, bend = 0, light = 1;
  if (type === 'courgette' || type === 'padron') {
    const short = type === 'padron';
    const grooves = 0.022 * cos(8 * a + t) + 0.019 * cos(5 * a - t);
    w = r ** (short ? 0.68 : 0.43) * (0.965 + grooves + asymmetry + (short ? 0.41 : -0.108) * t);
    if (short) w *= 1 + 0.099 * sin(4 * a + 2 * t) + 0.053 * sin(8 * t - 2 * a);
    bend = (short ? 0.75 : 0.306) * t * t;
    light += grooves * 1.3;
  } else if (type === 'aubergine') {
    w = r ** 0.73 * (0.972 - 0.216 * t + asymmetry + 0.047 * cos(4 * a + t) * t * t);
    bend = 0.306 * t * t;
  } else if (type === 'violetta') {
    w *= 1 - 0.077 * t + 0.035 * sin(a * 6 + t) + 0.042 * sin(a * 2 - t);
    y = t * (1 - 0.105 * exp(-12 * r * r));
  } else if (bell(type)) {
    // Three or four uneven feet twist slightly away from the shoulders.
    const phase = type === 'jaune' ? 1.97 : type === 'vert' ? -1.4 : 0;
    const lobe = cos(lobes * a + 0.61 * t + 0.47 * sin(a + t + phase) + phase);
    const groove = ((1 - lobe) / 2) ** 2.6;
    w = r ** 0.565 * (1.016 + 0.122 * t - (0.163 + 0.1 * t * t) * groove + 1.48 * asymmetry);
    y = t * (1 - (t > 0 ? 0.439 : 0.31) * exp(-r * r * 6.9)
      + r * (0.38 * lobe + 0.153 * sin(a + phase)) * abs(t) ** 4);
    bend = 0.094 * t;
    light -= 0.196 * groove;
  } else if (type === 'marinda' || type === 'coeur') {
    const heart = type === 'coeur';
    const ribs = 0.5 + 0.5 * cos(a * (heart ? 7 : 10) + 0.73 * sin(3 * a) + 0.48 * t + 0.61 * sin(a));
    const cleft = ribs ** 2.4 * (1 + (heart ? -0.61 : 0.41) * t);
    w *= 1.048 + (heart ? -0.287 : 0.028) * t - (heart ? 0.164 : 0.135) * cleft + 1.46 * asymmetry;
    y = t * (1 - (t > 0 ? 0.178 : 0.068) * exp(-r * r * 9) + 0.32 * r * (0.5 - ribs) * t ** 4);
    bend = heart ? 0.091 * t * t : 0;
    light -= 0.175 * cleft;
  } else if (type === 'sanMarzano') {
    w = r ** 0.748 * (0.958 + 0.061 * cos(a * 3 + t) + 0.06 * sin(2 * a) - 0.064 * t);
    y = t * (1 + (t < 0 ? 0.094 : -0.083) * exp(-23 * r * r));
    bend = 0.116 * sin(PI * t) + 0.086 * t;
  } else {
    w *= 1 + (0.019 + 0.038 * t * t) * sin(5 * a + 0.4 * t);
    y = t * (1 - (t > 0 ? 0.145 : 0.044) * exp(-17 * r * r) + 0.073 * r * sin(4 * a) * t ** 4);
  }
  return [w * sin(a) + bend, y, w * cos(a), light];
}

// Length, base radius and lateral bend in local fruit coordinates.
const stems = {
  courgette: [0.135, 0.402, 0.073], padron: [0.252, 0.122, -0.49],
  aubergine: [0.137, 0.179, 0.12], violetta: [0.089, 0.126, 0.014],
  rougePoivron: [0.794, 0.166, 0.674], jaune: [0.689, 0.171, -0.553], vert: [0.845, 0.162, 0.571],
  grappe: [0.421, 0.075, 0.102], sanMarzano: [0.228, 0.091, 0.126],
};

function stalkPoint(type, t) {
  const [x, y] = body(type, 0, 1);
  const [length, , bend] = stems[type] ?? [0.232, 0.069, 0.091];
  const arc = bell(type) ? 0.22 : 0;
  return [x + bend * t * t, y + length * (t + arc * sin(t * PI)) - 0.008, 0.058 * sin(t * PI)];
}

export function vineTip(type) {
  return stalkPoint(type, 1);
}

function stalk(add, type, far, fraction) {
  const rows = far ? 4 : small(type) ? 5 : 9;
  const ribs = type === 'courgette' ? 5 : 7;
  const width = stems[type]?.[1] ?? 0.069;
  add(11, far ? 5 : width > 0.1 ? 14 : 7, rows, (u, v) => {
    const t = Math.min(1, v * rows / (rows - 1)) * fraction;
    const [x, y, z] = stalkPoint(type, t);
    const a = tau * u, rib = cos(ribs * a + 0.43 * t);
    const radius = width * (0.749 + 0.669 * (1 - t) ** 3 + 0.069 * rib);
    const r = v === 1 ? 0 : radius;
    const turn = bell(type) ? Math.sign(stems[type][2]) * 1.33 * t : 0;
    return [x + r * sin(a) * cos(turn), y - r * sin(a) * sin(turn), z + r * cos(a), 0.47 * u, v,
      0.612 + 0.389 * v + 0.097 * rib];
  }, false, true);
}

function crown(add, type, far, lobes, fraction) {
  const plum = type === 'aubergine' || type === 'violetta';
  const pepper = bell(type);
  const wide = pepper || plum || type === 'courgette' || type === 'padron';
  if (wide) {
    // Sample from the shoulder back to the top. The papery rim sits
    // close to the skin while the centre thickens into a cut stalk.
    add(10, far ? 12 : 36, far ? 3 : 6, (u, v) => {
      const a = u * tau;
      const tip = (0.5 + 0.5 * cos((pepper ? 7 : 5) * a + 0.48 * sin(2 * a))) ** 1.7;
      const reach = plum ? 0.122 + (type === 'violetta' ? 0.093 : 0.157) * tip
        : pepper ? 0.04 + 0.009 * tip : 0.052 + 0.026 * tip;
      const [x, y, z] = body(type, a, 1 - (1 - v) * reach, lobes);
      const h = (pepper ? 0.084 : 0.018) * v + 0.009 + 0.012 * tip;
      const band = type === 'violetta' ? 0.5 : 0;
      return [x * 1.014, y + h, z * 1.014, u, band + 0.49 * v, 0.713 + 0.26 * tip + 0.21 * v];
    }, false, true);
  } else {
    const [cx, cy] = body(type, 0, 1);
    for (let i = 0; i < 5; i++) {
      const heading = i * tau / 5 + 0.166 * sin(3.9 * i);
      add(10, far ? 1 : small(type) ? 2 : 3, far ? 2 : small(type) ? 4 : 7, (u, v) => {
        const side = 2 * u - 1;
        const len = type === 'grappe' || type === 'sanMarzano' ? 0.61 : 0.414;
        const r = len * v * (0.866 + 0.175 * sin(i * 4.1));
        const w = 0.104 * side * (1 - v) ** 0.78 + 0.122 * sin(4.3 * v + i) * v;
        const h = cy + 0.026 + 0.152 * sin(v * 3.05) + (0.09 + 0.14 * cos(i)) * v ** 3
          + 0.033 * abs(side) * (1 - v);
        return [cx + sin(heading) * r + cos(heading) * w, h, cos(heading) * r - sin(heading) * w,
          u, v * 0.49, 0.477 + 0.326 * v];
      }, true);
    }
  }
  stalk(add, type, far, fraction);
}

const models = new Map();
export function fruitShape(type, stem = true) {
  const lobes = stem === 2 ? 3 : 4;
  const fraction = stem === 'trimmed' ? 0.364 : stem === 2 ? 0.79 : stem === 3 ? 0.51 : 1;
  const key = type + (stem ? '-tige' : '') + (fraction < 1 ? '-' + fraction : '');
  if (!models.has(key)) models.set(key, shape(key, (add, far) => {
    const pleated = type === 'marinda' || type === 'coeur';
    const tiny = small(type);
    const cols = far ? (tiny ? 8 : pleated ? 22 : bell(type) ? 14 : 12) : tiny ? 13 : pleated ? 48 : bell(type) ? 38 : 28;
    const rows = far ? (tiny ? 5 : 8) : tiny ? 9 : bell(type) ? 22 : 18;
    add(tiles[type], cols, rows, (u, v) => {
      const [x, y, z, light] = body(type, tau * u, v, lobes);
      return [x, y, z, u, 1 - v, light * (1 - 0.173 * abs(2 * v - 1) ** 12)];
    }, false, true);
    if (stem) crown(add, type, far, lobes, fraction);
  }));
  return models.get(key);
}

export function orientation(tilt, yaw, twist) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ'));
  return q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), twist));
}

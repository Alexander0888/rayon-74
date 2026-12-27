import * as THREE from 'three';
import { tau } from '../../model.js';
import { shape } from '../champignons/surface.js';

const { sin, cos, pow, PI } = Math;
const names = [
  'Raclette', 'Chair ferme', 'Farineuse', 'Patate douce',
  'Oignon rouge', 'Oignon jaune', 'Oignon blanc', 'Échalote',
  'Ail sec', 'Ail frais',
];

// The polar axis is the long axis of a tuber, or the root-to-neck axis of
// a bulb. Retain the curve, the root plate and the stalk in silhouette.
function tuber(add, far, tile, inTray = false) {
  const sweet = tile === 3;
  // In a tight punnet sample every second vertex of the detailed skin.
  // A different sampling phase can put a distant bump outside the carton.
  const columns = inTray ? 11 : 9, rows = inTray ? 8 : 7;
  add(tile, far ? columns : 22, far ? rows : 16, (u, v) => {
    const a = tau * u, b = (v - 0.5) * PI, t = sin(b), r = cos(b);
    const bumps = 0.041 * sin(3 * a + 2.4 * b) + 0.025 * sin(5 * a - 5 * b + tile)
      + 0.013 * cos(7 * a + 8 * b) + 0.025 * sin(6 * b + tile);
    const width = sweet ? 1 - 0.48 * t * t + 0.11 * t : 1 + 0.105 * t * t - 0.073 * t;
    const radius = r * width * (1 + bumps);
    const curve = (sweet ? 0.4 : 0.16) * t * t;
    return [radius * sin(a) + curve, t + 0.026 * cos(2 * a + b) * r, radius * cos(a) + 0.069 * t,
      u, 1 - v, 0.93 + bumps - (sweet ? 0.5 : 0.18) * t ** 16];
  }, false, true);
}

const onion = [
  [0, -0.87], [0.18, -0.925], [0.37, -0.886], [0.59, -0.794], [0.78, -0.642],
  [0.936, -0.411], [1, -0.144], [0.987, 0.141], [0.909, 0.412], [0.766, 0.635],
  [0.567, 0.816], [0.346, 0.91], [0.183, 0.955], [0.113, 1.028], [0.092, 1.137], [0, 1.128],
];
const garlic = [
  [0, -0.762], [0.247, -0.812], [0.398, -0.84], [0.617, -0.776], [0.796, -0.656],
  [0.929, -0.476], [1, -0.192], [0.988, 0.092], [0.901, 0.324], [0.762, 0.524],
  [0.58, 0.68], [0.408, 0.781], [0.297, 0.865], [0.226, 0.974], [0.178, 1.117], [0.135, 1.27], [0, 1.27],
];

function bulb(add, far, tile) {
  const cloves = tile >= 8, fresh = tile === 9;
  const profile = cloves ? garlic : onion;
  const last = profile.length - 1;
  const rows = far ? [0, 2, 5, 6, 8, 10, 12, last - 1, last] : profile.map((_, i) => i);
  add(tile, cloves ? (far ? 14 : 42) : (far ? 10 : 24), rows.length - 1, (u, v) => {
    const i = rows[Math.round(v * (rows.length - 1))], [r, h] = profile[i];
    const a = u * tau;
    const seam = cos(7 * a + 0.46 * sin(3 * a + 0.62) + 0.68 * h);
    const ridge = pow(0.5 - 0.5 * seam, 3);
    const ribs = cloves ? 0.035 - 0.162 * ridge : 0.011 * sin(7 * a + h) + 0.009 * cos(4 * a - h);
    const fold = 0.022 * sin(3 * a + h) + 0.011 * sin(5 * a + 2.6 * h);
    const neck = Math.max(0, h - 0.84);
    const width = r * (1 + ribs + fold + neck * 0.22 * sin(6 * a)) * (tile === 7 ? 1 - 0.19 * h : 1);
    const cut = (fresh ? 0.022 : 0.193) * neck * sin(3 * a + 0.21);
    const y = h + r * (fold + (cloves ? 0.057 * seam : 0.006) * h) + cut;
    const shade = 1.025 - (cloves ? ridge * 0.315 : 0) - 0.4 * neck + fold;
    return [width * sin(a) + neck * (fresh ? 0.092 : 0.381), y, width * cos(a) - 0.047 * h,
      u, 1 - i / last, shade];
  }, false, true);

  // Split, curling tips of the dry tunic. Their inner ends are embedded in
  // the neck, and their outer edges take part in the packing calculation.
  if (!cloves && !far) for (let i = 0; i < 3; i++) {
    add(i === 1 ? 10 : tile, 4, 4, (u, v) => {
      const a = 1.71 * i + 1.05 * (u - 0.5) * (1 - 0.75 * v) + 0.6 * v;
      const r = 0.105 + 0.17 * v * v + 0.025 * sin(6 * u + v);
      return [r * sin(a) + 0.06, 0.958 + (0.23 + 0.074 * i) * v - 0.13 * v ** 4 + 0.049 * u,
        r * cos(a) - 0.046, u, 0.184 - v * 0.181, 0.9 + 0.41 * v];
    });
  }

  // Shallow ochre heel and a ragged tuft of dry roots.
  const heel = cloves ? 0.817 : 0.939, span = cloves ? 0.267 : 0.164;
  if (!far) {
    add(10, 15, 3, (u, v) => {
      const a = tau * u, r = span * v * (1 + 0.082 * cos(a * 6));
      return [r * sin(a), -heel - 0.032 + 0.061 * v ** 4, r * cos(a) + 0.04,
        0.5 + v * 0.47 * sin(a), 0.5 + v * 0.47 * cos(a), 0.824];
    }, false, true);
    for (let i = 0; i < (cloves ? 19 : 11); i++) {
      const a = i * 2.4, r = span * (0.21 + 0.61 * ((i * 0.749) % 1));
      add(10, 1, 2, (u, v) => {
        const s = r + v * (0.043 + 0.042 * sin(i));
        const bend = (u - 0.5) * 0.035 * (1 - 0.79 * v) + 0.036 * v * sin(i + 4 * v);
        return [s * sin(a) + bend * cos(a), -heel - (0.086 + 0.039 * cos(a)) * v,
          s * cos(a) + 0.04 - bend * sin(a), 0.1 + 0.8 * u, 0.12 + 0.49 * v, 0.9 + 0.22 * v];
      });
    }
  }
  if (fresh) {
    // Short green neck with a light cut surface and an outer sheath.
    add(11, far ? 7 : 14, 5, (u, v) => {
      const a = u * tau, s = Math.min(1, 1.25 * v);
      const r = v === 1 ? 0 : 0.168 - s * 0.041 + 0.013 * sin(4 * a + s);
      return [r * sin(a) + 0.019 + 0.183 * s * s, 1.096 + 1.634 * s + 0.038 * sin(a) * r,
        r * cos(a) - 0.054 - 0.112 * s, u, 1 - v, 1];
    }, false, true);
  }
}

const geometry = new Map();
export const babyPotato = shape(names[0], (add, far) => tuber(add, far, 0, true), 3);
export function specimen(tile) {
  if (!geometry.has(tile)) {
    geometry.set(tile, shape(names[tile], (add, far) =>
      (tile < 4 ? tuber : bulb)(add, far, tile), 3));
  }
  return geometry.get(tile);
}

// One tint per piece, in addition to the variations within the atlas.
const colours = [
  [0xffb847, 0xffdb84], [0xffbb56, 0xffdfa0], [0xe6b074, 0xffdfae], [0xe6794d, 0xffb279],
  [0x4a1440, 0xea5269], [0xe88c26, 0xffed9b], [0xffefcd, 0xfffef5], [0xa64122, 0xffad65],
];
export function tint(tile, random) {
  if (tile >= 8) return new THREE.Color(0xffedd9).lerp(new THREE.Color(0xffffff), random());
  const [dark, light] = colours[tile];
  return new THREE.Color(dark).lerp(new THREE.Color(light), random() ** (tile === 4 ? 2.05 : 1.32))
    .multiplyScalar(0.83 + 0.24 * random());
}

import * as THREE from 'three';
import { tau } from '../../model.js';
import { shape } from '../champignons/surface.js';

// Radius and elevation in units of the fruit's radius. The two ends of
// the profile deliberately turn back in, around the stem and the calyx.
const apple = [
  [0, -0.675], [0.095, -0.752], [0.227, -0.854], [0.41, -0.886],
  [0.61, -0.806], [0.775, -0.63], [0.914, -0.349], [1, 0.017],
  [0.973, 0.315], [0.848, 0.602], [0.655, 0.808], [0.46, 0.868],
  [0.295, 0.836], [0.158, 0.726], [0.067, 0.618], [0, 0.596],
];
const pear = [
  [0, -0.823], [0.123, -0.884], [0.332, -0.931], [0.564, -0.852],
  [0.805, -0.655], [0.96, -0.388], [1, -0.078], [0.957, 0.18],
  [0.842, 0.426], [0.715, 0.603], [0.63, 0.735], [0.54, 0.858],
  [0.423, 0.946], [0.278, 0.993], [0.119, 0.996], [0, 0.954],
];

// [texture, height of the shoulder/neck, fullness at the neck, lateral bend]
const varieties = {
  pommeJauneBio: [0], galaBio: [1], tentation: [2], granny: [3],
  pinkLady: [4], braeburn: [5], jazz: [6], galaLocal: [7],
  galaVictor: [8], galaPack: [9], boskoop: [10], goldenLocal: [11],
  conference: [12, 2.12, 0.568, 0.162], poireBrune: [13, 1.884, 0.548, 0.143],
  decana: [14, 1.22, 1.14, 0.045], williams: [15, 1.557, 0.962, 0.147],
  fred: [16, 1.49, 0.97, 0.064], nashi: [17], louise: [18, 1.61, 0.91, 0.068],
  abate: [19, 2.466, 0.559, 0.221], poiresPanier: [20, 1.55, 0.91, 0.074],
  poiresVertes: [21, 1.57, 0.92, 0.102],
};
const curves = new Map();
export const midDetail = new WeakMap();
const { sin, cos, abs, max, min } = Math;

function fruitProfile(type) {
  const [tile, height, fullness, bend = 0] = varieties[type];
  const controls = (height ? pear : apple).map(([r, h]) => {
    const neck = height && h > 0 ? THREE.MathUtils.smoothstep(h, 0.045, 0.748) : 0;
    const waist = height ? max(0, height - 1.52) * Math.exp(-(((h - 0.56) / 0.231) ** 2)) : 0;
    const width = neck ? r * (1 + (fullness - 1) * neck) - 0.078 * waist : r;
    const y = neck ? h + (height - 1) * THREE.MathUtils.smoothstep(h, 0.105, 0.98) : h;
    return new THREE.Vector2(width, y);
  });
  const profile = new THREE.SplineCurve(controls);
  function sample(u, v) {
    const angle = tau * u, { x: r, y } = profile.getPoint(v);
    const pole = abs(v * 2 - 1);
    const fold = cos(5 * angle + 0.25 * sin(y * 4) + tile);
    const lobes = (0.009 + (height ? 0.021 : 0.051) * pole ** 2) * fold;
    const radius = r * (1 + lobes + 0.019 * sin(angle * 3 + y * 1.38) + 0.008 * cos(2 * angle - y));
    const axis = height ? bend * (max(y, 0) / height) ** 2 : 0.037 * y;
    const lift = r * (0.027 * sin(angle + y) + (height ? 0.026 : 0.057) * fold * pole);
    return [radius * sin(angle) + axis, y + lift, radius * cos(angle) * 0.986];
  }
  function body(add, columns, rows, calyx) {
    add(tile, columns, rows, (u, v) => {
      const pole = Math.min(1, min(v, 1 - v) * (height ? 17 : 7));
      const shade = 0.43 + 0.57 * pole ** 0.67;
      return [...sample(u, v), u, 1 - v, shade];
    }, false, true);
    // Small dry, folded sepals at the blossom end, inside the dimple.
    if (calyx) add(23, 16, 2, (u, v) => {
      const a = tau * u, r = v * (0.086 + 0.044 * cos(5 * a));
      return [r * sin(a) + (height ? 0 : -0.025), controls[0].y - 0.045 + r * 0.26, r * cos(a), u, v, 0.65];
    }, false, true);
  }
  const name = 'Fruit • ' + type;
  const skin = shape(name, (add, far) => {
    if (far) body(add, 10, 9, false);
    else body(add, 25, 21, true);
  }, 6);
  midDetail.set(skin, shape(name, (add) => body(add, 16, 14, false), 6));
  const stalk = sample(0, 1);
  const decals = new Map();
  function sticker(tile, offset = 0) {
    if (!decals.has(tile)) decals.set(tile, shape('Pastille • ' + type, (add, far) => {
      add(tile, far ? 10 : 24, far ? 2 : 6, (u, v) => {
        const a = tau * u, x = v * sin(a), z = v * cos(a);
        const uv = (height ? 0.448 : 0.577) - z * (height ? 0.029 : 0.037);
        const p = sample(offset + x * 0.037, uv);
        return [p[0] * 1.01, p[1] * 1.01, p[2] * 1.01, 0.5 + 0.48 * x, 0.5 + 0.48 * z];
      }, false, true);
    }, 8));
    return decals.get(tile);
  }
  return { sample, skin, stalk, sticker, pear: Boolean(height) };
}

export function fruitShape(type) {
  if (!curves.has(type)) curves.set(type, fruitProfile(type));
  return curves.get(type);
}

// A slightly bent stalk with a wider, pale cut end. Decana has a dipped
// tip in red wax, which shares the same local axis as the stalk.
export function petiole(wax) {
  return shape(wax ? 'Cire rouge' : 'Pédoncule', (add, far) => {
    add(wax ? 1 : 22, far ? 5 : 8, far ? 3 : 8, (u, v) => {
      const a = u * tau, t = min(1, v * 1.08);
      const r = v === 1 ? 0 : wax ? 1.35 + 0.62 * t : 1.06 - 0.35 * sin(t * 2.9);
      return [r * sin(a) + 3.3 * t * t, t, r * cos(a) + 0.91 * t, 0.57 + 0.3 * u, 0.1 + 0.73 * t, v === 1 ? 1.3 : 0.74];
    }, false, true);
  }, 6);
}

// The expanded foam follows the apple pear around its equator. The two
// fluted openings pull away from the skin, leaving the ends visible.
export const sleeve = shape('Filet de protection', (add, far) => {
  add(null, far ? 14 : 40, far ? 9 : 18, (u, v) => {
    const a = tau * u, t = 2 * v - 1;
    const r = 1.084 - 0.47 * t ** 2 - 0.25 * t ** 4 + 0.106 * t ** 12;
    const fold = 0.024 * sin(5 * a + t) + 0.046 * cos(8 * a + t);
    const radius = r + fold * t ** 6;
    return [radius * sin(a), t * (1.151 + 1.31 * fold * t ** 8), radius * cos(a),
      u, v, 0.95 - 0.15 * t * t + 0.42 * fold];
  }, false, true);
});

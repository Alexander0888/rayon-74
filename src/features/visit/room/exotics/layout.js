import { worldOffset } from '../../floorGeometry.js';
import { baskets } from '../tropical/layout.js';

// 24 December, 07:52:58 and 07:55:07–15. Local +Z faces the main aisle,
// +X points from the apple end to the three independent floor baskets.
export const deck = 0.864;
export const lift = 0.216;
export const stem = 0.154;
export const radius = 0.161;
export const rim = 0.106;
export const foot = 0.052;
export const boxes = [-0.39, 0.302];
export const floorY = -0.005;
export const cartSize = { w: 2.22, d: 1.2, height: 1.53 };

function bowl(type, x, z, raised = false, crate = false) {
  const base = deck + (crate ? lift : 0);
  return { type, x, z, raised, crate, base, y: base + (raised ? stem : 0) };
}

export const bowls = [
  bowl('pitaya', -0.835, 0.374),
  bowl('granadilla', -0.47, 0.374),
  bowl('rambutan', -0.105, 0.374),
  bowl('cherimoya', 0.26, 0.374),
  bowl('kumquat', 0.625, 0.374),

  bowl('coconut', -0.842, 0.116, true),
  bowl('passion', -0.498, 0.098, true),
  bowl('starfruit', -0.154, 0.116, true),
  bowl('salak', 0.19, 0.116, true),
  bowl('hass', 0.534, 0.116, true),
  bowl('cassava', 0.838, 0.063),
  bowl('xxl', 0.837, -0.271, true),

  bowl('ginger', -0.559, -0.208, false, true),
  bowl('kiwano', -0.214, -0.208, false, true),
  bowl('guava', 0.131, -0.208, false, true),
  bowl('formosa', 0.476, -0.208, false, true),
  bowl('yellow', -0.387, -0.405, true, true),
  bowl('mangosteen', -0.043, -0.405, true, true),
  bowl('papaya', 0.303, -0.405, true, true),
];

// Cross section of the inside of both wire bowls, from the bottom ring to the lip.
export function profile(t) {
  const a = t * Math.PI / 2;
  return [foot + (radius - foot) * Math.sin(a), 0.005 + (rim - 0.005) * (1 - Math.cos(a))];
}

export function exoticViews({ cart }, view) {
  function camera(eye, aim, fov, frameWidth, step = [aim[0], 1.32]) {
    const from = worldOffset(cart, eye[0], eye[2]);
    const to = worldOffset(cart, aim[0], aim[2]);
    const walk = worldOffset(cart, ...step);
    const target = [to.x, to.z, aim[1], fov, 'charrette'];
    const shot = view(from.x, from.z, eye[1], ...target);
    shot.start = view(walk.x, walk.z, 1.57, ...target).start;
    return { ...shot, frameWidth, followYaw: true };
  }
  function floor(type, dx, dz, height, fov, frameWidth, lift = type === 'pineapple' ? 0.067 : 0.096) {
    const basket = baskets.find((item) => item.type === type);
    const x = cart.x + basket.dx, z = cart.z + basket.dz;
    const aim = [x, z, basket.h + lift, fov, basket.id];
    const shot = view(x + dx, z + dz, height, ...aim);
    shot.start = view(x + 0.397, z - 0.769, 1.57, ...aim).start;
    return { ...shot, frameWidth, followYaw: true };
  }
  return {
    exotiques: camera([0.11, 1.672, 2.86], [0.266, 0.734, 0.035], 41.6, 3.54),
    corbeilles: camera([-0.34, 2.034, 1.985], [0, 1.092, 0.071], 33.3, 2.66),
    exotiquesDessus: camera([-0.012, 3.042, 0.031], [-0.012, 1.12, -0.009], 50.5, 2.61),
    exotiquesDos: camera([-1.125, 1.835, -1.787], [-0.17, 1.178, -0.27], 37.5, 2.316, [-1.76, 0.19]),
    pitayas: camera([-0.978, 1.494, 1.045], [-0.688, 1.004, 0.394], 38, 0.864),
    ramboutans: camera([-0.142, 1.451, 0.799], [-0.109, 0.939, 0.404], 38.2, 0.518),
    cherimoles: camera([0.613, 1.502, 0.972], [0.439, 0.96, 0.369], 38.6, 0.819),
    passionEtCoco: camera([-0.762, 1.762, 0.833], [-0.642, 1.119, 0.132], 38.3, 0.952),
    caramboles: camera([0.026, 1.665, 0.732], [0.017, 1.155, 0.132], 37.3, 0.791),
    avocatsCharrette: camera([1.537, 1.816, 0.687], [0.697, 1.115, -0.005], 37.6, 1.018),
    gingembreEtKiwano: camera([-0.607, 1.948, 0.541], [-0.362, 1.218, -0.173], 34, 0.843),
    goyavesEtPapayes: camera([0.982, 1.978, 0.352], [0.3, 1.231, -0.207], 34.1, 1.011),
    mangoustans: camera([-0.282, 1.985, 0.22], [-0.202, 1.413, -0.409], 33.3, 0.794),
    rouesCharrette: camera([0.972, 0.432, 1.923], [0.06, 0.52, 0.065], 38.5, 2.64),
    litchisEnBarquettes: floor('litchiPack', 0.357, -0.493, 1.518, 37.5, 0.673),
    ananasEnPanier: floor('pineapple', 0.059, -1.161, 1.302, 40.2, 1.367),
    citronnelle: camera([0.974, 1.557, 0.936], [0.792, 0.953, 0.377], 40.8, 0.736),
    pitahayaJaune: camera([-0.659, 1.764, 0.22], [-0.378, 1.37, -0.378], 33.8, 0.567),
    couronneAnanas: floor('pineapple', 0.314, -0.714, 1.163, 34.1, 0.71, 0.089),
  };
}

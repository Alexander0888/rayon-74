import { Model, rounded } from '../../model.js';
import { cabbageScale } from '../choux/balance.js';
import { panel, peel } from './surface.js';

const { sin, cos, PI } = Math;

// At the right cheek the two handles of the next bag hang outside the
// dispenser, still joined under the centre of the steel lip.
const handles = [-1, 1].map((side) =>
  peel('Anse', (add) => {
    add(null, 19, 21, (u, v) => {
      const a = 2 * u - 1;
      const twist = side * v * 1.84;
      const w = (0.058 - 0.027 * v) * (1 - 0.42 * sin(PI * v));
      const fold = (0.003 + v * 0.006) * sin(13 * u + 4 * v);
      return [
        side * (0.063 + 0.031 * sin(PI * v) - 0.028 * v) + a * w * cos(twist),
        0.009 - v * (side < 0 ? 0.206 : 0.111) + 0.009 * sin(5 * u) * v,
        0.053 + 0.037 * sin((v * PI) / 2) - 0.014 * v + fold + a * w * sin(twist),
      ];
    });
  }),
);

function dispenser(model, m, edge) {
  const bracket = model.child([edge + 0.01, 0.531, 0.347]);
  bracket.box(m.charcoal, [0, 0.087, 0], [0.018, 0.405, 0.024]);
  bracket.box(m.frame, [0, -0.062, 0], [0.021, 0.131, 0.056]);
  for (const y of [-0.108, -0.023]) {
    bracket.rod(m.frame, [0, y, 0], [0.014, y, 0], 0.008);
  }
  bracket.box(m.charcoal, [0, 0.29, 0.043], [0.034, 0.036, 0.099]);
  const roll = model.child([edge + 0.01, 0.826, 0.494]);
  roll.rod(m.white, [-0.145, 0, 0], [0.145, 0, 0], 0.046);
  roll.rod(m.reed, [-0.169, 0, 0], [0.169, 0, 0], 0.026);
  roll.rod(m.charcoal, [-0.171, 0, 0], [0.171, 0, 0], 0.017);
  roll.box(m.frame, [0, 0, -0.056], [0.317, 0.104, 0.012]);
  for (const s of [-1, 1]) {
    roll.box(m.charcoal, [0, s * 0.05, -0.013], [0.323, 0.011, 0.092]);
    roll.put(rounded, m.charcoal, [0, s * 0.039, 0.041], [0.104, 0.033, 0.031], [0.134 * s, 0, 0]);
    roll.box(m.frame, [s * 0.157, 0, -0.011], [0.01, 0.106, 0.093]);
    roll.box(m.charcoal, [s * 0.148, 0, 0.044], [0.028, 0.093, 0.023]);
    roll.box(m.charcoal, [s * 0.082, -0.05, 0.041], [0.142, 0.012, 0.029]);
  }
  for (const handle of handles) roll.put(handle, m.bag, [0, 0, 0]);
}

export function accessories(stand, m) {
  const model = new Model();
  dispenser(model, m, stand.w / 2);
  const mast = model.child([-0.042, 0.899, -0.569]);
  mast.box(m.charcoal, [0, 0.239, 0], [0.019, 0.481, 0.022]);
  mast.box(m.frame, [0, 0.106, 0], [0.032, 0.04, 0.046]);
  mast.box(m.charcoal, [0, 0.465, 0], [0.394, 0.413, 0.011]);
  mast.put(panel('mures'), m.print, [0, 0.465, 0.0058], [0.389, 0.406, 1]);
  return model.finish('Porte-sacs et ardoise');
}

export function fruitScale(m, vegetables) {
  const balance = cabbageScale(m, vegetables);
  balance.box(m.dark, [0, 0.394, 0.179], [0.333, 0.695, 0.006]);
  balance.box(m.charcoal, [0, 0.394, 0.183], [0.325, 0.687, 0.008]);
  balance.put(rounded, m.dark, [0, 0.693, 0.188], [0.08, 0.023, 0.004]);
  return balance;
}

export function promotion(m) {
  const model = new Model();
  const w = 0.406,
    d = 0.351,
    height = 1.612;
  model.box(m.charcoal, [0, 0.009, 0], [w, 0.018, d]);
  for (const x of [-0.196, 0.196]) model.box(m.frame, [x, height / 2, 0], [0.011, height, 0.013]);
  model.box(m.charcoal, [0, 1.319, 0], [0.39, 0.586, 0.012]);
  for (const side of [-1, 1]) {
    model.put(panel('hit'), m.print, [0, 1.319, side * 0.0062], [0.382, 0.575, 1], [0, side > 0 ? 0 : PI, 0]);
  }
  const node = model.finish('Super Hit');
  return {
    id: 'tropical-sign',
    node,
    w,
    d,
    height,
    thin: true,
    hitBoxes: [
      { w, d: 0.024, base: 1.025, height },
      { w, d, height: 0.019 },
    ],
  };
}

import { Model } from '../../model.js';
import { panel } from './surface.js';

const { PI } = Math;

export function accessories(m) {
  const model = new Model();
  const mast = model.child([-0.042, 0.899, -0.569]);
  mast.box(m.charcoal, [0, 0.239, 0], [0.019, 0.481, 0.022]);
  mast.box(m.frame, [0, 0.106, 0], [0.032, 0.04, 0.046]);
  mast.box(m.charcoal, [0, 0.465, 0], [0.394, 0.413, 0.011]);
  mast.put(panel('mures'), m.print, [0, 0.465, 0.0058], [0.389, 0.406, 1]);
  return model.finish('Ardoise');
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
      ...[-.196, .196].map((x) => ({ x, w: .011, d: .013, height })),
      { w, d, height: 0.019 },
    ],
  };
}

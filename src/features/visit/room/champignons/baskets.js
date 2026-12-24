import { Model, randomSource } from '../../model.js';
import { finishDisplay } from './surface.js';
import { basket } from './wicker.js';
import { dryMushrooms } from './dried.js';
import { largePumpkin, littlePumpkins, winterSquash } from './squash.js';

// Positions relative to the fixture beside the salad column.
export const baskets = [
  { x: -0.251, z: -0.233, r: 0.281, h: 0.865, level: -0.04, tag: 10, yaw: 0.622 },
  { x: 0.29, z: -0.238, r: 0.242, h: 0.624, level: -0.091, tag: 11, yaw: 1.31 },
  { x: 0.116, z: 0.28, r: 0.254, h: 0.542, level: -0.094, tag: 12, yaw: 0.469 },
];

export function pumpkinBaskets(m, single) {
  const model = new Model();
  baskets.forEach((spec, i) => {
    if (single != null && single !== i) return;
    const random = randomSource(742412 + i * 2048);
    const top = basket(model, m, random, single == null ? spec : { ...spec, x: 0, z: 0 });
    if (i === 0) {
      largePumpkin(top, m);
      dryMushrooms(top, m, random);
    } else if (i === 1) littlePumpkins(top, m, random);
    else winterSquash(top, m, random);
  });
  return finishDisplay(model, 'pumpkin-baskets', m);
}

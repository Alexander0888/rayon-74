import { Model, randomSource } from '../../model.js';
import { finishDisplay } from '../champignons/surface.js';
import { wickerBasket } from '../exotics/wicker.js';
import { baskets } from './layout.js';
import { trayPack } from './packs.js';
import { pineapples } from './pineapple.js';

// The stand #2 comparison also renders a single fruit in its turntable.
export { pineapple } from './pineapple.js';

const { PI } = Math;

// Alternate crosswise layers. Each clamshell sits on two lids below,
// leaving the 17 × 10.3 cm trays clear of the tapered wicker sides.
function packets(root, m, type, rng) {
  const bag = type === 'avocadoBag';
  const step = bag ? 0.0577 : 0.0595;
  const size = bag ? [0.844, 1, 0.825] : [1, 1, 1];
  for (let i = 0; i < 4; i++) {
    const layer = root.child([0, i * step, 0], [0, 0.237 + i * (bag ? 0.66 : 1.43), 0]);
    const put = (base, x, z, yaw) => {
      const pack = base.child([x, 0, z], [0, yaw + (rng() - 0.5) * 0.038, 0], size);
      trayPack(pack, m, bag ? 'baby' : type, rng, false);
    };
    if (bag) {
      for (let j = 0; j < 4; j++) put(layer.child([0, 0, 0], [0, j * PI / 2, 0]), 0.092, 0.049, 0);
    } else {
      for (const side of [-1, 1]) put(layer, 0, side * 0.142, side === 1 ? 0 : PI);
      for (const j of [-1, 0, 1]) put(layer, j * 0.108, 0, PI / 2);
    }
  }
  for (const side of [-1, 1]) {
    const cap = root.child([0, 4 * step, 0], [0, -0.31, 0]);
    trayPack(cap.child([side * 0.076, 0, side * 0.019], [0, side * 0.116 + (bag ? 0 : PI / 2), 0], size),
      m, bag ? 'baby' : type, rng);
  }
}

export function tropicalBasket(spec, m) {
  const { type, r, h, id } = spec;
  const pine = type === 'pineapple',
    level = pine ? -0.047 : -0.11;
  const rng = randomSource(9817 + baskets.indexOf(spec) * 11104);
  const model = new Model();
  wickerBasket(model, m, rng, { r, h }, level);
  const body = finishDisplay(model, id, m);
  const top = new Model();
  if (pine) pineapples(top, m, rng);
  else packets(top, m, type, rng);
  const produce = finishDisplay(top, type, m);
  produce.position.y = h + level;
  body.add(produce);
  return body;
}

export function cartBaskets(root, cart, m) {
  return baskets.map((spec) => {
    const { id, type, dx, dz, r, h } = spec;
    const node = tropicalBasket(spec, m);
    node.position.set(cart.x + dx, 0, cart.z + dz);
    node.rotation.y = PI;
    root.add(node);
    return {
      id,
      node,
      type: 'basket-' + type,
      w: r * 2,
      d: r * 2,
      radius: r,
      height: h + (type === 'pineapple' ? 0.282 : 0.19),
    };
  });
}

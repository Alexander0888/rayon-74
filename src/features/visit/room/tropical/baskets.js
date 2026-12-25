import { Model, plane, randomSource, tau } from '../../model.js';
import { finishDisplay } from '../champignons/surface.js';
import { basket } from '../champignons/wicker.js';
import { baskets } from './layout.js';
import { trayPack } from './packs.js';
import { fold, glaze, peel, shade } from './surface.js';

const { sin, cos, PI } = Math;
const height = 0.193;
const radius = (t) => 0.078 * (1 - 0.097 * (t - 0.36) - 0.098 * (2 * t - 1) ** 2 - 0.336 * (2 * t - 1) ** 6);

// Rows of offset scales form two crossing helices on the rind. Each eye
// has a recessed centre, a raised ochre lip and a dark seam at its base.
const rind = peel('Ananas', (add, far) => {
  add(
    14,
    far ? 22 : 44,
    14,
    (u, t) => {
      const a = tau * u,
        r = radius(t);
      return [r * sin(a), t * height, r * cos(a), fold(u * 6), fold(t * 3), far ? 0.734 : 0.297];
    },
    false,
    true,
  );
  if (far) return;
  for (let j = 0; j < 12; j++) {
    for (let i = 0; i < 11; i++) {
      const phi = ((i + 0.5 * (j % 2)) * tau) / 11;
      add(
        14,
        8,
        3,
        (u, v) => {
          const p = u * tau;
          const t = Math.min(1, Math.max(0, (j + 0.5 + cos(p) * 0.938 * v) / 12));
          const a = phi + sin(p) * 0.309 * v;
          const r = radius(t) + 0.0011 + 0.0049 * sin(v * PI) + 0.0013 * sin(a * 54 + t * 44);
          const light = (0.588 + 0.46 * sin(PI * v) + 0.138 * cos(p)) * (1 + 0.14 * sin(7 * phi + j));
          return [r * sin(a), t * height, r * cos(a), 0.5 + 0.43 * sin(p) * v, 0.5 + 0.44 * cos(p) * v, light];
        },
        false,
        true,
      );
    }
  }
});
glaze(rind, (x, y) => shade(0x84954e).lerp(shade(0xfffccc), Math.min(1, 0.17 + 1.62 * sin((PI * y) / height))));

const sword = peel('Feuille d’ananas', (add, far) => {
  add(15, far ? 3 : 6, far ? 5 : 12, (u, t) => {
    const w = 2 * u - 1;
    const x = w * (0.95 - t ** 1.72) * (0.656 + 0.398 * sin(PI * t));
    return [
      x,
      t * (1.004 - 0.158 * t * t),
      t * (0.46 + 0.54 * t) + 0.087 * x * x,
      u,
      t,
      (0.441 + 0.566 * t) * (1 + 0.26 * Math.abs(w) - 0.141 * cos(6 * w)),
    ];
  });
});

export function pineapple(root, m, rng, label = true) {
  root.put(rind, m.produce, [0, 0, 0], undefined, undefined, rng() < 0.4 ? 0xd5e496 : 0xffe6bf);
  for (let i = 0; i < 38; i++) {
    const t = i / 37,
      a = i * 2.39996;
    const span = 0.094 - 0.081 * t + 0.018 * rng();
    const base = 0.032 * (1 - t);
    const length = 0.056 + 0.176 * t + 0.042 * (rng() - 0.5);
    root.put(
      sword,
      m.paper,
      [base * sin(a), 0.168 + 0.023 * t, base * cos(a)],
      [0.022 + 0.008 * rng(), length, span],
      [0, a, (rng() - 0.5) * 0.272, 'YXZ'],
      [0x618f6a, 0x9dbe83, 0x9abd8b, 0x6f9b62, 0xc8ca8c][i % 5],
    );
  }
  if (label) {
    root.rod(m.reed, [0, 0.208, 0.018], [0.009, 0.168, 0.068], 0.00084);
    root.put(plane, m.pineappleTag, [0.018, 0.151, 0.074], [0.057, 0.033, 1], [-0.28, 0.19, 0.186]);
  }
}

function pineapples(root, m, rng) {
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 6 + 0.3,
      middle = i === 6;
    const r = middle ? 0 : 0.172;
    const size = (middle ? 1.051 : 0.948) + 0.069 * rng();
    const stem = root.child(
      [r * sin(a), 0.006, r * cos(a)],
      [middle ? 0.038 : 0.124 + 0.072 * rng(), a, 0.045 * sin(a * 2), 'YXZ'],
      [size, size, size],
    );
    pineapple(stem, m, rng, i % 2 === 0);
  }
}

// Barquettes face out around the rim. The top row is set into the gaps
// of the preceding one. A final packet lies across the middle.
function packets(root, m, type, rng) {
  const bag = type === 'avocadoBag',
    count = bag ? 5 : 7;
  for (let layer = 0; layer < 3; layer++) {
    const y = 0.009 + layer * 0.058;
    for (let j = 0; j <= count; j++) {
      const center = j === count;
      const a = ((j + layer * 0.426) * tau) / count + 0.033 * rng();
      const r = center ? 0 : bag ? 0.137 : 0.157;
      const angle = a + (bag || center ? PI / 2 : 0) + (rng() - 0.5) * 0.29;
      const tilt = layer ? (rng() - 0.5) * 0.438 : 0;
      const pack = root.child(
        [sin(a) * r, y + (center ? 0.012 : 0), cos(a) * r],
        [tilt, angle, (rng() - 0.5) * 0.239, 'YXZ'],
      );
      trayPack(pack, m, bag ? 'baby' : type, rng, layer === 0);
    }
  }
}

export function tropicalBasket(spec, m) {
  const { type, r, h, id } = spec;
  const pine = type === 'pineapple',
    level = pine ? -0.073 : -0.105;
  const rng = randomSource(9817 + baskets.indexOf(spec) * 11104);
  const model = new Model();
  basket(model, { ...m, paper: m.wicker }, rng, { x: 0, z: 0, r, h, level });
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
      height: h + (type === 'pineapple' ? 0.34 : 0.092),
    };
  });
}

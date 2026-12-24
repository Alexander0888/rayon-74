import { Model, rounded } from '../../model.js';
import { shape } from './surface.js';

const cards = new Map();

export function ticket(model, m, index, position, tilt, yaw = 0, width = 0.14) {
  const height = width * ([1, 2, 5, 10].includes(index) ? 0.854 : 0.69);
  const slate = model.child(position, [tilt, yaw, 0, 'YXZ']);
  if (!cards.has(index)) {
    cards.set(
      index,
      shape(
        'Ardoise ' + index,
        (add) => {
          add(index, 1, 1, (u, v) => [u - 0.5, 0.5 - v, 0, u, v], true);
        },
        5,
      ),
    );
  }
  slate.box(m.charcoal, [0, 0, 0], [width, height, 0.004]);
  slate.put(cards.get(index), m.print, [0, 0, 0.00216], [width * 0.978, height * 0.977, 1]);
  slate.put(rounded, m.frame, [0, -height * 0.477, -0.002], [0.029, 0.012, 0.014]);
  slate.box(m.charcoal, [0, -height * 0.47, -0.012], [0.012, 0.031, 0.009]);
}

// Slotted steel holder bolted to the right cheek. The roll stays attached
// when the user moves or rotates the stand in the plan editor.
export function bagRoll(m) {
  const model = new Model();
  const bracket = model.child([0.653, 0.639, 0.521]);
  bracket.box(m.frame, [0, -0.046, 0], [0.009, 0.204, 0.065]);
  bracket.box(m.charcoal, [0.065, 0.041, 0], [0.144, 0.02, 0.026]);
  for (const y of [-0.123, -0.055]) {
    bracket.rod(m.frame, [-0.017, y, 0], [0.011, y, 0], 0.011);
  }
  const roll = model.child([0.728, 0.764, 0.53]);
  roll.rod(m.cotton, [-0.147, 0, 0], [0.147, 0, 0], 0.046);
  roll.rod(m.charcoal, [-0.159, 0, 0], [0.159, 0, 0], 0.013);
  roll.box(m.frame, [0, -0.052, 0], [0.326, 0.013, 0.122]);
  for (const s of [-1, 1]) {
    roll.box(m.frame, [s * 0.157, 0, 0], [0.01, 0.104, 0.12]);
    roll.box(m.frame, [s * 0.081, -0.043, 0.048], [0.148, 0.017, 0.029]);
    roll.box(m.frame, [s * 0.145, 0, 0.053], [0.028, 0.089, 0.01]);
  }
  roll.put(rounded, m.frame, [0, 0.051, -0.011], [0.32, 0.011, 0.094]);
  roll.box(m.frame, [0, 0.044, 0.039], [0.32, 0.011, 0.024], [0.48, 0, 0]);
  for (const sign of [-1, 1]) {
    roll.box(m.charcoal, [sign * 0.109, 0.057, -0.029], [0.056, 0.001, 0.002]);
    roll.rod(m.charcoal, [sign * 0.139, 0.055, 0.017], [sign * 0.139, 0.057, 0.017], 0.0034);
    roll.rod(m.charcoal, [sign * 0.162, -0.004, 0], [sign * 0.163, -0.004, 0], 0.019);
  }
  roll.box(m.frame, [0, 0, -0.054], [0.305, 0.106, 0.01]);
  roll.put(rounded, m.frame, [0, 0.032, 0.051], [0.098, 0.045, 0.014]);
  roll.box(m.cotton, [0.002, -0.02, 0.047], [0.236, 0.047, 0.001], [-0.192, 0, 0]);
  return model.finish('Rouleau de sachets');
}

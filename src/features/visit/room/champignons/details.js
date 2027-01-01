import { Model, rounded, printFace } from '../../model.js';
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
  slate.put(cards.get(index), m.print, [0, 0, printFace(0.004)], [width * 0.978, height * 0.977, 1]);
  slate.put(rounded, m.frame, [0, -height * 0.477, -0.002], [0.029, 0.012, 0.014]);
  slate.box(m.charcoal, [0, -height * 0.47, -0.012], [0.012, 0.031, 0.009]);
}

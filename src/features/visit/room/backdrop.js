import { Model } from '../model.js';
import { room } from './plan.js';

export function bakeryReturn(m, place) {
  const h = room.ceiling, step = 0.365;
  const wall = new Model();
  wall.box(m.satin, [0, h / 2, -0.118], [5.41, h, 0.095]);
  for (let i = 0; i < 15; i++) for (let j = 0; j < 9; j++) {
    wall.box(m.interior, [(i - 7) * 0.36, (j + 0.5) * step, -0.066],
      [0.356, step - 0.004, 0.029], undefined, 0xb9cdda);
  }
  wall.box(m.satin, [0.6, 0.539, 0.197], [3.76, 1.078, 0.482]);
  wall.box(m.frame, [0.61, 1.062, 0.203], [3.77, 0.081, 0.522]);
  wall.box(m.cool, [0.61, 2.248, 0.045], [1.281, 0.081, 0.112]);
  wall.box(m.satin, [0.61, 2.176, 0.033], [1.355, 0.05, 0.18]);
  for (const x of [-1.91, 1.679]) {
    const rack = wall.child([x, 0, 0.182]);
    for (const sign of [-1, 1]) rack.box(m.steel, [0.38 * sign, 0.964, 0.0], [0.031, 1.92, 0.041]);
    for (let i = 0; i < 10; i++) {
      rack.box(m.steel, [0, 0.3 + i * 0.17, 0.03], [0.754, 0.023, 0.429]);
    }
  }
  const { turn } = room;
  place('fourneaux', wall, { x: turn + 2.267, z: -2.267, yaw: Math.PI / 4 }, 5.39, 0.984, h, { fixed: true });
  const end = new Model();
  end.box(m.tile, [0, h / 2, -0.076], [1.50, h, 0.131]);
  end.box(m.satin, [0, 0.98, 0.051], [1.484, 1.96, 0.157]);
  for (const x of [-0.65, 0, 0.65]) {
    end.box(m.frame, [x, 1.058, 0.145], [0.016, 1.762, 0.017]);
    end.box(m.steel, [x + 0.056, 1.048, 0.154], [0.022, 0.337, 0.029]);
  }
  place('bakery-wall', end, { x: turn + 5.319, z: -4.161 }, 1.508, 0.35, h, { fixed: true });
}

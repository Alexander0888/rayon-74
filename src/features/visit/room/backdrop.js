import { Model, cylinder, randomSource } from '../model.js';
import { quarter, room } from './plan.js';

function bakeryReturn(m, place) {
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

// Only a shallow border of the neighbouring department is visible over the wood.
// The room stays open behind Sushizen, where the tiled floor dissolves into fog.
function retailEdge(m, place, overhead) {
  const rng = randomSource(7412);
  const palette = [0x676564, 0x9d3a38, 0xf6edcf, 0x896549, 0xb89362, 0x556374, 0x364443];
  const cases = new Model();
  const span = 15.44;
  for (let bay = 0; bay < 11; bay++) {
    const p = cases.child([(bay - 5) * 1.4, 0, 0]);
    p.box(m.charcoal, [0, 1.086, -0.34], [1.391, 2.172, 0.095]);
    p.box(m.frame, [0, 0.121, 0], [1.394, 0.242, 0.746]);
    p.box(m.frame, [0, 2.096, 0], [1.397, 0.16, 0.76]);
    p.box(m.led, [0, 2.007, 0.21], [1.338, 0.014, 0.037]);
    for (let row = 0; row < 5; row++) {
      const y = 0.256 + row * 0.349;
      p.box(m.satin, [0, y, 0], [1.396, 0.039, 0.741]);
      p.box(m.cream, [0, y - 0.007, 0.378], [1.346, 0.033, 0.005]);
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) * 0.189;
        const h = 0.159 + rng() * 0.131;
        const color = palette[Math.floor(rng() * palette.length)];
        p.box(m.pack, [x, y + h / 2 + 0.02, 0.156], [0.178, h, 0.318], undefined, color);
        p.box(m.plain, [x, y + h * 0.6, 0.321], [0.126, h * 0.3, 0.005], undefined, 0xe4dacb);
      }
    }
  }
  const x = room.bounds.right - 0.52;
  place('fnac-rayons', cases, { x, z: room.north - 1.86, yaw: -quarter }, span, 0.804, 2.17, { fixed: true });
  const truss = new Model();
  for (const z of [1.22, 4.13, 7.46, 10.69, 13.86]) {
    truss.put(cylinder, m.tile, [x - 0.412, 1.69, z], [0.137, 3.38, 0.137]);
    truss.box(m.led, [x - 0.573, 3.103, z + 0.107], [0.068, 0.037, 2.456]);
  }
  for (const [z, label] of [[1.56, 'fnac'], [room.north + 0.24, 'SALE'], [room.fruit - 0.31, 'SALE']]) {
    const sign = truss.child([x - 0.86, 2.491, z], [0, z < 2 ? -1.01 : -quarter, 0]);
    sign.rod(m.steel, [0, 0.356, 0], [0, 0.841, 0], 0.006);
    sign.put(cylinder, m.plain, [0, 0, 0], [0.404, 0.03, 0.404], [quarter, 0, 0], z < 2 ? 0xdf911d : 0xc62925);
    m.letters(sign, label, [0, 0, 0.017], 0.588, 0.278, 'white');
  }
  overhead.add(truss.finish('Éclairage côté Fnac', false));
}

export function backdrop(m, place, overhead) {
  bakeryReturn(m, place);
  retailEdge(m, place, overhead);
}

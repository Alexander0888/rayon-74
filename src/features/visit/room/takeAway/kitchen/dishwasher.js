import { cylinder, lathe, plane, tubes } from '../../../model.js';
import { bevel, disc, fasteners, hoop, line, shadow } from './tools.js';
import { crate, pot } from './storage.js';
import { temperature } from './bench.js';

function mineralWater(part, m) {
  shadow(part, m, 0, 0, 0, 0.087, 0.089);
  const pet = lathe(
    [
      [0.002, 0],
      [0.023, 0],
      [0.028, 0.006],
      [0.026, 0.01],
      [0.03, 0.016],
      [0.03, 0.039],
      [0.027, 0.043],
      [0.03, 0.048],
      [0.03, 0.109],
      [0.027, 0.113],
      [0.03, 0.118],
      [0.029, 0.128],
      [0.025, 0.137],
      [0.012, 0.153],
      [0.012, 0.161],
    ],
    24,
  );
  part.put(pet, m.pane, [0, 0, 0]);
  for (const y of [0.019, 0.028, 0.037, 0.114, 0.121, 0.127]) {
    part.put(hoop, m.pane, [0, y, 0], [0.029, 0.029, 0.029], [Math.PI / 2, 0, 0.093 * Math.cos(y * 135)]);
  }
  part.put(pet, m.polymer, [0, 0.001, 0], [0.902, 0.987, 0.902], undefined, 0xb0c6d0);
  part.put(cylinder, m.trim, [0, 0.152, 0], [0.013, 0.01, 0.013]);
  part.put(cylinder, m.polymer, [0, 0.163, 0], [0.015, 0.015, 0.015], undefined, 0x5499b6);
  const label = m.make('eau', 384, 122, (c, w, h) => {
    c.fillStyle = '#b2dfed';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(3, 101);
    for (let i = 0; i < 9; i++) c.lineTo(i * 48, i % 2 ? 11 : 68);
    c.lineTo(w, 105);
    c.fill();
    c.font = 'italic bold 39px Georgia';
    c.fillStyle = '#d94455';
    c.fillText('Eau', 154, 88);
  });
  part.put(cylinder, label, [0, 0.078, 0], [0.0307, 0.044, 0.0307], [0, Math.PI, 0]);
}

function racks(part, m) {
  const c = part.part('emporter-grilles-rangees');
  crate(c, m, 0, 0, 0, 0.576, 0.181, 0.284);
  shadow(c, m, 0, 0, 0, 0.629, 0.33);
  const wire = [];
  for (let i = -8; i <= 8; i++) {
    const x = 0.031 * i;
    wire.push([
      [x, 0, -0.111],
      [x, 0, 0.111],
    ]);
  }
  for (const z of [-0.111, 0, 0.111])
    wire.push([
      [-0.262, 0, z],
      [0.262, 0, z],
    ]);
  for (const x of [-0.261, 0.261])
    wire.push([
      [x, 0, -0.111],
      [x, 0, 0.111],
    ]);
  const rack = tubes(wire, 0.0034, 6);
  for (let i = 0; i < 4; i++) {
    const slope = -0.344 - 0.052 * i;
    const y = 0.017 + 0.014 * i - 0.261 * Math.sin(slope);
    const shelf = c.child([-0.002, y, 0.001], [0, 0, slope]);
    shelf.put(rack, m.trim, [0, 0, 0]);
    for (const x of [-0.259, 0.259]) shelf.rod(m.trim, [x, 0, -0.102], [x, 0.011, -0.102], 0.005);
  }
}

export function serviceFridge(model, m, { w, d }, top) {
  const base = model.part('emporter-froid');
  base.box(m.etched, [0, 0.05, 0], [w - 0.068, 0.1, d - 0.063]);
  base.box(m.inox, [0, 0.483, -0.041], [w, 0.77, d - 0.082]);
  base.put(bevel, m.inox, [0, top - 0.023, 0], [w, 0.046, d]);
  const door = base.child([0, 0, d / 2 - 0.021]);
  door.box(m.dark, [0, 0.473, -0.038], [w - 0.021, 0.752, 0.05]);
  door.put(bevel, m.inox, [0, 0.572, 0], [w - 0.021, 0.518, 0.032]);
  door.box(m.etched, [0, 0.842, -0.008], [w - 0.022, 0.029, 0.018]);
  door.put(bevel, m.trim, [0, 0.829, 0.014], [w - 0.067, 0.014, 0.01]);
  door.put(bevel, m.inox, [0, 0.199, -0.007], [w - 0.015, 0.211, 0.036]);
  door.box(m.etched, [-0.102, 0.199, 0.011], [0.492, 0.173, 0.004]);
  for (let i = 0; i < 6; i++) door.box(m.trim, [-0.102, 0.122 + 0.03 * i, 0.012], [0.499, 0.011, 0.013], [0.4, 0, 0]);
  door.box(m.etched, [0.254, 0.202, 0.013], [0.2, 0.169, 0.004]);
  temperature(door, m, 0.238, 0.214, 0.014);
  fasteners(door, m, -0.094, 0.199, 0.016, 0.519, 0.174);
  const counter = model.child([0, top, 0]);
  racks(counter.child([0.016, 0, -0.181], [0, -0.052, 0]), m);
  pot(counter.part('emporter-faitout'), m, 0.135, 0, 0.157, 0.142, 0.167, m.spun);
  mineralWater(counter.part('emporter-eau').child([-0.143, 0, 0.061]), m);
}

export function dishwasher(model, m, { w, d, height }) {
  const base = model.part('emporter-pieds-hobart');
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * 0.304,
        z = sz * 0.283 - 0.034;
      base.put(cylinder, m.dark, [x, 0.012, z], [0.025, 0.024, 0.025]);
      base.box(m.trim, [x, 0.094, z], [0.041, 0.147, 0.041]);
    }
  const body = model.part('emporter-caisson-hobart');
  body.box(m.inox, [0, 0.501, -0.035], [w - 0.063, 0.715, d - 0.088]);
  body.put(bevel, m.inox, [0, 0.485, 0.303], [w - 0.059, 0.671, 0.031]);
  body.box(m.etched, [0, 0.837, 0.298], [w - 0.032, 0.028, 0.037]);
  body.box(m.trim, [0, 0.803, 0.318], [w - 0.063, 0.027, 0.004]);
  for (const x of [-0.178, 0.178]) disc(body, m.dark, x, 0.771, 0.32, 0.007, 0.004);
  fasteners(body, m, 0, 0.452, 0.32, 0.604, 0.56);
  body.rod(m.etched, [0.223, 0.084, 0.271], [0.223, 0.17, 0.271], 0.016);
  const hood = model.part('emporter-cloche-hobart');
  hood.put(bevel, m.inox, [0, 1.238, -0.028], [w - 0.062, 0.777, d - 0.115]);
  hood.box(m.trim, [0, 0.86, 0.279], [w - 0.059, 0.019, 0.04]);
  hood.box(m.trim, [0, 1.627, 0.274], [w - 0.057, 0.015, 0.038]);
  const bar = hood.part('emporter-levage');
  for (const s of [-1, 1]) {
    const x = s * 0.359;
    bar.rod(m.dark, [s * 0.334, 1.411, -0.194], [s * 0.375, 1.411, -0.194], 0.028);
    line(
      bar,
      m.dark,
      0.015,
      [
        [x, 1.409, -0.194],
        [x, 1.374, -0.093],
        [x, 1.15, 0.148],
        [x, 1.038, 0.228],
        [x, 0.993, 0.306],
        [s * 0.342, 0.991, 0.339],
        [s * 0.278, 0.991, 0.34],
      ],
      34,
      10,
    );
    bar.rod(m.trim, [s * 0.338, 1.304, -0.16], [s * 0.338, 0.865, -0.16], 0.016);
  }
  bar.put(bevel, m.inox, [0, 0.991, 0.337], [0.643, 0.044, 0.039]);
  const panel = model.part('emporter-commandes-hobart');
  panel.put(bevel, m.inox, [0, height - 0.048, -0.031], [w - 0.027, 0.096, d - 0.082]);
  panel.put(bevel, m.enamel, [0, height - 0.047, 0.297], [0.29, 0.081, 0.012]);
  disc(panel, m.polished, 0, 1.672, 0.303, 0.029, 0.008);
  disc(panel, m.dark, 0, 1.672, 0.309, 0.021, 0.008);
  panel.put(hoop, m.cool, [0, 1.672, 0.31], [0.026, 0.026, 0.031]);
  disc(panel, m.cream, -0.098, 1.672, 0.305, 0.006, 0.003);
  for (let i = 0; i < 4; i++) panel.box(m.etched, [0.078, 1.65 + i * 0.012, 0.304], [0.051, 0.003, 0.002]);
  const badge = m.make('hobart', 460, 108, (c, w, h) => {
    c.fillStyle = '#15161a';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#bdbcb7';
    c.fillRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#18191b';
    c.font = 'bold 80px Arial';
    c.textAlign = 'center';
    c.fillText('HOBART', 230, 82);
  });
  hood.put(plane, badge, [0, 1.55, 0.2801], [0.141, 0.033, 1]);
  const conduit = body.part('emporter-raccords');
  for (const x of [-0.16, 0.12]) {
    conduit.rod(m.trim, [x, 0.212, -0.349], [x, 1.704, -0.349], 0.012);
    for (const y of [0.24, 0.749, 1.473]) conduit.put(cylinder, m.etched, [x, y, -0.349], [0.015, 0.032, 0.015]);
    line(
      conduit,
      m.dark,
      0.011,
      [
        [x, 0.29, -0.348],
        [x, 0.107, -0.317],
        [x, 0.05, -0.216],
        [x + 0.076, 0.149, -0.091],
      ],
      18,
    );
  }
}

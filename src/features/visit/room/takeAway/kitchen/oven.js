import { TorusGeometry } from 'three';
import { cylinder, plane, tubes } from '../../../model.js';
import { bevel, disc, fasteners, frame, handle, line, soft } from './tools.js';
import { carton, crate, cups, pot } from './storage.js';

function stand(g, m, { w, d }) {
  const base = g.part('emporter-support-four');
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const x = s * (w / 2 - 0.032),
        z = t * (d / 2 - 0.068) - 0.034;
      base.put(cylinder, m.dark, [x, 0.009, z], [0.022, 0.018, 0.022]);
      base.box(m.inox, [x, 0.428, z], [0.036, 0.82, 0.036]);
      base.box(m.trim, [x, 0.045, z], [0.038, 0.058, 0.038]);
      base.put(cylinder, m.trim, [x, 0.856, z], [0.029, 0.042, 0.029]);
    }
  for (const y of [0.105, 0.822]) base.put(bevel, m.inox, [0, y, -0.034], [w, 0.032, d - 0.09]);
  const supplies = g.part('emporter-stock-four');
  carton(supplies, m, -0.223, 0.121, 0.124, 0.202, 0.224, 0.347);
  carton(supplies, m, -0.222, 0.345, 0.125, 0.204, 0.251, 0.348, true);
  const narrow = supplies.part('emporter-reserve-gobelets');
  for (let i = 0; i < 2; i++) crate(narrow, m, -0.368, 0.121 + i * 0.137, 0.071, 0.085, 0.137, 0.386, true);
  narrow.box(m.inox, [-0.368, 0.399, 0.079], [0.084, 0.008, 0.381]);
  cups(narrow, m, -0.368, 0.403, 0.142, 20);
  const bag = supplies.child([-0.214, 0.556, 0.125], [0, 0.082, -0.117], [0.68, 1, 1]);
  bag.put(soft, m.polymer, [0, 0, 0], [0.243, 0.157, 0.275], undefined, 0x9d704e);
  bag.put(soft, m.pane, [0, 0.017, 0], [0.256, 0.16, 0.296]);
  for (const side of [-1, 1])
    line(
      bag,
      m.pane,
      0.008,
      [
        [side * 0.084, 0.047, -0.067],
        [side * 0.102, 0.14, -0.043],
        [side * 0.078, 0.139, 0.039],
        [side * 0.09, 0.047, 0.076],
      ],
      15,
    );
  crate(supplies, m, 0.016, 0.121, 0.13, 0.254, 0.143, 0.36, true);
  supplies.put(bevel, m.polymer, [0.016, 0.183, 0.128], [0.211, 0.1, 0.301], undefined, 0xcbd0a8);
  const pack = supplies.child([0.029, 0.453, 0.133], [0.055, 0.081, -0.133]);
  pack.put(soft, m.polymer, [0, 0, 0], [0.161, 0.423, 0.184], undefined, 0x20396e);
  const label = m.make('sachet', 256, 384, (c) => {
    c.fillStyle = '#152d57';
    c.fillRect(0, 0, 256, 384);
    c.fillStyle = '#e4ac56';
    c.beginPath();
    c.ellipse(130, 165, 79, 150, 0.21, 0, 6.3);
    c.fill();
    c.fillStyle = '#f7e4ae';
    c.font = 'bold italic 32px Georgia';
    c.fillText('Original', 62, 69);
    c.fillStyle = '#162848';
    c.font = 'bold 31px Arial';
    c.fillText('PÂTES', 77, 162);
    c.font = '20px Georgia';
    c.fillText('blé dur', 96, 196);
    c.fillStyle = '#ebdcb5';
    c.font = '17px Arial';
    c.fillText('Cuisine du jour', 72, 359);
  });
  pack.put(plane, label, [0, 0.022, 0.093], [0.118, 0.273, 1]);
  pack.box(m.polymer, [0, 0.206, 0], [0.172, 0.037, 0.031], undefined, 0x16274b);
  for (let i = 0; i < 7; i++)
    pack.box(m.polymer, [0.06, -0.088 + i * 0.019, 0.091], [0.036, 0.005, 0.003], undefined, 0xd4cbbc);
  carton(supplies, m, 0.303, 0.121, 0.066, 0.221, 0.313, 0.429, true);
  carton(supplies, m, 0.296, 0.128, 0.053, 0.178, 0.405, 0.17);
  pot(supplies, m, -0.08, 0.121, -0.202, 0.142, 0.461);
  carton(supplies, m, 0.282, 0.121, -0.247, 0.237, 0.517, 0.167);
}

function redPanel(root, m) {
  const panel = root.part('emporter-panneau-four').child([-0.367, 0, 0.277]);
  const face = m.make(
    'tableau-four',
    320,
    884,
    (c, w, h) => {
      c.fillStyle = '#c4162a';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#ebafaf';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(42, 0);
      c.bezierCurveTo(187, 173, 226, 621, 39, 805);
      c.stroke();
      c.beginPath();
      c.moveTo(3, 4);
      c.bezierCurveTo(133, 175, 160, 620, 8, 788);
      c.stroke();
      c.fillStyle = '#d1ceca';
      c.beginPath();
      c.ellipse(w * 0.66, 895, 204, 90, -0.04, 0, 6.29);
      c.fill();
      c.font = 'italic bold 30px Arial';
      c.fillStyle = '#932134';
      c.fillText('Mixte', 137, 865);
    },
    { emissiveIntensity: 0.15 },
  );
  panel.put(plane, face, [0, 1.565, 0.008], [0.149, 0.461, 1]);
  panel.put(bevel, m.enamel, [0, 1.568, 0.013], [0.094, 0.129, 0.01]);
  panel.put(plane, m.pane, [0, 1.57, 0.0185], [0.087, 0.12, 1]);
  for (const [y, x, col] of [
    [1.731, -0.016, 0xd6262b],
    [1.69, -0.001, 0x2086bd],
    [1.646, 0.006, 0x1455a7],
    [1.467, -0.006, 0xce3034],
    [1.388, -0.032, 0x2377ab],
  ]) {
    disc(panel, m.trim, x, y, 0.011, 0.018, 0.005);
    disc(panel, m.polymer, x, y, 0.015, 0.015, 0.004, col);
    disc(panel, m.inox, x, y, 0.018, 0.004, 0.002);
  }
  for (let i = 0; i < 10; i++) panel.box(m.etched, [0, 1.074 + i * 0.009, 0.006], [0.114, 0.004, 0.003]);
}

function chamber(model, m) {
  const root = model.part('emporter-cuve-four');
  root.put(bevel, m.ovenSteel, [0.074, 1.41, -0.351], [0.665, 0.856, 0.065]);
  const fan = root.part('emporter-ventilateur').child([0.063, 1.42, -0.31]);
  disc(fan, m.dark, 0, 0, 0, 0.224, 0.015);
  for (let i = 0; i < 12; i++) {
    const vane = fan.child([0, 0, 0.021], [0, 0, (i * Math.PI) / 6]);
    vane.put(soft, m.etched, [0, 0.117, 0], [0.071, 0.183, 0.016], [0, 0.26, -0.22]);
  }
  disc(fan, m.trim, 0, 0, 0.03, 0.045, 0.023);
  const rim = new TorusGeometry(1, 0.014, 5, 40);
  for (let i = 1; i <= 8; i++) {
    const r = 0.026 * i + 0.015;
    fan.put(rim, m.inox, [0, 0, 0.054], [r, r, r]);
  }
  for (const s of [-1, 1]) fan.rod(m.inox, [s * 0.106, -0.202, 0.057], [s * 0.106, 0.202, 0.057], 0.003);
  for (const s of [-1, 1]) {
    root.box(m.ovenSteel, [0.078 + s * 0.313, 1.404, -0.036], [0.032, 0.856, 0.602]);
    root.box(m.ovenSteel, [0.078, 1.404 + s * 0.408, -0.036], [0.608, 0.033, 0.602]);
    for (const z of [-0.228, 0.188])
      root.rod(m.trim, [0.078 + s * 0.275, 1.058, z], [0.078 + s * 0.275, 1.774, z], 0.004);
  }
  const shelf = root.part('emporter-glissieres');
  const rails = [];
  for (let i = 0; i < 10; i++) {
    const h = 1.068 + i * 0.074;
    for (const s of [-1, 1]) {
      const edge = 0.078 + s * 0.287;
      shelf.box(m.etched, [edge, h, -0.012], [0.018, 0.014, 0.464]);
      rails.push([
        [edge, h + 0.013, -0.236],
        [edge - s * 0.031, h + 0.013, -0.23],
        [edge - s * 0.031, h + 0.013, 0.187],
        [edge, h + 0.013, 0.198],
      ]);
    }
    if (i === 0 || i === 3 || i === 6) {
      for (let j = -8; j <= 8; j++) {
        const x = 0.078 + 0.03 * j;
        rails.push([
          [x, h + 0.02, -0.225],
          [x, h + 0.02, 0.202],
        ]);
      }
      for (const z of [-0.225, 0.202])
        rails.push([
          [-0.19, h + 0.02, z],
          [0.346, h + 0.02, z],
        ]);
    }
  }
  shelf.put(tubes(rails, 0.003, 6), m.trim, [0, 0, 0]);
}

export function combiOven(model, m, spec) {
  stand(model, m, spec);
  const body = model.part('emporter-four');
  body.put(bevel, m.inox, [-0.365, 1.385, -0.046], [0.171, 1.009, 0.657]);
  body.box(m.inox, [0.428, 1.385, -0.049], [0.053, 1.017, 0.663]);
  body.box(m.dark, [-0.263, 1.383, -0.046], [0.035, 1.011, 0.654]);
  body.box(m.inox, [0.081, 1.388, -0.35], [0.647, 1.013, 0.075]);
  for (const s of [-1, 1]) body.put(bevel, m.inox, [0.08, 1.388 + s * 0.459, -0.047], [0.667, 0.108, 0.656]);
  redPanel(model, m);
  chamber(model, m);
  const door = model.part('emporter-vitre-four');
  frame(door, m.dark, 0.088, 1.387, 0.249, 0.711, 1.012, 0.091, 0.036);
  frame(door, m.inox, 0.088, 1.387, 0.279, 0.706, 1.009, 0.077, 0.054);
  frame(door, m.trim, 0.088, 1.387, 0.277, 0.568, 0.87, 0.016, 0.059);
  frame(door, m.etched, 0.088, 1.387, 0.252, 0.556, 0.857, 0.012, 0.032);
  door.put(plane, m.smoked, [0.088, 1.387, 0.284], [0.544, 0.843, 1]);
  handle(door, m, -0.229, 1.396, 0.306, 0.24, -1);
  for (const s of [-1, 1]) {
    const y = 1.394 + s * 0.393;
    door.put(cylinder, m.polished, [0.443, y, 0.246], [0.011, 0.115, 0.011]);
    fasteners(door, m, 0.402, y, 0.306, 0.025, 0.066);
  }
  // Spare lifters rest across the upper cover, underneath the canopy.
  const tray = body.part('emporter-pinces');
  for (const i of [-1, 1]) {
    const angle = tray.child([0.045, 1.904, i * 0.105], [0, 0.14 * i, 0]);
    for (let j = -2; j <= 2; j++) angle.rod(m.trim, [-0.223, 0, j * 0.019], [0.224, 0, j * 0.019], 0.003);
    for (const s of [-1, 1])
      line(angle, m.polished, 0.006, [
        [s * 0.22, -0.003, -0.045],
        [s * 0.22, -0.003, 0.045],
        [s * 0.304, 0.047, 0.045],
        [s * 0.304, 0.047, -0.045],
        [s * 0.22, -0.003, -0.045],
      ]);
  }
}

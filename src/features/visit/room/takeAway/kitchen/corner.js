import { CylinderGeometry } from 'three';
import { ball, cylinder, lathe, plane, randomSource } from '../../../model.js';
import { bevel, disc, fasteners, flat, frame, hoop, line, soft } from './tools.js';
import { carton, crate } from './storage.js';

export function pedalBin(model, m, { w, d }) {
  const body = model.part('emporter-seau-pedale');
  const cream = 0xe1d6bc;
  body.put(bevel, m.polymer, [0, 0.331, -0.006], [w - 0.061, 0.449, d - 0.049], undefined, cream);
  body.box(m.etched, [0, 0.061, -0.055], [w - 0.074, 0.122, d - 0.178]);
  for (const s of [-1, 1]) {
    body.put(bevel, m.polymer, [s * 0.146, 0.057, -0.006], [0.138, 0.114, d - 0.049], undefined, cream);
    body.box(m.polymer, [s * 0.106, 0.327, d / 2 - 0.03], [0.009, 0.432, 0.018], undefined, 0xcfc0aa);
    body.box(m.dark, [s * 0.151, 0.558, -d / 2 + 0.025], [0.043, 0.041, 0.043]);
  }
  body.put(soft, m.dark, [0, 0.034, d / 2 - 0.058], [0.145, 0.032, 0.115]);
  for (let i = -3; i <= 3; i++) body.box(m.etched, [0, 0.05, d / 2 - 0.053 + i * 0.009], [0.105, 0.003, 0.004]);
  const liner = model.part('emporter-sac');
  liner.put(soft, m.enamel, [0, 0.548, 0], [w - 0.019, 0.063, d - 0.019]);
  const rand = randomSource(173207);
  for (let i = -9; i <= 9; i++) {
    liner.put(
      soft,
      m.dark,
      [i * 0.022, 0.535 + 0.009 * rand(), d / 2 - 0.014],
      [0.047, 0.039, 0.021],
      [0.08, 0, rand() - 0.5],
    );
  }
  const lid = model.part('emporter-couvercle-seau');
  lid.put(bevel, m.polymer, [0, 0.594, 0], [w, 0.046, d], undefined, cream);
  lid.put(bevel, m.cream, [0, 0.618, -0.003], [w - 0.023, 0.012, d - 0.024]);
  for (const s of [-1, 1]) lid.box(m.polymer, [s * 0.068, 0.625, -0.002], [0.004, 0.002, d - 0.04], undefined, cream);
}

export function cupboardDoors(model, m, { w, d, height }) {
  const f = d / 2;
  model.box(m.etched, [0, (height - 0.015) / 2, -0.023], [w, height - 0.015, d - 0.046]);
  model.box(m.trim, [0, height - 0.009, 0], [w, 0.018, d]);
  model.box(m.dark, [0, 0.952, f - 0.0415], [w - 0.009, 1.86, 0.006]);
  model.box(m.inox, [0, 0.026, f - 0.021], [w - 0.012, 0.052, 0.042]);
  for (const side of [-1, 1]) {
    const door = model.part('emporter-porte-armoire');
    // Four panels around each recessed pull. The cup is behind the face.
    const x = side * 0.067,
      y = 1.025;
    const left = side < 0 ? -w / 2 + 0.005 : 0.003,
      right = side < 0 ? -0.003 : w / 2 - 0.005;
    function slab(x0, x1, y0, y1) {
      door.box(m.inox, [(x0 + x1) / 2, (y0 + y1) / 2, f - 0.019], [x1 - x0, y1 - y0, 0.036]);
    }
    slab(left, right, 0.055, y - 0.066);
    slab(left, right, y + 0.066, height - 0.021);
    slab(left, x - 0.025, y - 0.066, y + 0.066);
    slab(x + 0.025, right, y - 0.066, y + 0.066);
    door.put(soft, m.dark, [x, y, f - 0.034], [0.049, 0.13, 0.014]);
    frame(door, m.dark, x, y, f - 0.003, 0.055, 0.138, 0.006, 0.006);
    door.box(m.etched, [x + side * 0.017, y, f - 0.019], [0.008, 0.09, 0.022]);
    for (const h of [0.185, 0.932, height - 0.19]) {
      door.put(bevel, m.dark, [side * (w / 2 - 0.015), h, f - 0.005], [0.026, 0.059, 0.01]);
    }
  }
  const placard = m.make('incendie', 190, 232, (c, w, h) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#bf1926';
    c.fillRect(5, 5, w - 10, h - 10);
    c.fillStyle = '#fff';
    c.fillRect(48, 77, 65, 91);
    c.beginPath();
    c.arc(80, 76, 32, Math.PI, 2 * Math.PI);
    c.fill();
    c.fillRect(74, 25, 13, 36);
    c.fillRect(62, 24, 61, 11);
    c.strokeStyle = '#fff';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(62, 35);
    c.lineTo(30, 56);
    c.lineTo(30, 111);
    c.stroke();
    c.beginPath();
    c.moveTo(133, 169);
    c.quadraticCurveTo(182, 145, 143, 71);
    c.quadraticCurveTo(144, 98, 126, 118);
    c.fill();
    c.textAlign = 'center';
    c.font = 'bold 22px Arial';
    c.fillText('EXTINCTEUR', 95, 207);
  });
  // Safety pictogram, no real service or technical data.
  model.part('emporter-signe-feu').put(plane, placard, [-0.107, height - 0.12, f], [0.137, 0.164, 1]);
}

export function extinguisher(model, m, { d }) {
  const red = 0xd6192d;
  const unit = model.part('emporter-bouteille-feu').child([-0.014, 0.289, -0.01]);
  unit.put(
    lathe(
      [
        [0, 0],
        [0.068, 0],
        [0.079, 0.014],
        [0.082, 0.04],
        [0.082, 0.5],
        [0.08, 0.54],
        [0.074, 0.564],
        [0.057, 0.585],
        [0.028, 0.606],
        [0.024, 0.618],
        [0, 0.618],
      ],
      36,
    ),
    m.polymer,
    [0, 0, 0],
    undefined,
    undefined,
    red,
  );
  for (const y of [0.041, 0.16, 0.456]) unit.put(hoop, m.polymer, [0, y, 0], [0.082, 0.082, 0.082], flat, 0xab0c1a);
  const print = m.make(
    'feu',
    360,
    632,
    (c, w, h) => {
      c.fillStyle = '#ce1a25';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff';
      c.font = 'bold 39px Arial';
      c.fillText('EXTINCTEUR', 22, 61);
      c.fillRect(16, 80, 330, 3);
      c.font = 'bold 24px Arial';
      c.fillText('Contrôle', 23, 126);
      for (let i = 0; i < 3; i++) {
        const y = 157 + 109 * i;
        c.strokeStyle = '#fff';
        c.lineWidth = 4;
        c.strokeRect(22, y, 76, 79);
        c.font = 'bold 50px Arial';
        c.fillText(i + 1, 43, y + 56);
        for (let j = 0; j < 4; j++) c.fillRect(127, y + 7 + j * 17, 190 - ((i + j) % 3) * 19, 5);
      }
      c.fillRect(16, 514, 330, 4);
      c.font = 'bold 33px Arial';
      c.fillText('Manor Food', 22, 579);
    },
    { emissiveIntensity: 0.21 },
  );
  unit.put(new CylinderGeometry(0.083, 0.083, 0.219, 25, 1, true, -0.88, 1.76), print, [0, 0.313, 0]);
  unit.put(cylinder, m.trim, [0, 0.631, 0], [0.027, 0.049, 0.027]);
  unit.put(cylinder, m.polymer, [0, 0.611, 0], [0.029, 0.015, 0.029], undefined, 0xd9af5d);
  unit.put(soft, m.dark, [0.046, 0.66, 0], [0.148, 0.018, 0.026], [0, 0, 0.225]);
  unit.put(soft, m.dark, [0.053, 0.632, 0.012], [0.131, 0.015, 0.028], [0, 0, -0.18]);
  disc(unit, m.trim, -0.013, 0.632, 0.02, 0.021, 0.025);
  disc(unit, m.cream, -0.013, 0.632, 0.034, 0.015, 0.006);
  unit.box(m.dark, [-0.015, 0.636, 0.038], [0.003, 0.015, 0.002], [0, 0, 0.44]);
  line(
    unit,
    m.dark,
    0.011,
    [
      [-0.019, 0.642, -0.007],
      [-0.078, 0.666, 0.024],
      [-0.097, 0.55, 0.029],
      [-0.097, 0.263, 0.034],
      [-0.085, 0.168, 0.032],
      [-0.09, 0.113, 0.034],
    ],
    42,
  );
  unit.rod(m.dark, [-0.09, 0.198, 0.034], [-0.09, 0.097, 0.034], 0.018);
  model.box(m.etched, [0, 0.279, -0.033], [0.177, 0.02, 0.204]);
  model.box(m.etched, [0, 0.551, -d / 2 + 0.009], [0.144, 0.525, 0.018]);
  model.box(m.trim, [0, 0.581, -0.111], [0.134, 0.063, 0.048]);
  fasteners(model, m, 0, 0.665, -0.134, 0.082, 0.246, 0.004);
}

function ladder(root, m) {
  const step = root.part('emporter-escabeau');
  for (const s of [-1, 1]) {
    const x = s * 0.138;
    for (const j of [-1, 1]) {
      step.rod(m.cream, [x, 0.013, j * 0.045], [x, 0.643, j * 0.013], 0.013);
      step.put(cylinder, m.dark, [x, 0.021, j * 0.045], [0.016, 0.042, 0.016]);
    }
    disc(step, m.trim, x, 0.609, 0.031, 0.026, 0.009);
  }
  for (const y of [0.236, 0.522]) {
    step.put(bevel, m.cream, [0, y, 0.025], [0.248, 0.196, 0.029]);
    step.put(bevel, m.dark, [0, y, 0.041], [0.225, 0.175, 0.009]);
    for (let j = 0; j < 9; j++) step.box(m.etched, [0, y - 0.07 + 0.017 * j, 0.046], [0.209, 0.003, 0.002]);
  }
  line(
    step,
    m.dark,
    0.016,
    [
      [-0.138, 0.59, 0.003],
      [-0.14, 0.758, 0.003],
      [-0.112, 0.812, 0.003],
      [0, 0.833, 0.003],
      [0.112, 0.812, 0.003],
      [0.14, 0.758, 0.003],
      [0.138, 0.59, 0.003],
    ],
    30,
    9,
  );
}

// A 420 mm pocket exists between the cupboard and the washer. This kit
// belongs to the washer fixture and has its own narrow set of obstacles.
export function utilityCorner(model, m) {
  const group = model.part('emporter-rangement').child([-0.587, 0, 0]);
  const box = group.part('emporter-stockage-plonge');
  crate(box, m, 0, 0, -0.119, 0.343, 0.244, 0.42, true);
  box.put(bevel, m.cream, [0, 0.124, -0.113], [0.305, 0.221, 0.38]);
  box.put(bevel, m.polymer, [0, 0.253, -0.119], [0.355, 0.018, 0.43], undefined, 0x6194ac);
  crate(box, m, 0, 0.262, -0.116, 0.356, 0.132, 0.411, true);
  for (let i = 0; i < 2; i++) carton(box, m, 0.008, 0.394 + 0.203 * i, -0.146, 0.291, 0.203, 0.31, i === 1);
  ladder(group.child([0.005, 0, 0.207], [0, -0.082, 0]), m);
  const bin = group.part('emporter-poubelle-grise').child([0.161, 0, 0.497]);
  bin.put(soft, m.etched, [0, 0.161, 0], [0.217, 0.322, 0.204]);
  bin.put(soft, m.dark, [0, 0.317, 0], [0.226, 0.032, 0.217]);
  bin.put(soft, m.inox, [0, 0.327, 0], [0.217, 0.024, 0.211]);
  bin.box(m.trim, [0, 0.285, 0.105], [0.079, 0.016, 0.014]);
  const brush = group.part('emporter-brosse');
  brush.put(bevel, m.wood, [-0.113, 0.032, 0.313], [0.152, 0.036, 0.042]);
  brush.rod(m.trim, [-0.178, 0.04, 0.31], [-0.178, 0.874, 0.131], 0.011);
  brush.rod(m.dark, [-0.178, 0.874, 0.131], [-0.158, 0.991, 0.103], 0.015);
  brush.rod(m.trim, [-0.158, 0.991, 0.103], [-0.147, 1.184, 0.066], 0.011);
  for (let j = 0; j < 12; j++) brush.box(m.dark, [j * 0.011 - 0.17, 0.009, 0.313], [0.01, 0.018, 0.035]);
  const leaves = brush.child([-0.147, 1.182, 0.068]);
  for (let i = 0; i < 11; i++) {
    leaves.put(
      ball,
      m.polymer,
      [0.019 * Math.cos(i), 0.038 + 0.011 * Math.sin(i * 3), 0.017 * Math.sin(i)],
      [0.012, 0.055, 0.009],
      [0.27 * Math.sin(i * 3), 0, 0.47 * Math.cos(i)],
      i % 2 ? 0x698446 : 0x7b9658,
    );
  }
}

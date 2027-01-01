import { cylinder } from '../../../model.js';
import { bevel, caster, disc, fasteners, line, power, shadow, soft } from './tools.js';
import { crate, cups } from './storage.js';

function grill(root, m) {
  const contact = root.part('emporter-gril-contact').child([-0.349, 0.906, 0.011]);
  shadow(contact, m, 0, 0, 0, 0.55, 0.48);
  for (const x of [-0.17, 0.17])
    for (const z of [-0.152, 0.152]) {
      contact.put(cylinder, m.dark, [x, 0.013, z], [0.023, 0.026, 0.023]);
    }
  contact.put(bevel, m.inox, [0, 0.059, 0], [0.438, 0.071, 0.434]);
  contact.put(bevel, m.dark, [0, 0.098, -0.025], [0.413, 0.023, 0.358]);
  contact.put(bevel, m.dark, [0, 0.133, -0.029], [0.417, 0.035, 0.354], [0.033, 0, 0]);
  contact.put(bevel, m.polished, [0, 0.168, -0.029], [0.438, 0.066, 0.358], [0.033, 0, 0]);
  contact.rod(m.etched, [-0.214, 0.135, -0.214], [0.214, 0.135, -0.214], 0.019);
  for (const sign of [-1, 1]) {
    contact.box(m.inox, [0.16 * sign, 0.115, -0.202], [0.044, 0.139, 0.027]);
    contact.rod(m.trim, [0.175 * sign, 0.151, -0.099], [0.175 * sign, 0.166, 0.196], 0.007);
    disc(contact, m.trim, sign * 0.111, 0.163, 0.152, 0.023, 0.008);
    disc(contact, m.dark, sign * 0.111, 0.163, 0.162, 0.018, 0.017);
    contact.put(soft, m.dark, [sign * 0.111, 0.163, 0.174], [0.014, 0.041, 0.014], [0, 0, sign * 0.42]);
    for (let i = 0; i < 5; i++) contact.box(m.dark, [sign * 0.218, 0.156, -0.141 + i * 0.031], [0.004, 0.004, 0.021]);
  }
  disc(contact, m.polymer, 0.151, 0.062, 0.219, 0.021, 0.019, 0x244977);
  disc(contact, m.polymer, -0.027, 0.163, 0.153, 0.007, 0.009, 0xad2c24);
  disc(contact, m.polymer, 0.027, 0.163, 0.153, 0.007, 0.009, 0x499d5a);
  contact.rod(m.dark, [-0.204, 0.168, 0.196], [0.204, 0.168, 0.196], 0.012);
  fasteners(contact, m, 0, 0.059, 0.218, 0.408, 0.048);
  const cable = root.part('emporter-fil-plancha');
  power(cable, m, -0.011, 1.077, -0.311, true);
  power(cable, m, -0.111, 1.077, -0.311);
  line(
    cable,
    m.dark,
    0.005,
    [
      [-0.138, 1.021, -0.121],
      [-0.076, 1.019, -0.109],
      [-0.018, 0.969, -0.127],
      [0.018, 0.915, -0.063],
      [-0.053, 0.913, -0.006],
      [-0.107, 0.914, -0.054],
      [-0.062, 0.914, -0.148],
      [0.019, 0.918, -0.132],
      [0.068, 0.939, -0.094],
      [0.099, 0.977, -0.143],
      [0.05, 1.05, -0.185],
      [-0.011, 1.077, -0.217],
    ],
    64,
  );
}

export function pressTable(root, m, { w, d }) {
  const base = root.part('emporter-table-entree');
  const top = 0.906;
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const x = s * (w / 2 - 0.032),
        z = t * (d / 2 - 0.041);
      base.box(m.inox, [x, 0.45, z], [0.042, 0.829, 0.042]);
      base.put(cylinder, m.dark, [x, 0.018, z], [0.023, 0.036, 0.023]);
    }
  base.put(bevel, m.inox, [0, top - 0.023, 0], [w, 0.046, d]);
  base.box(m.trim, [0, 0.865, d / 2 - 0.015], [w - 0.006, 0.012, 0.028]);
  base.box(m.trim, [0, 0.917, -d / 2 + 0.006], [w, 0.022, 0.012]);
  const drawers = base.child([w / 2 - 0.257, 0, -0.011]);
  drawers.box(m.etched, [0, 0.476, -0.022], [0.428, 0.746, 0.499]);
  for (let i = 0; i < 3; i++) {
    const door = drawers.part('emporter-tiroir-entree').child([0, 0.234 + i * 0.247, 0.256]);
    door.put(bevel, m.inox, [0, 0, 0], [0.439, 0.24, 0.042]);
    door.box(m.dark, [0, 0.098, 0.021], [0.425, 0.024, 0.003]);
    door.put(bevel, m.polished, [0, 0.088, 0.033], [0.413, 0.016, 0.03]);
  }
  const trolley = base.part('emporter-plateau-blanc').child([-0.246, 0, 0]);
  for (const s of [-1, 1]) for (const t of [-1, 1]) caster(trolley, m, s * 0.327, t * 0.185, 0.036, 0.32 * s * t);
  trolley.box(m.polymer, [0, 0.1, 0], [0.735, 0.02, 0.44], undefined, 0xa52933);
  trolley.put(bevel, m.polymer, [0, 0.126, 0], [0.786, 0.032, 0.497], undefined, 0xe8e7db);
  for (const i of [0, 1, 2]) {
    const h = i === 1 ? 0.139 : 0.213;
    const y = [0.142, 0.355, 0.494][i];
    const bin = trolley.part('emporter-caisse-pliante').child([0.187, y, 0.016], [0, i === 1 ? 0.019 : -0.009, 0]);
    crate(bin, m, 0, 0, 0, 0.37, h, 0.433);
    for (const s of [-1, 1]) {
      bin.put(bevel, m.dark, [0, h * 0.44, s * 0.208], [0.333, h * 0.64, 0.006]);
      for (let j = -2; j <= 2; j++)
        bin.box(m.dark, [j * 0.058, h * 0.352, s * 0.219], [0.005, h * 0.41, 0.009], [0, 0, j * 0.14]);
    }
  }
  for (const [x, z, n] of [
    [-0.292, 0.117, 21],
    [-0.103, 0.12, 34],
    [-0.229, -0.09, 31],
    [-0.117, -0.077, 19],
  ]) {
    cups(trolley.part('emporter-gobelets'), m, x, 0.142, z, n);
  }
  trolley.part('emporter-boite-entree').box(m.etched, [-0.243, 0.2415, -0.184], [0.221, 0.199, 0.068]);
  grill(root, m);
}

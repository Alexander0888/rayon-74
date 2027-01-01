import { cylinder, plane } from '../../../model.js';
import { bevel, disc, line, power, shadow, soft } from './tools.js';

// Local, static displays. No product database, live prices or operator ID.
function keyboard(c, w, h) {
  c.fillStyle = '#c6d7dc';
  c.fillRect(0, 0, w, h);
  function text(t, x, y, size, fill = '#233f51', bold = false) {
    c.fillStyle = fill;
    c.font = (bold ? 'bold ' : '') + size + 'px Arial';
    c.fillText(t, x, y);
  }
  c.fillStyle = '#ecf7f8';
  c.fillRect(0, 0, w, 129);
  for (const [x, name, value, unit] of [
    [16, 'Tare', '0.000', 'kg'],
    [267, 'Poids net', '0.000', 'kg'],
    [517, 'Prix au kg', '0.00', 'CHF/kg'],
    [786, 'Total', '0.00', 'CHF'],
  ]) {
    text(name, x, 26, 17);
    text(value, x + 14, 84, 48, '#223c4e', true);
    text(unit, x + 152, 84, 18);
    c.fillStyle = '#a4c6cb';
    c.fillRect(x - 8, 8, 2, 101);
  }
  text('METTLER TOLEDO', 15, 154, 19, '#154773', true);
  text('Vente au détail', 297, 154, 19);
  c.fillStyle = '#f8fbf8';
  c.fillRect(10, 174, 241, 299);
  for (let i = 0; i < 9; i++) {
    c.fillStyle = i % 2 ? '#f4f6f6' : '#e4eeef';
    c.fillRect(10, 175 + i * 32, 240, 32);
  }
  text('Article', 22, 196, 17);
  const keys = [
    'Salades',
    'Fruits coupés',
    'Légumes',
    'Sandwichs',
    'Soupes',
    'Jus frais',
    'Rôtisserie',
    'Menus',
    'Garnitures',
    'Pâtes',
    'Volaille',
    'Desserts',
    'Herbes',
    'Pains',
    'Boissons',
    'Promotions',
  ];
  for (let i = 0; i < keys.length; i++) {
    const x = 266 + (i % 4) * 146,
      y = 173 + Math.floor(i / 4) * 75;
    c.fillStyle = i % 3 === 0 ? '#91ddd2' : '#abe9dc';
    c.fillRect(x, y, 142, 71);
    text(keys[i], x + 10, y + 40, 18, '#1f5959', i % 4 === 0);
  }
  for (const [i, t] of ['Tare', 'Zéro', 'Étiquette', 'Imprimer', 'Menu'].entries()) {
    c.fillStyle = ['#219cbb', '#1995aa', '#c15097', '#4fa4bb', '#d7d65b'][i];
    c.fillRect(855, 172 + i * 75, 158, 71);
    text(t, 875, 214 + i * 75, 20, '#143748', true);
  }
  for (let i = 0; i < 5; i++) {
    c.fillStyle = i < 2 ? '#ec998d' : '#eef4f0';
    c.fillRect(10 + i * 168, 479, 162, 61);
    text(['Annuler', 'Effacer', 'Recherche', 'Favoris', 'Articles'][i], 22 + i * 168, 515, 18);
  }
}

export function scaleDisplays(m) {
  const screen = m.make('ecran', 1024, 552, keyboard, { emissiveIntensity: 0.56 });
  const back = m.make(
    'client',
    768,
    277,
    (c, w, h) => {
      c.fillStyle = '#18232c';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#dfecea';
      c.font = 'bold 39px Arial';
      c.fillText('MANOR FOOD', 28, 63);
      c.font = '28px Arial';
      c.fillText('Bienvenue au rayon Take Away', 29, 120);
      c.fillStyle = '#9bc7be';
      c.font = 'bold 64px Arial';
      c.fillText('0.000 kg', 28, 229);
      c.fillText('0.00 CHF', 464, 229);
    },
    { emissiveIntensity: 0.53 },
  );
  const badge = m.make(
    'marque',
    640,
    52,
    (c, w, h) => {
      c.fillStyle = '#242529';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#e6e6e7';
      c.fillRect(10, 2, 5, 48);
      c.font = 'bold 41px Arial';
      c.fillText('METTLER TOLEDO', 38, 41);
    },
    { emissiveIntensity: 0.15 },
  );
  return { screen, back, badge };
}

export function weighingStation(root, m, art) {
  const base = root.part(root.partId + '-plateforme');
  shadow(base, m, -0.01, 0, 0.07, 0.446, 0.393);
  for (const x of [-0.14, 0.14])
    for (const z of [-0.069, 0.194]) {
      base.put(cylinder, m.dark, [x, 0.008, z], [0.016, 0.016, 0.016]);
    }
  base.put(bevel, m.dark, [-0.007, 0.033, 0.061], [0.364, 0.038, 0.315]);
  base.put(bevel, m.inox, [-0.007, 0.064, 0.061], [0.374, 0.026, 0.323]);
  base.put(bevel, m.trim, [-0.007, 0.076, 0.061], [0.371, 0.005, 0.322]);
  disc(base, m.polymer, 0, 0.041, 0.22, 0.003, 0.004, 0x00bf90);
  const pole = root.part(root.partId + '-colonne');
  shadow(pole, m, 0.086, 0, -0.171, 0.161, 0.151);
  pole.put(cylinder, m.dark, [0.086, 0.01, -0.173], [0.054, 0.02, 0.054]);
  pole.put(cylinder, m.enamel, [0.086, 0.236, -0.173], [0.022, 0.455, 0.022]);
  pole.put(cylinder, m.dark, [0.086, 0.036, -0.173], [0.03, 0.046, 0.03]);
  pole.put(bevel, m.dark, [0.03, 0.374, -0.179], [0.176, 0.083, 0.075]);
  pole.box(m.dark, [0.131, 0.214, -0.172], [0.081, 0.051, 0.056]);
  const face = root.part(root.partId + '-ecran').child([-0.005, 0.42, -0.124], [-0.123, 0, 0]);
  face.put(bevel, m.enamel, [0, 0, 0], [0.411, 0.242, 0.031]);
  face.put(plane, art.screen, [0, -0.004, 0.0157], [0.382, 0.205, 1]);
  face.put(plane, art.badge, [-0.108, 0.108, 0.0159], [0.103, 0.0084, 1]);
  const rear = root.part(root.partId + '-dos').child([0.011, 0.427, -0.222], [0.063, Math.PI, 0]);
  rear.put(bevel, m.dark, [0, 0, 0], [0.348, 0.172, 0.03]);
  rear.put(plane, art.back, [0, 0, 0.0157], [0.32, 0.123, 1]);
  for (const sign of [-1, 1]) {
    rear.put(bevel, m.enamel, [sign * 0.137, 0, -0.017], [0.024, 0.129, 0.017]);
    for (let j = 0; j < 7; j++) rear.box(m.etched, [sign * 0.137, j * 0.011 - 0.033, -0.026], [0.015, 0.003, 0.002]);
  }
  const printer = root.part(root.partId + '-imprimante').child([0.164, 0.18, -0.162]);
  printer.put(soft, m.dark, [0, -0.037, 0], [0.084, 0.135, 0.148]);
  printer.put(bevel, m.enamel, [0, 0.027, 0.009], [0.087, 0.128, 0.124]);
  printer.box(m.etched, [0, 0.038, 0.073], [0.069, 0.005, 0.003]);
  printer.box(m.dark, [0, 0.012, 0.073], [0.074, 0.018, 0.003]);
  printer.put(bevel, m.cream, [0.001, 0.005, 0.082], [0.06, 0.003, 0.028], [0.23, 0, 0]);
  printer.put(cylinder, m.cream, [0, 0.084, 0.006], [0.027, 0.063, 0.027], [0, 0, Math.PI / 2]);
  disc(printer, m.polymer, -0.025, 0.068, 0.075, 0.004, 0.003, 0x51dcad);
  const cable = root.part(root.partId + '-cable');
  line(
    cable,
    m.dark,
    0.0055,
    [
      [0.105, 0.176, -0.17],
      [0.149, 0.12, -0.213],
      [0.179, 0.028, -0.202],
      [0.135, 0.007, -0.114],
      [0.053, 0.009, -0.111],
      [0.021, 0.008, -0.167],
      [0.082, 0.009, -0.238],
      [0.172, 0.014, -0.217],
      [0.155, 0.012, -0.148],
      [0.054, 0.018, -0.146],
      [0.055, 0.058, -0.092],
    ],
    47,
  );
  power(cable, m, -0.159, 0.058, -0.309, true);
  line(
    cable,
    m.dark,
    0.0045,
    [
      [0.027, 0.034, -0.092],
      [-0.021, 0.021, -0.134],
      [-0.064, 0.007, -0.196],
      [-0.132, 0.022, -0.172],
      [-0.161, 0.041, -0.202],
      [-0.159, 0.058, -0.218],
    ],
    29,
  );
}

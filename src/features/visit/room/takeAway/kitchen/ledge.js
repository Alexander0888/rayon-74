import { ball, cylinder, lathe, plane } from '../../../model.js';
import { bevel, disc, flat, hoop, line, shadow, soft } from './tools.js';

function smallScale(part, m) {
  const base = part.part('emporter-pesee-appoint').child([0, 0.1144, 0], [-0.142, 0, 0]);
  base.put(soft, m.dark, [0, 0, 0], [0.164, 0.229, 0.022]);
  base.put(bevel, m.inox, [0, 0.025, 0.014], [0.148, 0.167, 0.009]);
  for (const i of [-1, 1]) disc(base, m.trim, i * 0.055, -0.083, 0.012, 0.012, 0.003);
  base.box(m.enamel, [0, -0.083, 0.014], [0.067, 0.029, 0.006]);
  base.put(plane, m.etched, [0.001, -0.083, 0.0171], [0.051, 0.019, 1]);
}

function cartonArt(m, size) {
  const top = m.make('gants-' + size, 512, 276, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 460, 241);
    grad.addColorStop(0, '#124596');
    grad.addColorStop(0.5, '#147dd0');
    grad.addColorStop(1, '#213c88');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#e2f3fc';
    c.font = 'bold 35px Arial';
    c.fillText('GANTS', 21, 50);
    c.fillStyle = '#76c8f1';
    c.fillText('NITRILE', 160, 50);
    c.fillStyle = '#192638';
    c.beginPath();
    c.ellipse(255, 145, 133, 57, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff';
    c.font = 'bold 31px Arial';
    c.fillText('100', 423, 239);
    c.font = '20px Arial';
    c.fillText('Non poudrés', 27, 247);
    c.beginPath();
    c.arc(445, 61, 30, 0, 6.29);
    c.strokeStyle = '#f3fbfd';
    c.lineWidth = 3;
    c.stroke();
    c.font = 'bold 30px Arial';
    c.fillText(size, size === 'XL' ? 424 : 435, 71);
  });
  const side = m.make('gants-face-' + size, 640, 166, (c, w, h) => {
    c.fillStyle = '#1853a6';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#d7e6fb';
    c.fillRect(0, 137, w, 29);
    c.fillStyle = '#fbfbfc';
    c.font = 'bold 46px Arial';
    c.fillText('GANTS', 20, 65);
    c.fillStyle = '#6fc1fa';
    c.fillText('NITRILE', 200, 65);
    c.fillStyle = '#fff';
    c.font = '26px Arial';
    c.fillText('Usage unique', 23, 109);
    c.font = 'bold 49px Arial';
    c.fillText(size, 438, 89);
    c.fillText('100', 525, 89);
  });
  return { top, side };
}

function gloves(root, m, size, turn, id = 'emporter-gants') {
  const art = cartonArt(m, size);
  const box = root.part(id).child([0, 0, 0], [0, turn, 0]);
  shadow(box, m, 0, 0, 0, 0.24, 0.134);
  box.put(bevel, m.polymer, [0, 0.032, 0], [0.222, 0.064, 0.116], undefined, 0x1950a2);
  box.put(plane, art.top, [0, 0.0642, 0], [0.215, 0.114, 1], flat);
  box.put(plane, art.side, [0, 0.032, 0.0582], [0.214, 0.061, 1]);
  box.put(ball, m.polymer, [0, 0.0644, 0], [0.047, 0.006, 0.02], undefined, 0xefece8);
  for (let i = 0; i < 4; i++) {
    box.put(
      soft,
      m.cream,
      [0.012 * i - 0.028, 0.069 + 0.002 * Math.cos(i), 0.012],
      [0.014, 0.009, 0.029 + 0.006 * i],
      [0.19, 0.23 * i - 0.38, i * 0.13],
    );
  }
}

function labels(root, m, n) {
  const roll = root.part('emporter-rouleau-etiquettes');
  const ring = lathe(
    [
      [0.026, 0],
      [0.051, 0],
      [0.051, 0.034],
      [0.026, 0.034],
      [0.026, 0],
    ],
    22,
  );
  for (let i = 0; i < n; i++) {
    const reel = roll.child([0, i * 0.034, 0], [0, 0.4 * i, 0]);
    reel.put(ring, m.polymer, [0, 0, 0], undefined, undefined, 0xf1dcac);
    for (let j = 0; j < 9; j++) {
      const tag = reel.child([0, 0.016, 0], [0, (Math.PI * 2 * j) / 9, 0]);
      tag.put(bevel, m.polymer, [0, 0, 0.05], [0.031, 0.024, 0.004], undefined, 0xb6ce59);
      disc(tag, m.dark, 0.011, 0, 0.052, 0.008, 0.001);
    }
  }
  roll.put(bevel, m.polymer, [0.016, 0.017, 0.055], [0.075, 0.024, 0.001], [0, 0.66, 0.067], 0xa5c552);
}

function pens(root, m) {
  const desk = root.part('emporter-stylos');
  desk.put(
    lathe(
      [
        [0, 0],
        [0.039, 0],
        [0.04, 0.071],
        [0.039, 0.074],
        [0.037, 0.074],
        [0.036, 0.004],
        [0, 0.004],
      ],
      24,
    ),
    m.pane,
    [0, 0, 0],
  );
  for (const [i, col] of [0x225a99, 0xee8c34, 0x313032, 0x2a3eae, 0xa02334, 0xeeeeea].entries()) {
    const pen = desk.child(
      [0.01 * Math.cos(i * 2), 0.005, 0.013 * Math.sin(i * 2)],
      [0.23 * Math.cos(i * 2), 0, 0.246 * Math.sin(i * 2)],
    );
    const h = i % 2 ? 0.144 : 0.119;
    pen.put(cylinder, m.polymer, [0, h / 2, 0], [0.005, h, 0.005], undefined, i % 2 ? col : 0xe7e3de);
    pen.put(cylinder, m.polymer, [0, h - 0.009, 0], [0.006, 0.029, 0.006], undefined, col);
    pen.box(m.trim, [0.006, h - 0.018, 0], [0.003, 0.026, 0.003]);
  }
  desk.put(hoop, m.inox, [0, 0.073, 0], [0.04, 0.04, 0.04], flat);
}

function cards(root, m) {
  const tray = root.part('emporter-pinces-prix');
  tray.box(m.polymer, [0, 0.003, 0], [0.179, 0.006, 0.115], undefined, 0xc49363);
  for (const i of [-1, 1]) {
    tray.box(m.polymer, [0, 0.024, i * 0.055], [0.178, 0.049, 0.005], undefined, 0xae7c4c);
    tray.box(m.polymer, [i * 0.086, 0.024, 0], [0.006, 0.049, 0.105], undefined, 0xe2b582);
  }
  for (let i = 0; i < 5; i++) {
    const card = tray.child([0.005 * Math.cos(i), 0.008, -0.033 + i * 0.013], [-0.24 + i * 0.07, 0.035 * i, 0]);
    card.put(bevel, i === 2 ? m.wood : m.dark, [0, 0.045, 0], [0.134, 0.087, 0.006]);
    card.box(m.etched, [0.021, 0.061, 0.004], [0.068, 0.003, 0.001]);
    card.put(soft, m.enamel, [-0.035, 0.079, 0.007], [0.019, 0.041, 0.012]);
    line(card, m.trim, 0.0015, [
      [-0.044, 0.083, 0.012],
      [-0.044, 0.11, 0.016],
      [-0.026, 0.11, 0.016],
      [-0.026, 0.083, 0.012],
    ]);
  }
}

// u is measured along the same front as the two scales. All the small
// objects between them rest on the back ledge, leaving the steel strip free.
export function supplies(deck, m, { u, depth }) {
  const at = (pos, d = 1.06) => deck.child([u - pos, 0.11, d - depth]);
  smallScale(at(3.21, 1.027), m);
  gloves(at(2.948), m, 'M', -0.014);
  gloves(at(2.716), m, 'L', 0.029);
  // A spare single box stands by the film dispenser at the other scale.
  gloves(at(1.429), m, 'XL', 0.013, 'emporter-reserve-gants');
  pens(at(2.368), m);
  labels(at(2.239), m, 3);
  cards(at(2.041), m);
  const sign = at(2.51);
  sign.put(bevel, m.dark, [0, 0.003, 0], [0.149, 0.006, 0.103], [0, 0.081, 0]);
  sign.box(m.polymer, [-0.038, 0.006, 0.003], [0.016, 0.001, 0.088], [0, 0.081, 0], 0xbad36d);
  for (let i = 0; i < 3; i++)
    sign.box(m.cream, [0.009, 0.0064, i * 0.018 - 0.021], [0.056 - i * 0.009, 0.001, 0.002], [0, 0.087, 0]);
  const small = at(4.236);
  small.put(bevel, m.cream, [0, 0.008, 0], [0.094, 0.016, 0.119]);
  small.put(bevel, m.inox, [-0.009, 0.018, 0], [0.072, 0.005, 0.11]);
  small.box(m.etched, [0.035, 0.017, 0], [0.012, 0.003, 0.041]);
  for (const pos of [4.53, 4.428]) {
    const roll = at(pos);
    roll.put(
      lathe(
        [
          [0.018, 0],
          [0.047, 0],
          [0.047, 0.097],
          [0.018, 0.097],
          [0.018, 0],
        ],
        24,
      ),
      m.cream,
      [0, 0, 0],
    );
  }
}

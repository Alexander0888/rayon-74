import { ball, cylinder, lathe, plane, tau, tubes } from '../../../model.js';
import { across, bevel, line, shadow, soft } from './tools.js';

function bottles(ledge, m) {
  const label = m.make('gourde', 224, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2ccecb');
    g.addColorStop(0.47, '#198bad');
    g.addColorStop(1, '#224578');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#d2f6fc';
    c.font = 'bold 16px Arial';
    for (let i = 0; i < 6; i++) {
      c.fillText(8 + i * 2 + ' h', 96, 100 + i * 68);
      c.fillRect(52, 95 + i * 68, 32, 3);
    }
  });
  const flask = ledge.part('emporter-gourde').child([-0.067, 0, 0]);
  shadow(flask, m, 0, 0, 0, 0.11, 0.11);
  flask.put(cylinder, label, [0, 0.105, 0], [0.047, 0.21, 0.047], [0, Math.PI - 0.176, 0]);
  flask.put(cylinder, m.polymer, [0, 0.216, 0], [0.048, 0.028, 0.048], undefined, 0x183d82);
  line(
    flask,
    m.polymer,
    0.006,
    [
      [-0.032, 0.222, 0],
      [-0.026, 0.25, 0],
      [0.028, 0.24, 0],
      [0.034, 0.22, 0],
    ],
    15,
  );
  const orange = ledge.part('emporter-jus-atelier').child([0.203, 0, 0]);
  shadow(orange, m, 0, 0, 0, 0.11, 0.11);
  const silhouette = lathe(
    [
      [0.001, 0],
      [0.034, 0],
      [0.042, 0.006],
      [0.043, 0.016],
      [0.043, 0.151],
      [0.041, 0.162],
      [0.023, 0.197],
      [0.021, 0.216],
      [0.017, 0.222],
    ],
    32,
  );
  orange.put(silhouette, m.polymer, [0, 0, 0], undefined, undefined, 0xe5ae34);
  orange.put(silhouette, m.pane, [0, 0.001, 0], [1.035, 1, 1.035]);
  orange.put(cylinder, m.trim, [0, 0.218, 0], [0.024, 0.018, 0.024], undefined, 0xd8c077);
  orange.put(cylinder, m.polymer, [0, 0.052, 0], [0.044, 0.011, 0.044], undefined, 0x80a733);
  const juice = m.make('jus-atelier', 320, 114, (c, w, h) => {
    c.fillStyle = '#fcf4dd';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#164638';
    c.font = 'italic bold 39px Georgia';
    c.fillText('Orange', 82, 70);
  });
  orange.put(cylinder, juice, [0, 0.082, 0], [0.044, 0.049, 0.044], [0, Math.PI, 0]);
}

function film(root, m) {
  const dispenser = root.part('emporter-derouleur').child([0, 0, -0.207]);
  shadow(dispenser, m, 0, 0, 0, 0.441, 0.199);
  dispenser.put(bevel, m.polymer, [0, 0.018, 0], [0.394, 0.036, 0.172], undefined, 0xddd8c9);
  dispenser.put(cylinder, m.polymer, [0, 0.066, -0.004], [0.039, 0.361, 0.039], across, 0xe9b960);
  dispenser.put(cylinder, m.pane, [0, 0.066, -0.004], [0.041, 0.36, 0.041], across);
  for (const s of [-1, 1]) {
    const x = s * 0.19;
    dispenser.put(soft, m.cream, [x, 0.061, -0.013], [0.012, 0.091, 0.136]);
    dispenser.put(cylinder, m.etched, [x, 0.068, -0.004], [0.018, 0.018, 0.018], across);
    dispenser.put(cylinder, m.dark, [s * 0.209, 0.097, 0.084], [0.011, 0.065, 0.011], across);
  }
  dispenser.box(m.inox, [0, 0.05, 0.079], [0.379, 0.051, 0.013]);
  dispenser.rod(m.polished, [-0.194, 0.097, 0.084], [0.194, 0.097, 0.084], 0.007);
  for (const side of [-1, 1]) {
    const strand = Array.from({ length: 155 }, (_, i) => {
      const t = i / 154,
        a = t * tau * 31;
      return [
        0.38 * t - 0.19,
        0.103 - 0.012 * Math.sin(Math.PI * t) + side * 0.0011 * Math.cos(a),
        -0.061 + side * 0.0011 * Math.sin(a),
      ];
    });
    const color = side > 0 ? 0xc85251 : 0xe4d7bf;
    dispenser.put(tubes([strand], 0.0012, 4), m.polymer, [0, 0, 0], undefined, undefined, color);
  }
  dispenser.put(plane, m.pane, [0, 0.102, 0.041], [0.359, 0.094, 1], [-1.443, 0, 0]);
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.034;
    dispenser.rod(m.pane, [x, 0.108, -0.008], [x + 0.01, 0.098, 0.083], 0.0007);
  }
  const print = m.make('film', 448, 60, (c, w, h) => {
    c.fillStyle = '#e6ddd4';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#a93f36';
    c.font = 'bold 39px Georgia';
    c.fillText('Film alimentaire', 66, 43);
  });
  dispenser.put(plane, print, [0, 0.025, 0.087], [0.139, 0.017, 1]);
}

function laptop(root, m) {
  const mac = root.part('emporter-portable').child([0.009, 0, 0.132], [0, -0.043, 0]);
  shadow(mac, m, 0, 0, 0, 0.372, 0.256);
  for (const s of [-1, 1])
    for (const t of [-1, 1]) mac.put(cylinder, m.dark, [s * 0.133, 0.0015, t * 0.088], [0.009, 0.003, 0.009]);
  mac.put(soft, m.trim, [0, 0.01, 0], [0.319, 0.014, 0.219]);
  mac.box(m.dark, [0, 0.017, 0], [0.314, 0.002, 0.214]);
  mac.put(bevel, m.inox, [0, 0.021, 0], [0.319, 0.006, 0.219]);
  mac.put(soft, m.etched, [0, 0.016, 0.109], [0.063, 0.002, 0.002]);
  mac.put(ball, m.dark, [0, 0.0241, 0], [0.012, 0.0008, 0.012]);
  mac.put(ball, m.dark, [0.007, 0.0241, 0.015], [0.003, 0.0007, 0.005], [0, 0.67, 0]);
  mac.put(bevel, m.dark, [-0.168, 0.011, -0.058], [0.019, 0.007, 0.016]);
  line(
    mac.part('emporter-cordon-portable'),
    m.dark,
    0.0022,
    [
      [-0.172, 0.011, -0.058],
      [-0.21, 0.009, -0.063],
      [-0.225, 0.008, -0.136],
      [-0.23, 0.03, -0.207],
      [-0.217, 0.116, -0.264],
      [-0.116, 0.114, -0.316],
      [0.117, 0.112, -0.333],
      [0.214, 0.121, -0.345],
      [0.263, 0.153, -0.363],
    ],
    48,
  );
}

function powerBlocks(deck, m) {
  const block = deck.part('emporter-alimentations');
  for (const [i, x] of [0, 0.061, -0.048].entries()) {
    const wire = block.child([x, 0, 0.027 * i], [0, 0.161 * i - 0.32, 0]);
    wire.put(bevel, m.dark, [0, 0.024, 0], [0.045, 0.048, 0.092]);
    wire.put(soft, m.enamel, [0, 0.049, 0.007], [0.032, 0.012, 0.048]);
    const points = Array.from({ length: 80 }, (_, j) => {
      const a = (j * tau) / 29;
      return [0.062 * Math.sin(a), 0.013 + 0.00056 * j, 0.079 * Math.cos(a)];
    });
    line(wire, m.dark, 0.0037, [[0, 0.028, 0.046], ...points, [0.003, 0.096, -0.039], [0, 0.119, -0.077]]);
  }
  block.put(bevel, m.enamel, [0, 0.124, -0.077], [0.18, 0.027, 0.176]);
  for (const side of [-1, 1]) block.box(m.etched, [side * 0.082, 0.056, -0.096], [0.013, 0.112, 0.037]);
  block.put(soft, m.cream, [0.014, 0.175, -0.078], [0.053, 0.076, 0.069]);
  const dock = block.child([-0.05, 0.138, -0.076], [0, -0.13, 0]);
  dock.put(soft, m.dark, [0, 0.018, 0], [0.087, 0.035, 0.121]);
  dock.put(soft, m.enamel, [0, 0.071, -0.018], [0.065, 0.129, 0.029], [-0.069, 0, 0]);
  dock.put(bevel, m.etched, [0, 0.08, -0.001], [0.049, 0.056, 0.004], [-0.069, 0, 0]);
  dock.box(m.polymer, [0, 0.038, 0.027], [0.009, 0.004, 0.006], undefined, 0xc5372c);
}

export function wrapping(root, m) {
  film(root, m);
  laptop(root, m);
  bottles(root.child([0, 0.11, -0.391]), m);
  powerBlocks(root.child([0.291, 0, -0.207], [0, 0, 0], [0.53, 1, 0.85]), m);
}

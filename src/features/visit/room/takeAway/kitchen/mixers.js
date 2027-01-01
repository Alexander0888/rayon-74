import { LatheGeometry, TorusGeometry, Vector2 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cylinder, lathe, tau, tubes } from '../../../model.js';
import { bevel, disc, flat, hoop, line, shadow, soft } from './tools.js';

function plug(part, m, color, x, z, angle) {
  const p = part.child([x, 0.013, z], [0, angle, 0]);
  p.put(soft, m.polymer, [0, 0, 0], [0.04, 0.025, 0.052], undefined, color);
  p.put(bevel, m.polymer, [0, 0, 0.022], [0.044, 0.026, 0.009], undefined, color);
  p.put(cylinder, m.polymer, [0, 0, -0.034], [0.009, 0.02, 0.009], [Math.PI / 2, 0, 0], color);
  for (let i = 0; i < 4; i++)
    p.put(cylinder, m.polymer, [0, 0, -0.027 - 0.004 * i], [0.011, 0.002, 0.011], [Math.PI / 2, 0, 0], color);
  for (const [u, h] of [
    [-0.01, 0],
    [0.01, 0],
    [0, -0.008],
  ]) {
    p.rod(m.trim, [u, h, 0.025], [u, h, 0.044], 0.002);
  }
  shadow(p, m, 0, -0.013, 0.004, 0.061, 0.082);
}

export function blender(root, m) {
  const white = 0xece9e4;
  const base = root.part('emporter-socle-blender');
  shadow(base, m, 0, 0, 0.005, 0.217, 0.221);
  base.put(soft, m.etched, [0, 0.006, 0], [0.156, 0.012, 0.159]);
  base.put(soft, m.polymer, [0, 0.081, 0], [0.168, 0.146, 0.163], undefined, white);
  base.put(cylinder, m.cream, [0, 0.152, 0], [0.071, 0.025, 0.071]);
  for (const [z, r, mat] of [
    [0.082, 0.031, m.cream],
    [0.085, 0.026, m.trim],
    [0.092, 0.023, m.dark],
    [0.097, 0.019, m.etched],
  ]) {
    disc(base, mat, 0, 0.07, z, r, 0.009);
  }
  for (let i = -3; i <= 3; i++) {
    const t = i * 0.426;
    base.box(m.dark, [0.034 * Math.sin(t), 0.07 + 0.034 * Math.cos(t), 0.082], [0.0016, 0.003, 0.001], [0, 0, -t]);
  }
  const jug = root.part('emporter-bol-blender');
  jug.put(
    lathe(
      [
        [0.001, 0.163],
        [0.059, 0.163],
        [0.064, 0.171],
        [0.067, 0.205],
        [0.078, 0.36],
        [0.079, 0.38],
        [0.081, 0.383],
        [0.08, 0.386],
        [0.075, 0.386],
        [0.063, 0.201],
        [0.059, 0.176],
        [0.001, 0.176],
      ],
      36,
    ),
    m.pane,
    [0, 0, 0],
  );
  jug.put(hoop, m.pane, [0, 0.384, 0], [0.08, 0.08, 0.08], flat);
  for (let i = 0; i < 6; i++) {
    const rib = jug.child([0, 0, 0], [0, (i * tau) / 6 + 0.15, 0]);
    rib.rod(m.pane, [0, 0.192, 0.067], [0, 0.357, 0.078], 0.003);
  }
  for (let i = 0; i < 9; i++) {
    const rib = jug.child([0, 0.208 + i * 0.016, 0], [0, 0.524, 0]);
    rib.box(m.cream, [0, 0, 0.069 + i * 0.0012], [i % 2 ? 0.009 : 0.016, 0.001, 0.001]);
  }
  jug.put(cylinder, m.trim, [0, 0.207, 0], [0.012, 0.08, 0.012]);
  for (const s of [-1, 1])
    jug.put(bevel, m.trim, [0.022 * s, 0.192, 0], [0.046, 0.004, 0.018], [s * 0.24, 0, 0.165 * s]);
  const handle = jug.child([0, 0, 0], [0, -0.73, 0]);
  handle.put(soft, m.polymer, [0, 0.269, 0.109], [0.026, 0.191, 0.03], undefined, white);
  for (const s of [-1, 1])
    handle.put(soft, m.polymer, [0, 0.27 + s * 0.087, 0.089], [0.026, 0.023, 0.068], undefined, white);
  // The lid was laid diagonally with the low edge slid inside the jug.
  const lid = root.part('emporter-couvercle-blender').child([0.008, 0.389, -0.006], [0.063, 0, -0.296]);
  lid.put(cylinder, m.polymer, [0, 0, 0], [0.084, 0.013, 0.084], undefined, white);
  lid.put(cylinder, m.cream, [0, -0.012, 0], [0.069, 0.017, 0.069]);
  lid.put(cylinder, m.pack, [0, 0.012, 0], [0.053, 0.018, 0.053], undefined, 0xeae5dc);
  lid.put(cylinder, m.pane, [0, 0.024, 0], [0.035, 0.014, 0.035]);
  lid.put(bevel, m.cream, [-0.08, 0, 0], [0.029, 0.013, 0.026]);
  const cord = root.part('emporter-fiche-blanche');
  const path = [
    [0.056, 0.043, -0.052],
    [0.096, 0.011, -0.022],
    [0.113, 0.007, 0.091],
    [0.104, 0.006, 0.144],
    [0.004, 0.007, 0.156],
    [-0.047, 0.013, 0.143],
  ];
  line(cord, m.cream, 0.004, path, 32);
  plug(cord, m, white, -0.088, 0.143, -1.57);
}

function mixerBowl(part, m) {
  part.put(
    lathe(
      [
        [0.001, 0.042],
        [0.072, 0.042],
        [0.094, 0.052],
        [0.111, 0.067],
        [0.124, 0.095],
        [0.132, 0.188],
        [0.133, 0.223],
        [0.138, 0.225],
        [0.138, 0.23],
        [0.132, 0.232],
        [0.128, 0.222],
        [0.124, 0.134],
        [0.119, 0.097],
        [0.105, 0.073],
        [0.079, 0.058],
        [0.001, 0.056],
      ],
      48,
    ),
    m.polished,
    [0, 0, 0],
  );
  part.put(hoop, m.trim, [0, 0.229, 0], [0.134, 0.134, 0.134], flat);
  const wire = [];
  for (let i = 0; i < 9; i++) {
    const a = (tau * i) / 9;
    wire.push(
      Array.from({ length: 19 }, (_, j) => {
        const v = j / 18,
          r = 0.006 + 0.073 * Math.sin(Math.PI * v) ** 0.72;
        return [Math.sin(a + v * 0.6) * r, 0.241 - 0.168 * (v * v * (3 - 2 * v)), Math.cos(a + v * 0.6) * r];
      }),
    );
  }
  part.put(tubes(wire, 0.00175, 5), m.trim, [0, 0, 0]);
  part.put(cylinder, m.trim, [0, 0.261, 0], [0.013, 0.067, 0.013]);
  const guard = part.part('emporter-protection-robot');
  const start = 0.38,
    span = tau - 1.09;
  const surface = new LatheGeometry(
    [
      [0.139, 0.216],
      [0.144, 0.224],
      [0.144, 0.235],
      [0.133, 0.243],
      [0.053, 0.263],
    ].map(([r, y]) => new Vector2(r, y)),
    48,
    start,
    span,
  );
  guard.put(surface, m.pane, [0, 0, 0]);
  guard.put(new TorusGeometry(0.143, 0.003, 7, 42, span), m.pane, [0, 0.237, 0], undefined, [
    Math.PI / 2,
    0,
    Math.PI / 2 - start - span,
  ]);
  for (const a of [start, start + span]) {
    line(guard, m.pane, 0.003, [
      [Math.sin(a) * 0.144, 0.221, Math.cos(a) * 0.144],
      [Math.sin(a) * 0.144, 0.239, Math.cos(a) * 0.144],
      [Math.sin(a) * 0.051, 0.264, Math.cos(a) * 0.051],
    ]);
  }
}

export function mixer(root, m) {
  const base = root.part('emporter-socle-robot');
  shadow(base, m, 0, 0, 0, 0.336, 0.458);
  base.put(cylinder, m.dark, [0, 0.009, 0.069], [0.122, 0.018, 0.122]);
  base.put(soft, m.enamel, [0, 0.022, -0.044], [0.235, 0.041, 0.31]);
  base.put(cylinder, m.enamel, [0, 0.024, 0.069], [0.129, 0.035, 0.129]);
  base.put(cylinder, m.etched, [0, 0.041, 0.069], [0.095, 0.006, 0.095]);
  base.put(soft, m.enamel, [0, 0.191, -0.131], [0.158, 0.331, 0.141]);
  base.put(cylinder, m.dark, [0, 0.287, -0.134], [0.083, 0.026, 0.076]);
  for (const [x, r, metal] of [
    [0.081, 0.043, m.trim],
    [0.087, 0.04, m.dark],
    [0.096, 0.031, m.enamel],
  ]) {
    base.put(cylinder, metal, [x, 0.149, -0.145], [r, 0.014, r], [0, 0, Math.PI / 2]);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 0.54 - 0.48;
    base.box(
      m.cream,
      [0.096, 0.149 + 0.036 * Math.cos(a), -0.145 + 0.036 * Math.sin(a)],
      [0.004, 0.002, 0.002],
      [a, 0, 0],
    );
  }
  base.put(bevel, m.trim, [0.085, 0.223, -0.159], [0.021, 0.035, 0.018], [0.33, 0, 0]);
  const head = root.part('emporter-tete-robot');
  const capsule = new RoundedBoxGeometry(0.178, 0.151, 0.371, 4, 0.072);
  head.put(capsule, m.enamel, [0, 0.382, -0.017]);
  const trim = new RoundedBoxGeometry(0.181, 0.152, 0.373, 3, 0.072);
  head.put(trim, m.polished, [0, 0.382, -0.017], [1, 0.059, 1]);
  head.put(cylinder, m.enamel, [0, 0.308, 0.069], [0.084, 0.066, 0.084]);
  head.put(cylinder, m.pane, [0, 0.278, 0.069], [0.075, 0.014, 0.075]);
  head.put(cylinder, m.polished, [0, 0.271, 0.069], [0.033, 0.012, 0.033]);
  for (let i = 0; i < 7; i++) head.box(m.etched, [0, 0.358 + i * 0.006, -0.202], [0.051, 0.002, 0.005]);
  mixerBowl(root.part('emporter-bol-robot').child([0, 0, 0.069]), m);
  const cord = root.part('emporter-fiche-noire');
  line(
    cord,
    m.dark,
    0.004,
    [
      [0.013, 0.17, -0.198],
      [0.106, 0.09, -0.231],
      [0.129, 0.011, -0.154],
      [0.118, 0.008, -0.218],
      [-0.013, 0.032, -0.252],
      [-0.178, 0.067, -0.255],
      [-0.233, 0.019, -0.153],
      [-0.276, 0.009, -0.036],
      [-0.316, 0.014, 0.083],
      [-0.316, 0.013, 0.122],
    ],
    51,
  );
  plug(cord, m, 0x26252a, -0.316, 0.165, 0.07);
}

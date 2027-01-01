import { CatmullRomCurve3, ExtrudeGeometry, Shape, Vector3 } from 'three';
import { ball, cylinder, lathe, tau, tubes } from '../../../model.js';
import { bevel, caster, disc, fasteners, hoop, line, shadow, soft } from './tools.js';

const orange = 0xf7800a,
  lemon = 0xffa019;

function hopper(root, m) {
  const top = root.part('emporter-corbeille').child([0, 1.436, -0.006]);
  top.put(
    lathe(
      [
        [0.092, 0],
        [0.095, 0.023],
        [0.13, 0.035],
        [0.153, 0.155],
        [0.156, 0.159],
        [0.156, 0.164],
        [0.148, 0.164],
        [0.146, 0.154],
        [0.123, 0.039],
        [0.08, 0.035],
        [0.08, 0],
      ],
      40,
    ),
    m.polished,
    [0, 0, 0],
  );
  top.put(cylinder, m.dark, [0, 0.029, 0], [0.083, 0.008, 0.083]);
  const point = (a, r, h) => [Math.cos(a) * r, h, Math.sin(a) * r];
  const wire = [];
  for (const [r, y] of [
    [0.155, 0.164],
    [0.189, 0.213],
    [0.219, 0.27],
    [0.235, 0.31],
  ]) {
    wire.push(Array.from({ length: 65 }, (_, i) => point((i * tau) / 64, r, y)));
  }
  for (let i = 0; i < 19; i++) {
    const a = (i * tau) / 19;
    const path = [point(a - 0.092, 0.149, 0.156), point(a - 0.113, 0.207, 0.242), point(a - 0.112, 0.24, 0.323)];
    for (let j = 0; j <= 8; j++) {
      const t = (j * Math.PI) / 8;
      path.push(
        point(
          a - 0.111 * Math.cos(t),
          0.24 + 0.009 * Math.sin(t),
          0.33 + 0.048 * Math.sin(t) + 0.003 * Math.cos(3 * a),
        ),
      );
    }
    path.push(point(a + 0.113, 0.207, 0.242), point(a + 0.092, 0.149, 0.156));
    wire.push(path);
  }
  top.put(tubes(wire, 0.00235, 6), m.polished, [0, 0, 0]);
  top.box(m.inox, [0, 0.291, 0.226], [0.035, 0.048, 0.003]);
  top.rod(m.trim, [0, 0.159, 0.151], [0, 0.291, 0.211], 0.003);
  // Curved feed channel on the left. Cross-rings follow the tangent of
  // the same arc as the long wires, all the way into the upper orange cup.
  const chute = top.part('emporter-goulotte');
  const rail = new CatmullRomCurve3(
    [
      [-0.095, 0.081, 0.016],
      [-0.171, 0.059, 0.021],
      [-0.218, -0.024, 0.03],
      [-0.207, -0.112, 0.036],
      [-0.156, -0.172, 0.047],
      [-0.1, -0.177, 0.049],
    ].map((v) => new Vector3(...v)),
  );
  const hoops = [],
    lengthwise = [];
  function position(t, a) {
    const p = rail.getPoint(t),
      v = rail.getTangent(t);
    const r = 0.044 * Math.cos(a);
    return [p.x - v.y * r, p.y + v.x * r, p.z + 0.044 * Math.sin(a)];
  }
  for (let i = 0; i <= 7; i++) hoops.push(Array.from({ length: 25 }, (_, j) => position(i / 7, (j * tau) / 24)));
  for (let i = 0; i < 8; i++) lengthwise.push(Array.from({ length: 25 }, (_, j) => position(j / 24, (i * tau) / 8)));
  chute.put(tubes([...hoops, ...lengthwise], 0.00265, 6), m.trim, [0, 0, 0]);
}

function drive(root, m) {
  const gears = root.part('emporter-coupelles');
  for (const s of [-1, 1]) {
    for (const [x, y, r] of [
      [0.067, 1.278, 0.063],
      [0.109, 1.154, 0.048],
      [0.126, 1.075, 0.031],
    ]) {
      const drum = gears.child([s * x, y, 0.089], [0, 0, s * 0.19]);
      disc(drum, m.polymer, 0, 0, 0, r, 0.071, orange);
      disc(drum, m.polymer, 0, 0, 0.039, r * 0.96, 0.008, 0xc8540a);
      drum.put(hoop, m.polymer, [0, 0, 0.046], [r, r, r], undefined, lemon);
      for (let i = 0; i < 6; i++) {
        const ear = drum.child([0, 0, 0], [0, 0, (i * tau) / 6]);
        ear.put(soft, m.polymer, [0, r * 0.896, 0.002], [r * 0.31, r * 0.27, 0.08], undefined, orange);
      }
    }
    const cone = gears.child([s * 0.058, 1.126, 0.106]);
    cone.put(ball, m.polymer, [0, 0, 0], [0.046, 0.05, 0.039], undefined, lemon);
  }
  const cross = root.part('emporter-croix');
  for (const s of [-1, 1]) cross.put(soft, m.enamel, [0, 1.21, 0.157], [0.226, 0.039, 0.035], [0, 0, s * 0.587]);
  disc(cross, m.dark, 0, 1.21, 0.178, 0.039, 0.014);
  disc(cross, m.polished, 0, 1.21, 0.187, 0.011, 0.006);
  // Thin guard with a second, convex lower section and bright rolled edge.
  const guard = new Shape();
  guard.moveTo(-0.173, 1.008);
  guard.lineTo(-0.173, 1.365);
  guard.lineTo(-0.124, 1.426);
  guard.lineTo(0.117, 1.426);
  guard.lineTo(0.175, 1.363);
  guard.lineTo(0.175, 1.008);
  guard.closePath();
  const shield = root.part('emporter-capot');
  shield.put(
    new ExtrudeGeometry(guard, { depth: 0.123, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 2 }),
    m.smoked,
    [0, 0, 0.032],
  );
  const rim = [
    [-0.169, 1.008, 0.193],
    [-0.184, 1.075, 0.193],
  ];
  for (let i = 0; i <= 24; i++) {
    const a = (Math.PI * i) / 24;
    rim.push([-0.183 * Math.cos(a), 1.109 + 0.182 * Math.sin(a), 0.193]);
  }
  rim.push([0.182, 1.074, 0.193], [0.167, 1.008, 0.193]);
  line(shield, m.enamel, 0.005, [...rim, rim[0]]);
  const door = new Shape(rim.map(([x, y]) => ({ x, y })));
  shield.put(new ExtrudeGeometry(door, { depth: 0.022, bevelEnabled: false }), m.smoked, [0, 0, 0.171]);
  for (const side of [-1, 1]) {
    disc(root, m.dark, side * 0.122, 1.016, 0.193, 0.021, 0.019);
    root.put(ball, m.polymer, [side * 0.122, 1.016, 0.209], [0.016, 0.016, 0.012], undefined, lemon);
    for (const y of [1.064, 1.234, 1.39]) disc(root, m.polished, side * 0.166, y, 0.159, 0.006, 0.006);
    line(root, m.dark, 0.006, [
      [side * 0.174, 1.006, 0.166],
      [side * 0.174, 1.356, 0.166],
      [side * 0.12, 1.428, 0.166],
      [0, 1.428, 0.166],
    ]);
  }
}

function collector(root, m) {
  const tray = root.part('emporter-reservoir');
  shadow(tray, m, 0, 0.722, 0.076, 0.331, 0.296);
  tray.put(bevel, m.trim, [0, 0.732, 0.088], [0.276, 0.02, 0.228]);
  tray.put(soft, m.smoked, [0, 0.834, 0.092], [0.264, 0.183, 0.211]);
  tray.put(soft, m.smoked, [0, 0.907, 0.092], [0.272, 0.044, 0.219]);
  tray.put(bevel, m.polymer, [0, 0.783, 0.104], [0.249, 0.077, 0.182], undefined, 0x8e6026);
  for (const i of [-1, 1]) {
    tray.box(m.trim, [0, 0.88, 0.203], [0.263, 0.004, 0.003]);
    line(tray, m.trim, 0.0028, [
      [i * 0.116, 0.898, 0.2],
      [i * 0.089, 0.845, 0.207],
      [i * 0.078, 0.815, 0.208],
      [i * 0.008, 0.815, 0.208],
    ]);
  }
  disc(tray, m.etched, 0, 0.765, 0.208, 0.017, 0.026);
  disc(tray, m.polymer, 0, 0.765, 0.23, 0.012, 0.038, lemon);
  tray.put(cylinder, m.polymer, [0, 0.762, 0.242], [0.016, 0.048, 0.016], undefined, orange);
  tray.put(cylinder, m.polished, [0, 0.739, 0.242], [0.012, 0.009, 0.012]);
  tray.rod(m.trim, [0, 0.781, 0.242], [0.032, 0.797, 0.233], 0.005);
  tray.put(soft, m.dark, [0.042, 0.801, 0.23], [0.036, 0.012, 0.012], [0, 0, 0.28]);
  tray.rod(m.polished, [-0.216, 0.958, 0.177], [0.216, 0.958, 0.177], 0.0055);
  for (const s of [-1, 1]) {
    const x = s * 0.157;
    tray.put(soft, m.polished, [x, 0.953, 0.123], [0.038, 0.032, 0.149]);
    tray.put(ball, m.trim, [s * 0.216, 0.958, 0.177], [0.009, 0.009, 0.009]);
  }
  tray.put(cylinder, m.polymer, [0, 0.945, 0.115], [0.012, 0.045, 0.012], undefined, 0xb15a0b);
  tray.rod(m.trim, [-0.149, 0.954, 0.198], [-0.085, 0.954, 0.198], 0.01);
  tray.put(bevel, m.polymer, [-0.123, 0.963, 0.204], [0.059, 0.022, 0.019], undefined, lemon);
}

export function juicer(model, m, { w, d }) {
  const base = model.part('emporter-chassis-presse');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) caster(base, m, sx * 0.28, sz * 0.194, 0.034, 0.32 * sx);
  base.box(m.polished, [0, 0.392, -0.012], [w, 0.614, d - 0.036]);
  base.box(m.etched, [0, 0.405, 0.238], [0.482, 0.554, 0.024]);
  base.put(bevel, m.polished, [0, 0.398, 0.252], [0.472, 0.541, 0.015]);
  fasteners(base, m, 0, 0.408, 0.26, 0.406, 0.494, 0.004);
  base.put(bevel, m.trim, [0, 0.704, 0], [w, 0.036, d]);
  for (const s of [-1, 1]) {
    base.put(hoop, m.trim, [s * 0.3, 0.647, 0.253], [0.019, 0.019, 0.046]);
    fasteners(base, m, s * 0.292, 0.539, 0.236, 0.052, 0.118);
  }
  base.rod(m.polished, [-0.196, 0.535, 0.257], [-0.196, 0.641, 0.257], 0.005);
  const machine = model.part('emporter-presse');
  shadow(machine, m, 0, 0.722, -0.112, 0.44, 0.295);
  machine.put(bevel, m.polished, [0, 0.833, -0.137], [0.373, 0.222, 0.237]);
  machine.put(bevel, m.trim, [0, 1.183, -0.097], [0.382, 0.483, 0.286]);
  machine.put(soft, m.dark, [0, 1.205, 0.047], [0.339, 0.439, 0.023]);
  machine.put(bevel, m.polished, [0, 1.429, -0.044], [0.311, 0.026, 0.295]);
  for (const s of [-1, 1]) {
    machine.put(bevel, m.polished, [s * 0.221, 0.812, -0.03], [0.103, 0.18, 0.394]);
    machine.put(bevel, m.inox, [s * 0.235, 0.943, -0.211], [0.11, 0.431, 0.026]);
    machine.put(bevel, m.trim, [s * 0.23, 1.181, -0.21], [0.138, 0.049, 0.027], [0, 0, -s * 0.75]);
    machine.put(bevel, m.inox, [s * 0.193, 0.995, -0.095], [0.026, 0.205, 0.255]);
    machine.box(m.polished, [s * 0.272, 0.861, -0.073], [0.005, 0.232, 0.265]);
    fasteners(machine, m, s * 0.223, 0.814, 0.168, 0.076, 0.129, 0.004);
    machine.put(bevel, m.trim, [s * 0.17, 0.946, 0.163], [0.051, 0.087, 0.046]);
  }
  const indicator = machine.child([0.192, 1.234, -0.096], [0, Math.PI / 2, 0]);
  indicator.box(m.dark, [0, 0, 0], [0.102, 0.075, 0.006]);
  indicator.box(m.cream, [0, 0.014, 0.004], [0.077, 0.024, 0.003], undefined, 0x4c7a95);
  for (let i = -1; i <= 1; i++)
    disc(indicator, m.polymer, i * 0.024, -0.015, 0.004, 0.008, 0.006, i ? 0x4883b3 : 0x43ae61);
  drive(machine, m);
  collector(machine, m);
  hopper(machine, m);
  const feed = model.part('emporter-arrivee-presse');
  feed.rod(m.trim, [0.211, 0.704, -0.248], [0.211, 1.827, -0.248], 0.009);
  for (const y of [0.927, 1.594]) feed.put(cylinder, m.etched, [0.211, y, -0.248], [0.014, 0.008, 0.014]);
}

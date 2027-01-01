import { BufferGeometry, SphereGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Vector2 } from 'three';
import { ball, cylinder, lathe, plane, randomSource, tau, tubes } from '../../../model.js';
import { bevel, disc, flat, hoop, line, soft } from './tools.js';

export const handWash = [
  { x: -0.332, z: 0.055, w: 0.307, d: 0.427, r: 0.056, h: 0.161, drain: [0.04, -0.09] },
  { x: 0.235, z: 0.047, w: 0.457, d: 0.492, r: 0.083, h: 0.204, drain: [-0.121, -0.093] },
];

function corners({ x, z, w, d, r }, inset = 0) {
  const points = [];
  for (let q = 0; q < 4; q++) {
    const cx = x + (q === 0 || q === 3 ? 1 : -1) * (w / 2 - r),
      cz = z + (q < 2 ? 1 : -1) * (d / 2 - r);
    for (let j = 0; j <= 8; j++) {
      const a = ((q + j / 8) * Math.PI) / 2;
      points.push([cx + (r - inset) * Math.cos(a), cz + (r - inset) * Math.sin(a)]);
    }
  }
  return points;
}

// One continuous pressing: a rolled rim, near-vertical sides, then a
// smooth radius down to the floor. No top or cabinet slab spans a bowl.
function pressing(profile) {
  const { h } = profile,
    positions = [],
    index = [];
  let prev;
  for (const [y, shrink] of [
    [0, 0],
    [0.002, 0.002],
    [0.003, 0.005],
    [0.002, 0.008],
    [-0.003, 0.011],
    [-0.011, 0.012],
    [-h + 0.033, 0.018],
    [-h + 0.018, 0.021],
    [-h + 0.008, 0.026],
    [-h + 0.002, 0.033],
    [-h, 0.047],
  ]) {
    const offset = positions.length / 3;
    const ring = corners(profile, shrink);
    for (const [i, [x, z]] of ring.entries()) {
      positions.push(x, y, z);
      if (prev !== undefined) {
        const j = (i + 1) % ring.length;
        index.push(prev + i, prev + j, offset + i, offset + i, prev + j, offset + j);
      }
    }
    prev = offset;
  }
  const n = positions.length / 3 - prev;
  const mid = positions.length / 3;
  positions.push(profile.x, -h, profile.z);
  for (let i = 0; i < n; i++) index.push(mid, prev + ((i + 1) % n), prev + i);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function sinkDeck(root, m, w, d, profiles, prefix) {
  const shape = new Shape();
  shape.moveTo(-w / 2, -d / 2);
  shape.lineTo(w / 2, -d / 2);
  shape.lineTo(w / 2, d / 2);
  shape.lineTo(-w / 2, d / 2);
  shape.closePath();
  for (const [i, bowl] of profiles.entries()) {
    const {
      x,
      z,
      h,
      drain: [dx, dz],
    } = bowl;
    const path = new Path(corners(bowl).map(([a, b]) => new Vector2(a, -b)));
    path.closePath();
    shape.holes.push(path);
    const wash = root.part(prefix + '-cuve-' + i);
    wash.put(pressing(bowl), m.trim, [0, 0, 0]);
    const strainer = wash.part(prefix + '-bonde-' + i).child([x + dx, -h, z + dz]);
    strainer.put(cylinder, m.etched, [0, 0.001, 0], [0.032, 0.002, 0.032]);
    strainer.put(hoop, m.polished, [0, 0.0025, 0], [0.029, 0.029, 0.029], flat);
    strainer.put(cylinder, m.inox, [0, 0.0027, 0], [0.022, 0.001, 0.022]);
    strainer.put(cylinder, m.trim, [0, 0.004, 0], [0.006, 0.002, 0.006]);
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7;
      strainer.put(cylinder, m.dark, [0.015 * Math.cos(a), 0.0031, 0.015 * Math.sin(a)], [0.0037, 0.001, 0.0037]);
    }
  }
  const top = new ExtrudeGeometry(shape, { depth: 0.046, bevelEnabled: false });
  root.part(prefix + '-plateau').put(top, m.inox, [0, -0.046, 0], undefined, flat);
}

export function shortTap(part, m, x, z) {
  const tap = part.child([x, 0, z]);
  tap.put(cylinder, m.polished, [0, 0.013, 0], [0.036, 0.026, 0.036]);
  line(
    tap,
    m.polished,
    0.025,
    [
      [0, 0.02, 0],
      [0, 0.101, 0],
      [0, 0.141, 0.03],
      [0, 0.151, 0.094],
      [0, 0.121, 0.155],
    ],
    24,
    14,
  );
  tap.put(cylinder, m.etched, [0, 0.114, 0.154], [0.018, 0.02, 0.018], [0.29, 0, 0]);
  tap.put(cylinder, m.dark, [0, 0.104, 0.158], [0.014, 0.001, 0.014], [0.29, 0, 0]);
  tap.put(soft, m.etched, [0, 0.153, 0.033], [0.032, 0.011, 0.059], [-0.3, 0, 0]);
  tap.put(ball, m.polymer, [-0.006, 0.16, 0.035], [0.004, 0.002, 0.004], undefined, 0x267cc3);
  tap.put(ball, m.polymer, [0.006, 0.16, 0.035], [0.004, 0.002, 0.004], undefined, 0xd64736);
}

export function towels(root, m, large) {
  const soap = root.part('emporter-savon');
  if (!large) {
    soap.put(soft, m.polymer, [0, 0, 0.059], [0.122, 0.215, 0.118], undefined, 0xf1e9dc);
    soap.put(ball, m.enamel, [0, -0.008, 0.116], [0.019, 0.031, 0.005]);
    soap.put(ball, m.polymer, [0, -0.009, 0.119], [0.012, 0.012, 0.004], undefined, 0xba475e);
    soap.put(cylinder, m.dark, [0, -0.108, 0.063], [0.009, 0.008, 0.009]);
    soap.box(m.etched, [0, 0.054, 0.119], [0.062, 0.011, 0.001]);
    return;
  }
  const box = root.part('emporter-papier');
  box.put(soft, m.cream, [0, 0, 0.088], [0.209, 0.321, 0.176]);
  box.put(soft, m.polymer, [0, 0.015, 0.105], [0.222, 0.295, 0.165], undefined, 0xf5f2ed);
  box.put(soft, m.etched, [0.047, 0.146, 0.13], [0.032, 0.033, 0.079], [-0.41, 0, 0]);
  box.put(cylinder, m.polymer, [0, 0.162, 0.056], [0.01, 0.015, 0.01], undefined, 0x1f62bc);
  box.put(bevel, m.dark, [0, -0.157, 0.084], [0.078, 0.01, 0.029]);
  box.put(soft, m.cream, [0, -0.176, 0.088], [0.04, 0.037, 0.018], [-0.21, 0, 0.13]);
  for (const s of [-1, 1])
    box.put(bevel, m.cream, [s * 0.009, -0.196, 0.098], [0.017, 0.027, 0.008], [-0.49, 0, s * 0.38]);
  box.put(plane, m.etched, [0, 0.026, 0.188], [0.047, 0.006, 1]);
}

export function cloths(root, m) {
  const shelf = root.part('emporter-lingettes');
  for (const s of [-1, 1]) {
    shelf.box(m.pane, [s * 0.096, 0.105, 0.089], [0.004, 0.21, 0.177]);
    shelf.box(m.trim, [s * 0.096, 0.105, 0.176], [0.002, 0.208, 0.002]);
  }
  for (const y of [0.002, 0.094]) shelf.box(m.pane, [0, y, 0.087], [0.196, 0.004, 0.174]);
  shelf.box(m.pane, [0, 0.149, 0.175], [0.195, 0.109, 0.003]);
  shelf.put(bevel, m.cream, [0.007, 0.037, 0.059], [0.128, 0.065, 0.112]);
  const cloth = m.make(
    'tissu',
    384,
    96,
    (c, w, h) => {
      c.fillStyle = '#e95c72';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < w + 10; i += 8)
        for (let j = 0; j < h; j += 6) {
          c.fillStyle = '#ff9c9e';
          c.fillRect(i - (j % 12 ? 4 : 0), j, 4, 3);
        }
    },
    { emissiveIntensity: 0.13 },
  );
  for (let i = 0; i < 6; i++) {
    const towel = shelf.child(
      [0.003 * Math.cos(i), 0.104 + i * 0.014, 0.088],
      [0, 0.06 * Math.sin(3 * i), 0.028 * Math.cos(4 * i)],
    );
    towel.put(soft, cloth, [0, 0, 0], [0.176, 0.016, 0.15], undefined, i % 2 ? 0xe3bbbb : 0xffffff);
  }
}

export function frontSink(root, m, w, d, back) {
  const part = root.part('emporter-evier');
  sinkDeck(part, m, w, d, handWash, 'emporter-evier');
  shortTap(part.part('emporter-robinet-court'), m, -0.284, -0.207);
  const tap = part.part('emporter-mitigeur').child([0.271, 0, -0.259]);
  for (const [y, r, h] of [
    [0.006, 0.034, 0.012],
    [0.078, 0.026, 0.139],
    [0.153, 0.022, 0.013],
    [0.189, 0.019, 0.06],
  ]) {
    tap.put(cylinder, m.polished, [0, y, 0], [r, h, r]);
  }
  line(
    tap,
    m.polished,
    0.013,
    [
      [0, 0.217, 0],
      [0, 0.275, 0],
      [0, 0.31, 0.01],
      [0, 0.323, 0.037],
      [0, 0.323, 0.203],
      [0, 0.31, 0.233],
      [0, 0.276, 0.242],
    ],
    27,
    12,
  );
  tap.put(cylinder, m.etched, [0, 0.272, 0.242], [0.016, 0.024, 0.016]);
  tap.rod(m.polished, [0.018, 0.101, 0], [0.105, 0.101, 0], 0.018);
  tap.rod(m.trim, [0.092, 0.097, 0.013], [0.093, 0.043, 0.051], 0.005);
  disc(tap, m.polymer, 0.081, 0.101, 0.018, 0.004, 0.002, 0x1463ac);
  tap.put(cylinder, m.dark, [0, 0.259, 0.242], [0.013, 0.004, 0.013]);
  towels(part.child([-0.255, 0.401, back]), m, false);
  towels(part.child([-0.046, 0.4, back]), m, true);
  cloths(part.child([-0.447, 0, -0.368]), m);
}

export const scullery = [
  { x: -0.284, z: 0.044, w: 0.503, d: 0.518, r: 0.081, h: 0.231, drain: [-0.046, -0.13] },
  { x: 0.304, z: 0.068, w: 0.343, d: 0.395, r: 0.047, h: 0.167, drain: [0.083, -0.072] },
];

function shower(part, m) {
  const tap = part.part('emporter-douche');
  for (const [r, h, y] of [
    [0.027, 0.02, 0.01],
    [0.023, 0.139, 0.089],
    [0.019, 0.162, 0.236],
    [0.014, 0.163, 0.387],
  ]) {
    tap.put(cylinder, m.polished, [0, y, 0], [r, h, r]);
  }
  for (const y of [0.156, 0.24, 0.315, 0.423, 0.456]) tap.put(cylinder, m.trim, [0, y, 0], [0.024, 0.014, 0.024]);
  tap.rod(m.trim, [0.016, 0.135, 0], [0.119, 0.135, 0], 0.024);
  tap.rod(m.polished, [0.107, 0.138, 0.003], [0.112, 0.229, -0.007], 0.005);
  tap.put(cylinder, m.dark, [0, 0.28, 0], [0.021, 0.024, 0.021]);
  line(
    tap,
    m.polished,
    0.013,
    [
      [0, 0.28, 0],
      [0, 0.28, 0.059],
      [-0.041, 0.301, 0.145],
      [-0.066, 0.291, 0.22],
      [-0.07, 0.266, 0.239],
      [-0.07, 0.194, 0.241],
    ],
    26,
    12,
  );
  tap.put(cylinder, m.etched, [-0.07, 0.187, 0.241], [0.015, 0.027, 0.015]);
  tap.put(cylinder, m.dark, [-0.07, 0.173, 0.241], [0.012, 0.003, 0.012]);
  const arc = (t) => {
    const a = t * Math.PI;
    return [0.143 * (1 - Math.cos(a)), 0.461 + 0.387 * Math.sin(a), 0.081 * (1 - Math.cos(a))];
  };
  const hose = Array.from({ length: 46 }, (_, i) => arc(i / 45));
  line(tap, m.etched, 0.0105, hose, 0, 11);
  // A continuous helix, not alternating coloured segments on the centreline.
  const spiral = [],
    steps = 476;
  for (let i = 0; i <= steps; i++) {
    const t = (0.738 * i) / steps,
      angle = t * Math.PI,
      phase = (tau * 34 * i) / steps;
    const [x, y, z] = arc(t),
      tx = 0.143 * Math.sin(angle),
      ty = 0.387 * Math.cos(angle),
      tz = 0.081 * Math.sin(angle);
    const length = Math.hypot(tx, ty, tz),
      r = 0.0195;
    const sin = r * Math.sin(phase),
      cos = r * Math.cos(phase);
    spiral.push([
      x - 0.493 * cos + ((0.87 * ty) / length) * sin,
      y - (Math.hypot(tx, tz) / length) * sin,
      z + 0.87 * cos + ((0.493 * ty) / length) * sin,
    ]);
  }
  line(tap.part('emporter-ressort'), m.polished, 0.0034, spiral, 0, 6);
  const ridges = Array.from({ length: 37 }, (_, i) => {
    const t = 0.748 + i * 0.0067;
    const [x, y, z] = arc(t),
      a = t * Math.PI;
    const angle = Math.atan2(0.164 * Math.sin(a), -0.387 * Math.cos(a));
    return Array.from({ length: 11 }, (_, j) => {
      const v = (tau * j) / 10,
        s = 0.0107 * Math.sin(v),
        c = 0.0107 * Math.cos(v);
      return [
        x - 0.493 * c + 0.87 * s * Math.cos(angle),
        y + s * Math.sin(angle),
        z + 0.87 * c + 0.493 * s * Math.cos(angle),
      ];
    });
  });
  tap.put(tubes(ridges, 0.0015, 4), m.trim, [0, 0, 0]);
  const last = arc(0.738),
    prev = arc(0.716);
  tap.rod(m.dark, prev, last, 0.023);
  tap.rod(m.polished, [0, 0.43, 0], [0.286, 0.43, 0.162], 0.005);
  tap.put(cylinder, m.inox, [0.286, 0.43, 0.162], [0.023, 0.037, 0.023]);
  tap.rod(m.polished, [0.286, 0.463, 0.162], [0.286, 0.435, 0.162], 0.012);
  const spray = tap.part('emporter-pommeau').child([0.286, 0.442, 0.162], [-0.044, 0, -0.035]);
  spray.put(cylinder, m.dark, [0, -0.083, 0], [0.021, 0.173, 0.021]);
  spray.put(cylinder, m.trim, [0, -0.183, 0], [0.024, 0.031, 0.024]);
  spray.put(cylinder, m.dark, [0, -0.205, 0], [0.033, 0.019, 0.033]);
  spray.put(cylinder, m.etched, [0, -0.216, 0], [0.028, 0.004, 0.028]);
  for (let j = 0; j < 10; j++)
    spray.put(
      cylinder,
      m.dark,
      [0.018 * Math.sin((j * tau) / 10), -0.219, 0.018 * Math.cos((j * tau) / 10)],
      [0.0017, 0.003, 0.0017],
    );
  line(
    spray,
    m.trim,
    0.004,
    [
      [0.02, -0.026, 0.002],
      [0.036, -0.027, 0.003],
      [0.041, -0.122, 0.011],
      [0.033, -0.156, 0.011],
    ],
    14,
  );
}

function cleaner(part, m) {
  const bottle = part.part('emporter-nettoyant');
  const plastic = lathe(
    [
      [0.001, 0],
      [0.035, 0],
      [0.041, 0.009],
      [0.041, 0.104],
      [0.039, 0.121],
      [0.023, 0.17],
      [0.014, 0.185],
      [0.014, 0.217],
      [0.001, 0.217],
    ],
    28,
  );
  bottle.put(plastic, m.polymer, [0, 0, 0], [1, 1, 0.69], undefined, 0xeeeef1);
  bottle.put(cylinder, m.polymer, [0, 0.213, 0], [0.02, 0.019, 0.02], undefined, 0xd82732);
  bottle.put(soft, m.polymer, [0, 0.237, -0.001], [0.035, 0.037, 0.071], [0.08, 0, 0], 0xe32032);
  bottle.put(bevel, m.polymer, [0, 0.206, 0.029], [0.015, 0.049, 0.009], [-0.453, 0, 0], 0xc6242d);
  bottle.put(bevel, m.polymer, [0, 0.116, 0.026], [0.061, 0.021, 0.002], [0, 0, -0.23], 0x784a99);
  bottle.box(m.polymer, [0, 0.079, 0.028], [0.039, 0.008, 0.002], undefined, 0xa4a4ae);
}

function soapStation(dept, m) {
  const block = dept.part('emporter-doseur-plonge');
  block.put(soft, m.cream, [0, 0, 0.064], [0.143, 0.234, 0.128]);
  block.put(bevel, m.etched, [0, -0.103, 0.059], [0.131, 0.107, 0.118]);
  block.put(bevel, m.polymer, [0, -0.044, 0.13], [0.13, 0.013, 0.002], undefined, 0x9bc448);
  disc(block, m.inox, 0, -0.103, 0.127, 0.029, 0.027);
  line(
    block,
    m.trim,
    0.005,
    [
      [0, -0.147, 0.06],
      [0, -0.162, 0.06],
      [0, -0.165, 0.137],
      [0, -0.178, 0.212],
    ],
    15,
  );
}

function drops(root, m, w, d) {
  const rand = randomSource(128);
  const beads = root.part('emporter-gouttes');
  const drop = new SphereGeometry(1, 7, 5);
  for (let i = 0; i < 128; i++) {
    const x = (rand() - 0.5) * (w - 0.086),
      z = (rand() - 0.5) * (d - 0.1);
    if (scullery.some((b) => Math.abs(b.x - x) < b.w / 2 + 0.009 && Math.abs(b.z - z) < b.d / 2 + 0.009)) continue;
    const r = 0.0015 + 0.0045 * rand();
    beads.put(drop, m.pane, [x, 0.0004, z], [r, r * 0.63, r * 1.17]);
    beads.put(drop, m.polished, [x + r * 0.38, 0.0005 + r * 0.35, z + r * 0.29], [r * 0.27, r * 0.25, r * 0.196]);
  }
}

export function wallSink(deck, m, { w, d }) {
  const back = -d / 2;
  sinkDeck(deck, m, w, d, scullery, 'emporter-plonge');
  for (const s of [-1, 1]) deck.box(m.inox, [s * (w / 2 - 0.006), 0.071, 0], [0.012, 0.154, d]);
  deck.box(m.inox, [0, 0.066, back + 0.046], [w - 0.024, 0.132, 0.092]);
  deck.box(m.trim, [0, 0.132, back + 0.046], [w - 0.025, 0.006, 0.092]);
  shower(deck.child([-0.201, 0, -0.245]), m);
  shortTap(deck.part('emporter-robinet-plonge'), m, 0.293, -0.194);
  const insert = deck.part('emporter-grille-evier').child([0.264, -scullery[1].h, 0.018], [0, 0.151, 0]);
  insert.put(soft, m.cream, [0, 0.004, 0], [0.141, 0.008, 0.151]);
  for (let i = -4; i <= 4; i++)
    for (let j = -4; j <= 4; j++) {
      insert.put(cylinder, m.etched, [i * 0.012, 0.008, j * 0.012], [0.003, 0.001, 0.003]);
    }
  cleaner(deck.child([0.491, 0, -0.194], [0, -0.52, 0]), m);
  cloths(deck.child([-0.51, 0.135, back + 0.005]), m);
  soapStation(deck.child([0.064, 0.541, back]), m);
  towels(deck.child([0.389, 0.569, back]), m, true);
  deck.rod(m.trim, [0.201, 0.135, back + 0.015], [0.201, 0.894, back + 0.015], 0.012);
  for (const y of [0.187, 0.437, 0.752]) deck.put(cylinder, m.etched, [0.201, y, back + 0.015], [0.015, 0.014, 0.015]);
  drops(deck, m, w, d);
}

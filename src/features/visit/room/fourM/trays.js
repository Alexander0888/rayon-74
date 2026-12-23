import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ball, cylinder, lathe, plane, randomSource, ring, tubes } from '../../model.js';
import { caseBack, shelves } from './layout.js';
import { patches } from './surface.js';

const half = Math.PI / 2;
const tub = lathe([[0, 0], [0.038, 0], [0.040, 0.002], [0.045, 0.040], [0.0454, 0.046], [0, 0.046]], 24);
const lid = new THREE.CircleGeometry(0.044, 32);
const rim = tubes([ring(0.045, 0.047, 26), ring(0.046, 0.040, 26)], 0.0012, 4);
const trayBody = new RoundedBoxGeometry(1, 1, 1, 1, 0.092);

// Rounded tray rim with a shallow vacuum-formed surface. The lid and its
// cardboard sleeve project onto a bowed surface, with a separate clear film.
function topShape(flex = false) {
  const shape = patches();
  shape.add(16, 16, (u, v) => {
    const x = 2 * u - 1, y = 2 * v - 1;
    const radius = Math.max(0, (Math.abs(y) - 0.78) * 4.54);
    const bulge = (1 - x * x) * (1 - y * y);
    const ridges = Math.sin(u * 25 + v * 9) * Math.cos(v * 17 - u * 8);
    const fold = flex ? 0.014 * Math.cos(21 * u + 17 * v) : 0;
    return [x * (0.5 - radius * radius * 0.056 + fold), y * (0.5 + fold), bulge * (flex ? 0.19 : 0.048) +
      (flex ? 0.06 : 0.01) * ridges, u, v];
  });
  return shape.finish();
}
const lidTop = topShape(), foilTop = topShape(true);
const twoCobs = new THREE.CylinderGeometry(1, 1, 1, 14);
const colours = [0x244d1f, 0xc9aca0, 0x1c4b20, 0xffd934, 0x596f2a, 0x99ae4f, 0xf5bb33, 0xd2d295,
  0xf5d990, 0xe47817, 0x69142d, 0xf59824, 0x86593b, 0xf47b1c, 0x5d7635, 0xf19814, 0xc67d1a];

function herbPots(model, m, batch) {
  const { y, z } = shelves[3];
  for (const [column, type] of [0, 1, 2, 0].entries()) {
    const x = -1.804 + column * 0.105;
    for (let depth = 0; depth < 3; depth++) {
      const pos = z - 0.065 - depth * 0.098;
      m.contact(model, x, y, pos, 0.138, 0.13);
      for (let level = 0; level < 2; level++) {
        const root = model.child([x, y + 0.001 + level * 0.049, pos], [0, (column - depth) * 0.06, 0]);
        root.put(tub, m.pack, [0, 0, 0], [0.985, 0.95, 0.985], undefined, colours[type]);
        batch.put(root, tubSides, m.contents, [28, 29, 30][type], [0, 0.001, 0]);
        root.put(tub, m.clear, [0, 0, 0]);
        root.put(cylinder, m.clear, [0, 0.041, 0], [0.046, 0.014, 0.046]);
        root.put(rim, m.edge, [0, 0, 0]);
        batch.put(root, lid, m.trays, type, [0, 0.0485, 0], undefined, [-half, 0, 0]);
      }
    }
  }
}

function ringLabel() {
  const side = patches();
  side.add(28, 1, (u, v) => {
    const a = u * 2 * Math.PI, r = 0.0406 + v * 0.00425;
    return [Math.sin(a) * r, 0.003 + v * 0.032, Math.cos(a) * r, Math.abs(2 * u - 1), v, 0.70 + 0.3 * v];
  });
  return side.finish();
}
const tubSides = ringLabel();

function crimp(model, m, w, d, y) {
  for (const s of [-1, 1]) {
    model.box(m.edge, [s * (w / 2 - 0.002), 0, y], [0.0017, d - 0.015, 0.0022]);
    model.box(m.edge, [0, s * (d / 2 - 0.002), y], [w - 0.013, 0.0017, 0.0022]);
  }
}

function packet(parent, m, batch, type, w, h, t) {
  const vacuum = type >= 8 && type <= 11;
  const cooked = type >= 12 && type <= 16;
  const dark = type === 4 || type === 5;
  const mesh = vacuum ? foilTop : lidTop;
  const colour = colours[type] ?? 0xddd2ad;
  if (dark || type === 6) {
    parent.put(trayBody, m.pack, [0, 0, -t * 0.25], [w, h, t * 0.56], undefined, dark ? 0x16151a : 0xe1aa3c);
    if (type === 6) {
      for (const s of [-1, 1]) {
        parent.put(twoCobs, m.pack, [0, h * 0.181 * s, 0], [h * 0.172, w * 0.88, t * 0.42], [0, 0, half], 0xe9b23e);
      }
    }
  }
  const top = t * 0.47;
  parent.put(trayBody, m.pack, [0, 0, -0.002], [w * 0.946, h * 0.943, t * 0.84], undefined, colour);
  if (cooked) {
    parent.put(trayBody, m.pack, [0, -h * 0.223, -0.001], [w * 0.994, h * 0.55, t], undefined, type === 16 ? 0xffbc45 : 0xc59e64);
  }
  if (type === 17) {
    batch.put(parent, trayBody, m.contents, 22, [0, 0, -0.002], [w * 0.953, h * 0.951, t * 0.85]);
  }
  if (!vacuum) crimp(parent, m, w, h, top);
  const turn = type === 6 ? [0, 0, -half] : undefined;
  const size = type === 6 ? [h * 0.93, w * 0.93, t] : [w * 0.964, h * 0.984, t];
  batch.put(parent, mesh, m.trays, type, [0, 0, top + 0.0018], size, turn);
  parent.put(mesh, m.cellophane, [0, 0, top + 0.0023], size, turn);
  parent.put(trayBody, m.clear, [0, 0, 0], [w, h, t]);
}

function crateRows(model, m, batch) {
  const rand = randomSource(481);
  function stack(tier, x, type, w, h, t, angle, depth, levels = 1) {
    const { y, z } = shelves[tier];
    const extent = h * Math.cos(angle) + t * Math.sin(angle);
    for (let j = 0; j < depth; j++) {
      const front = z - 0.016 - j * ((z - caseBack - 0.024) / depth);
      const center = front - extent * 0.5;
      m.contact(model, x, y, center, w * 1.30, extent * 1.21);
      for (let k = 0; k < levels; k++) {
        const high = y + (t * Math.cos(angle) + h * Math.sin(angle)) * 0.5 + k * (t + 0.004);
        const root = model.child([x, high + 0.002, center],
          [angle - half, (rand() - 0.5) * 0.052, (rand() - 0.5) * 0.027]);
        packet(root, m, batch, type, w, h, t);
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = -1.857 + (i + 0.5) * 0.1355;
    const vacuum = i < 4;
    stack(2, x, 8 + i, 0.129, vacuum ? 0.202 : 0.177, vacuum ? 0.039 : 0.046, 0.538, 2);
  }
  for (const x of [-0.54, -0.385]) stack(2, x, 17, 0.147, 0.184, 0.058, 0.105, 2, 2);
  stack(3, -1.327, 4, 0.187, 0.144, 0.031, 0.604, 2);
  stack(3, -1.121, 5, 0.191, 0.138, 0.034, 0.604, 2);
  stack(3, -0.905, 6, 0.211, 0.111, 0.050, 0.205, 2, 2);
  stack(3, -0.715, 3, 0.145, 0.122, 0.032, 0.19, 2, 2);
}

function cookedBeets(model, m, batch) {
  const { y, z } = shelves[2];
  for (const x of [-0.22, -0.058]) {
    for (let j = 0; j < 4; j++) {
      const pos = z - 0.065 - j * 0.096;
      m.contact(model, x, y, pos, 0.185, 0.15);
      for (let k = 0; k < 2; k++) {
        const root = model.child([x, y + 0.0405 + 0.066 * k, pos], [-1.285, 0, j % 2 ? -0.04 : 0.06]);
        for (let i = 0; i < 3; i++) {
          root.put(ball, m.pack, [i * 0.041 - 0.043, 0, 0], [0.025, 0.032, 0.029], undefined, 0x42102a);
        }
        batch.put(root, foilTop, m.trays, 18, [0, 0, 0.027], [0.13, 0.069, 0.038]);
        root.put(trayBody, m.clear, [0, 0, 0], [0.157, 0.077, 0.063]);
        root.put(foilTop, m.cellophane, [0, 0, 0.029], [0.157, 0.080, 0.046]);
      }
    }
  }
}

// Keep the seed cavity open. Each section has a slightly ribbed curved rind,
// orange flesh, two cut ends and cling film stretched across the cavity.
function pumpkinSlice() {
  const rind = patches(), flesh = patches(), film = patches();
  const point = (u, v, depth) => {
    const a = (u - 0.5) * Math.PI * 0.974;
    const rib = Math.cos(a * 12) * 0.002 + Math.sin(6 * a) * 0.003;
    const cavity = 0.007 * Math.sin(3 * a) + 0.003 * Math.sin(7 * a + depth);
    const r = 0.056 + v * 0.06 + rib + (1 - v) * cavity - 0.011 * depth * depth;
    return [r * Math.sin(a), -r * Math.cos(a) * 0.91, depth * 0.048];
  };
  rind.add(48, 8, (u, v) => point(u, 1, 2 * v - 1));
  flesh.add(48, 8, (u, v) => point(u, 0, 2 * v - 1), true);
  for (const end of [0, 1]) {
    flesh.add(48, 5, (u, v) => point(u, v, 2 * end - 1), end === 1);
    flesh.add(5, 5, (u, v) => point(end, u, 2 * v - 1), end === 1);
  }
  film.add(36, 10, (u, v) => {
    const p = point(u, 1, v * 2 - 1);
    return [p[0] * 1.013, p[1] * 1.014, p[2] * 1.029];
  });
  film.add(30, 10, (u, v) => {
    const x = 2 * u - 1;
    const y = -(1 - v) * Math.sqrt(Math.max(0, 1 - x * x));
    return [0.111 * x, 0.099 * y, 0.050 + Math.sin(42 * u + 7 * v) * 0.0008];
  });
  return { rind: rind.finish(), flesh: flesh.finish(), film: film.finish() };
}
const slice = pumpkinSlice();

// Taper the cuts and darken the edges where neighbouring pieces touch.
function pumpkinDice() {
  const cube = new RoundedBoxGeometry(1, 1, 1, 1, 0.091);
  const p = cube.attributes.position;
  const color = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x * (0.93 + 0.21 * y) - 0.092 * z, y + 0.12 * x * z, z + 0.14 * y);
    const shade = (0.82 + 0.30 * y) * (1.36 - 0.77 * (x * x + y * y + z * z));
    color.push(shade, shade * shade, shade);
  }
  cube.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  cube.computeVertexNormals();
  return cube;
}

function lidEdges() {
  const paths = [];
  for (const [y, w, d] of [[0.006, 0.081, 0.06], [0.049, 0.091, 0.069], [0.054, 0.09, 0.068],
    [0.061, 0.089, 0.067], [0.077, 0.083, 0.061]]) {
    const points = [];
    for (let i = 0; i < 4; i++) {
      const a = i * half;
      for (let j = 0; j < 6; j++) {
        const t = a + j * half / 5;
        points.push([Math.sign(Math.cos(a + 0.1)) * (w - 0.015) + 0.015 * Math.cos(t), y,
          Math.sign(Math.sin(a + 0.1)) * (d - 0.015) + 0.015 * Math.sin(t)]);
      }
    }
    paths.push([...points, points[0]]);
  }
  // Stiffening ribs where the lid snaps onto the box.
  for (const side of [-1, 1]) {
    for (const x of [-0.049, 0, 0.049]) {
      for (const dx of [-0.002, 0.002]) {
        paths.push([[x + dx, 0.06, side * 0.069], [x + dx, 0.073, side * 0.066],
          [x + dx, 0.078, side * 0.061], [x + dx, 0.079, side * 0.052]]);
      }
    }
  }
  return tubes(paths, 0.00074, 5);
}
const dice = pumpkinDice(), raisedLid = lidEdges();

function pumpkin(model, m, batch) {
  const { y, z } = shelves[3];
  for (let i = 0; i < 2; i++) {
    const front = z - 0.111 - i * 0.146;
    m.contact(model, -0.279, y, front, 0.244, 0.219);
    const root = model.child([-0.279, y + 0.109, front], [-0.598, -0.024, i ? 0.188 : 0.262]);
    batch.put(root, slice.rind, m.trays, 7, [0, 0, 0], undefined, undefined, 0xd59a68);
    batch.put(root, slice.flesh, m.trays, 23, [0, 0, 0], undefined, undefined, 0xffba70);
    root.put(slice.film, m.cellophane, [0, 0, 0]);
    batch.put(root, plane, m.trays, 20, [0.012, -0.066, 0.052], [0.072, 0.043, 1], [0, 0, 0.063]);
  }
  const rand = randomSource(992);
  for (const x of [-0.059, 0.128]) {
    for (let j = 0; j < 2; j++) {
      const pz = z - 0.087 - 0.149 * j;
      const root = model.child([x, y + 0.004, pz]);
      m.contact(model, x, y, pz, 0.231, 0.182);
      // Use a photographed core, surrounded by three layers of separate cuts.
      batch.put(root, trayBody, m.trays, 22, [0, 0.028, 0], [0.135, 0.043, 0.101]);
      for (let i = 0; i < 7; i++) for (let k = 0; k < 5; k++) {
        for (let h = 0; h < 3; h++) {
          if (h < 2 && i > 0 && i < 6 && k > 0 && k < 4) continue;
          const tone = [0xfa7103, 0xe85601, 0xff7604, 0xee5704, 0xf8850a][Math.floor(rand() * 5)];
          const brightness = (0.43 + 0.223 * h) * (j ? 0.68 : 1);
          const shade = new THREE.Color(tone).multiplyScalar(brightness).getHex();
          root.put(dice, m.courge, [(i - 3) * 0.022, h * 0.0188 + 0.015 + 0.003 * rand(), (k - 2) * 0.023],
            [0.021, 0.0175 + rand() * 0.002, 0.021], [rand() - 0.5, rand() - 0.5, 1.9 * rand()], shade);
        }
      }
      root.put(trayBody, m.lid, [0, 0.036, 0], [0.18, 0.135, 0.072], [-half, 0, 0]);
      root.put(trayBody, m.lid, [0, 0.067, 0], [0.177, 0.133, 0.022], [-half, 0, 0]);
      root.put(raisedLid, m.lip, [0, 0, 0]);
      root.put(lidTop, m.cellophane, [0, 0.079, 0], [0.175, 0.129, 0.079], [-half, 0, 0]);
      batch.put(root, plane, m.trays, 19, [0.008, 0.083, 0], [0.077, 0.064, 1], [-half, 0, 0]);
    }
  }
}

export function vegetables(model, m, batch) {
  herbPots(model, m, batch);
  crateRows(model, m, batch);
  cookedBeets(model, m, batch);
  pumpkin(model, m, batch);
  for (const x of [-0.565, -0.466]) {
    const { y, z } = shelves[3];
    const root = model.child([x, y + 0.053, z - 0.151], [-1.405, 0, 0]);
    root.put(trayBody, m.pack, [0, 0, 0], [0.088, 0.257, 0.051], undefined, 0x90935d);
    m.contact(model, x, y, z - 0.151, 0.149, 0.387);
    batch.put(root, trayBody, m.contents, 23, [0, 0, 0], [0.089, 0.259, 0.052]);
    batch.put(root, lidTop, m.contents, 23, [0, 0, 0.026], [0.087, 0.257, 0.05]);
    root.put(trayBody, m.clear, [0, 0, 0], [0.094, 0.265, 0.06]);
    batch.put(root, plane, m.trays, 21, [0, -0.057, 0.032], [0.079, 0.105, 1]);
    crimp(root, m, 0.092, 0.261, 0.029);
  }
}

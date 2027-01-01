import * as THREE from 'three';
import { tau } from '../../model.js';
import { covered, shape } from '../champignons/surface.js';
import rests from './rests.json' with { type: 'json' };
import harvest from './harvest.json' with { type: 'json' };
import { fillPile } from './loose.js';
import { babyPotato } from './produce.js';
import { decode } from './recipe.js';
import { stretchFilm, tray, meshWidth, meshDepth } from './tray.js';

const { cos, sin, abs, PI, max } = Math;
const floor = 0.0265;
const print = (name, build) => shape(name, build, 5);
const sacks = ['sacBleu', 'sacVert', 'sacFamille', 'sacRaclette'];

const caseBox = print('Étui plié • ail noir', (add) => {
  add(6, 1, 1, (u, v) => [u - 0.5, 1, v - 0.5, u, v], true);
  add(7, 1, 1, (u, v) => [u - 0.5, 0, v - 0.5, u, v]);
  for (const s of [-1, 1]) {
    add(7, 1, 1, (u, v) => [s * 0.5, 0.5 + s * (u - 0.5), v - 0.5, u, v, 0.83], s < 0);
    add(s < 0 ? 7 : 8, 1, 1, (u, v) => [s * (u - 0.5), 1 - v, s * 0.5, u, v, 0.94], true);
  }
  for (const s of [-1, 1]) {
    add(8, 1, 1, (u, v) => [(u - 0.5) * (1 - v), 0.5 + s * (1 - v) * 0.5,
      -0.501, u, 0.88 + 0.1 * v, 1 - 0.32 * v]);
  }
});

function blackGarlic(model, m, random) {
  for (let layer = 0; layer < 2; layer++) for (let j = -1; j <= 1; j += 2) for (let i = -2; i <= 2; i++) {
    model.put(caseBox, m.paper, [i * 0.07, floor + layer * 0.064, j * 0.067],
      [0.0665, 0.064, 0.129], [0, 0.017 * (random() - 0.5), 0], layer ? 0xffffff : 0xbcb9af);
  }
}

const punnet = print('Barquette en carton', (add) => {
  add(4, 1, 1, (u, v) => [u - 0.5, 0, v - 0.5, u, v, 0.246]);
  for (const s of [-1, 1]) {
    for (const inside of [true, false]) {
      const r = inside ? 0.487 : 0.5;
      add(4, 1, 1, (u, v) => [s * (r - 0.009 * v), 1 - v, u - 0.5, u, v, 0.82 - v * 0.21]);
      add(4, 1, 1, (u, v) => [u - 0.5, 1 - v, s * (r - 0.009 * v), u, v, 0.94 - v * 0.27]);
    }
    add(4, 1, 1, (u, v) => [s * (0.5 - 0.013 * u), 1, v - 0.5, u, v, 1.04]);
    add(4, 1, 1, (u, v) => [u - 0.5, 1, s * (0.5 - 0.013 * v), u, v, 1.04]);
  }
});

const wraps = new Map();
function wrapping(contents) {
  if (wraps.has(contents)) return wraps.get(contents);
  const p = new THREE.Vector3();
  const height = stretchFilm((sample) => {
    for (const pose of harvest[contents]) {
      const { center, scale, rotation } = decode(pose);
      center.y -= floor;
      for (const { attributes: { position } } of [babyPotato, covered(babyPotato)]) {
        for (let i = 0; i < position.count; i++) {
          sample(p.fromBufferAttribute(position, i).multiply(scale).applyQuaternion(rotation).add(center));
        }
      }
    }
  });
  const film = shape('Film tendu', (add) => {
    add(null, meshWidth, meshDepth, (u, v) => [(u - 0.5) * tray.width, height(u, v), (v - 0.5) * tray.depth], true);
  });
  // The label borrows the central 14 × 14 cells and diagonals of the
  // film itself. Only the artwork turns when the punnet faces the aisle.
  const seals = [1, -1].map((side) => shape('Pastille Miss Mignonne', (add) => {
    const angle = { trayA: -0.072, trayB: 0.097, trayC: -0.012 }[contents] * side;
    add(null, 14, 14, (u, v) => {
      const s = 0.5 + (u - 0.5) * 14 / meshWidth, t = 0.5 + (v - 0.5) * 14 / meshDepth;
      const x = (s - 0.5) * tray.width, z = (t - 0.5) * tray.depth;
      return [x, height(s, t) + 0.00015, z,
        0.5 + side * (x * cos(angle) + z * sin(angle)) / 0.056,
        0.5 + side * (z * cos(angle) - x * sin(angle)) / 0.056];
    }, true);
  }));
  const result = { film, seals };
  wraps.set(contents, result);
  return result;
}

function barquettes(model, m, random) {
  const size = [tray.width, tray.rim, tray.depth];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const yaw = 0.024 * (random() - 0.5);
    for (let k = 0; k < 3; k++) {
      const top = k === 2;
      const pack = model.child([i * 0.117, floor + k * tray.rim, j * 0.182], [0, yaw, 0]);
      pack.put(punnet, m.paper, [0, 0, 0], size, undefined, top ? 0xfff1df : 0xb99a78);
      if (!top) continue;
      // Only the upper tray is open to view. The two lower sleeves have
      // opaque bottoms and are completely covered by the tray above.
      const contents = ['trayA', 'trayB', 'trayC'][(i + j * 2 + 3) % 3];
      const { film, seals } = wrapping(contents);
      const flip = Number(random() < 0.5);
      const wrapped = pack.child([0, 0, 0], [0, flip * PI, 0]);
      wrapped.put(film, m.wrap, [0, 0, 0]);
      wrapped.put(seals[flip], m.seal, [0, 0, 0]);
      fillPile(wrapped.child([0, -floor, 0]), m, contents, random);
    }
  }
}

const bags = new Map();
function paperBag(tile) {
  if (bags.has(tile)) return bags.get(tile);
  const large = tile === 2, kraft = tile === 3;
  // A rounded die cut in the printed front. Both its lip and the weave
  // below sample the same folds as the rest of the sheet.
  const aperture = (v) => {
    const t = abs((v - 0.661) / (large ? 0.248 : 0.204));
    return 0.214 * Math.sqrt(max(0, 1 - t ** (large ? 4.1 : 3.2)));
  };
  function face(u, v) {
    const s = u * 2 - 1, e = s ** 6;
    const pinch = (1 - v) ** 5, foot = v ** 8;
    const fold = sin(27 * v + 2.7 * s + tile) * 0.037 + 0.024 * sin(59 * v + 6.4 * u);
    const x = 0.482 * s * (1 - 0.056 * foot + 0.019 * cos(11 * v) + e * fold * 0.39);
    const shoulder = 1 - 0.334 * e - 0.216 * foot + e * fold
      - 0.029 * (1 + sin(26 * u + 11 * v + tile)) * (e + foot);
    const y = shoulder * (1 - pinch) + pinch * (0.581 + 0.012 * sin(11 * u + tile));
    const z = v - 0.5 - foot * 0.024 * e + pinch * (0.014 + 0.008 * sin(u * 4.5 + tile));
    return [x, y, z, u, v, 1 - 0.13 * e + 0.048 * sin(v * 14 + tile + s * 2)];
  }
  function base(u, v) {
    // Only the single-layer family bags expose the crate through the
    // window. Curve the paper inside, keeping the folded edges seated.
    const fold = large ? 0.005 * sin(PI * u) : 0;
    return [(u - 0.5) * 0.91, max(0, 1 - 4.3 * v) ** 2 * 0.536 + fold, (v - 0.5) * 0.956, u, v, 0.71];
  }
  const gusset = (u, v) => sin(PI * u) * (0.024 + 0.064 * v ** 9 + 0.05 * (1 - v) ** 4);
  const sleeve = print('Sac en papier • ' + sacks[tile], (add, far) => {
    const cols = far ? 5 : 11, rows = far ? 16 : 32, folds = far ? 4 : 8;
    for (const side of [0, 1]) {
      add(tile, cols, rows, (u, v) => face(side ? 1 - (1 - u) * (0.5 - aperture(v)) : u * (0.5 - aperture(v)), v), true);
      add(19, folds, rows, (u, v) => {
        const a = base(side, v), b = face(side, v);
        const dart = gusset(u, v);
        return [a[0] + u * (b[0] - a[0]) + (side ? -dart : dart), a[1] + u * (b[1] - a[1]),
          a[2] + u * (b[2] - a[2]), side ? u : 1 - u, v, 0.92 - 2.51 * dart];
      }, !side);
      add(4, 2 * cols, folds, (u, v) => {
        const a = base(u, side), b = face(u, side);
        return [a[0] + v * (b[0] - a[0]) - (2 * u - 1) * gusset(v, side),
          a[1] + v * (b[1] - a[1]), a[2] + v * (b[2] - a[2]) - side * 0.009 * sin(PI * v) * sin(PI * u),
          u, v, 0.78 + v * 0.18];
      }, !side);
    }
    add(4, 2, rows, base);
    if (!kraft) {
      for (const s of [-1, 1]) {
        add(4, 1, 3, (u, v) => [s * 0.293 + 0.083 * (u - 0.5), 0.534 + 0.058 * v,
          -0.463 - v * (0.129 - 0.044 * (s > 0 ? 1 - u : u)), u, v, 0.79 + 0.17 * u]);
      }
      add(4, 12, 1, (u, v) => [(u - 0.5) * (0.669 - 0.166 * v), 0.592 + 0.197 * sin(PI * u),
        -0.592 + v * 0.044, u, v, 1.04], true);
    }
    // The line of stitches across the folded end is part of the bag.
    add(4, far ? 12 : 70, 1, (u, v) => {
      const t = 0.098 + v * 0.008 + 0.002 * cos(tau * u * 17);
      const [x, y, z] = face(u, t);
      return [x, y + 0.01, z, u, v, 2.59 + 0.47 * sin(2 * PI * u * 13)];
    }, true);
  });
  const window = shape('Maille de la fenêtre', (add, far) => {
    add(null, far ? 4 : 8, far ? 16 : 32, (u, v) => {
      const s = 0.5 + (2 * u - 1) * aperture(v);
      const [x, y, z] = face(s, v);
      return [x, y - 0.006, z, 23 * s, 30 * v];
    }, true);
  });
  bags.set(tile, { sleeve, window });
  return bags.get(tile);
}

function sacksOfPotatoes(model, m, type, random) {
  const tile = sacks.indexOf(type);
  const large = tile === 2;
  const { sleeve, window } = paperBag(tile);
  const size = [0.162, large ? 0.152 : 0.082, large ? 0.236 : 0.211];
  for (const s of [-1, 1]) for (let k = 0; k < (large ? 1 : 2); k++) {
    const index = (s > 0 ? (large ? 1 : 2) : 0) + k;
    const pack = model.child([s * 0.088, rests[type][index] / 1e6, 0.01],
      [0, (random() - 0.5) * 0.056, 0]);
    const show = large || k === 1;
    pack.put(sleeve, m.paper, [0, 0, 0], size, undefined, show ? 0xffffff : 0xc8b198);
    if (!show) continue;
    pack.put(window, m.window, [0, 0, 0], size, undefined, 0xcd6727);
    const y = large ? 0.066 : 0.002;
    // The window looks onto the upper layer. A recessed kraft liner
    // under it stands in for the weight concealed in the opaque seam.
    pack.box(m.base, [0, y / 2, 0.018], [0.12, y, 0.134]);
    fillPile(pack.child([0, y - floor, 0.018], [0, s > 0 ? PI : 0, 0]),
      m, tile === 0 ? 'sackBlue' : 'sack', random);
  }
}

export function fillPacks(model, m, type, random) {
  if (type === 'mignonne') barquettes(model, m, random);
  else if (type === 'ailNoir') blackGarlic(model, m, random);
  else sacksOfPotatoes(model, m, type, random);
}
export const paperTypes = [...sacks, 'mignonne', 'ailNoir'];

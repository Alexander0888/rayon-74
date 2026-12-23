import { tau } from '../../model.js';
import { bud, dot, loop, patch, skin, twig, variation } from './surfaces.js';

const { sin, cos, abs, pow } = Math;

// v runs from the stem (+Z) to the tip (-Z). The centre of each blade
// follows a bow. Corrugation and edge shape differ between varieties.
function blade(curl, twist, vein, scallops, loose = false) {
  return patch(10, scallops ? 25 : 15, (u, v) => {
    const side = 2 * u - 1, edge = abs(side);
    const width = pow(sin(v * Math.PI), loose ? 0.51 : 0.36);
    const teeth = scallops * (0.36 + 0.64 * sin(2.5 + 73 * v + side * 4));
    const rib = Math.exp(-113 * side * side);
    const ruffle = cos(21 * v + side) * sin(side * 11 + v * 6);
    const lip = edge * edge * (0.19 + sin(v * 13) * 0.041);
    const x = 0.5 * side * (width * (0.92 - teeth * edge) + 0.073) + twist * sin(5 * v);
    const bend = sin(3.1 * v) * curl - 0.071 * pow(v, 3);
    const y = bend + (lip + (rib * vein + ruffle * (0.052 + 0.25 * scallops)) * width + twist * side * v) * 0.48;
    return [x, y, -v + 0.026 * edge * sin(12 * v + side), u, v,
      (0.71 + 0.27 * v + 0.21 * rib + 0.061 * ruffle) * (1 - 0.145 * lip)];
  });
}

const chard = blade(0.096, -0.041, 0.094, 0);
const pak = blade(0.095, 0.052, 0.086, 0, true);
const kale = blade(0.069, 0.051, 0.09, 0.14);
const chicory = blade(0.066, -0.104, 0.07, 0.374, true);

// Rounded ribs spread from a single cut stem. The separate curved blades
// start between the ribs, keeping the pale centre visible on both sides.
function stalk(bulge) {
  return patch(10, 12, (u, v) => {
    const a = tau * u, r = 0.305 + bulge * sin(Math.PI * v) - 0.196 * v;
    return [sin(a) * r, r * cos(a) * 0.68 + 0.34 * sin(3.08 * v), -v,
      0.5 + 0.47 * sin(a), v, 0.8 + 0.2 * cos(a)];
  });
}
const stem = stalk(0.114), bulb = stalk(0.28);
function greens(crate, paint, rand, pakChoi) {
  const rows = pakChoi ? 1 : 2, cols = pakChoi ? 4 : 3;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = (i + 0.5 - cols / 2) * (0.344 / cols);
    const z = (pakChoi ? (i % 2 ? -0.115 : 0.118) : -0.014 + 0.255 * j) + 0.031 * (rand() - 0.5);
    const size = 0.912 + rand() * 0.14;
    const yaw = (pakChoi && i % 2 ? Math.PI : 0) + (rand() - 0.5) * (pakChoi ? 0.49 : 0.276);
    const head = crate.child([x, 0.133 + 0.013 * (i % 2) + 0.011 * j + (pakChoi && i === 2 ? 0.028 : 0), z],
      [0.07 + rand() * 0.068, yaw, rand() * 0.64 - 0.32, 'YXZ'], [size, size, size]);
    const length = pakChoi ? 0.137 : 0.173, width = pakChoi ? 0.097 : 0.102;
    const core = pakChoi ? skin.bulb : skin.rib;
    paint.skin(head, bud, core, [0, -0.055, -0.071], [0.057, 0.046, 0.104], undefined, 0xc3cd84);
    paint.skin(head, bulb, core, [0, -0.017, 0], [width, width, length]);
    paint.skin(head, dot, skin.heel, [0, -0.01, 0.0004], [0.026, 0.023, 1], undefined, 0xffedd4);
    const offset = tau * rand();
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4 + offset, outer = k / 9;
      const radius = 0.012 + outer * 0.014;
      const roll = -sin(a) * 0.66;
      const rib = head.child([radius * sin(a), radius * cos(a) - 0.003, -0.001 * k],
        [cos(a) * 0.144, -sin(a) * 0.09, roll, 'YXZ']);
      const petiole = length * (0.774 + 0.298 * rand());
      paint.skin(rib, stem, core, [0, 0, 0], [0.053, 0.057, petiole]);
      const tint = variation(rand, pakChoi ? 0x9ed877 : 0xe5f8d2, 0.241, 0.953);
      const h = (pakChoi ? 0.144 : 0.207) * (0.832 + 0.25 * rand());
      const tile = (pakChoi ? skin.choi : skin.bette) + (k + i + j) % 2;
      const lean = (k % 2 ? (pakChoi ? 0.083 : 0.19) : -0.101) + 0.14 * rand();
      paint.skin(rib, pakChoi ? pak : chard, tile, [0, 0.012, -petiole * ((pakChoi ? 0.557 : 0.354) + rand() * 0.252)],
        [width * (0.958 + rand() * 0.243), h, h],
        [lean, (rand() - 0.5) * 0.215 + x * 0.655 * cos(yaw), roll * 0.52 + rand() * 0.45 - 0.237], tint);
    }
  }
}

// A bunch of Catalogna has an open crown of long, narrow ribs. Their
// white crescents turn green as they bend towards the serrated leaves.
const rib = patch(8, 14, (u, v) => {
  const a = u * tau, bend = sin(3.86 * v), w = 0.71 - 0.36 * v;
  const shade = (0.75 + 0.26 * cos(a)) * (1 - 0.34 * v);
  return [sin(a) * w + 0.18 * sin(8.1 * v), w * cos(a) * 0.481 + 1.27 * bend, -v, u, v, shade];
});

function catalogna(base, paint, rand) {
  paint.skin(base, bud, skin.bulb, [0, 0, -0.074], [0.039, 0.047, 0.08], undefined, 0xeee3ab);
  paint.skin(base, dot, skin.heel, [0, 0, 0], [0.02, 0.016, 1], undefined, 0xf0c79a);
  for (let j = 0; j < 24; j++) {
    const a = j * 2.4 + rand() * 0.131;
    const r = 0.014 + rand() * 0.008;
    const l = 0.225 + 0.084 * rand(), w = 0.012 + rand() * 0.014;
    const stem = base.child([r * sin(a), r * cos(a), -rand() * 0.012],
      [0.109 * cos(a), -0.142 * sin(a), -a, 'YXZ']);
    paint.skin(stem, rib, j % 3 === 0 ? skin.rib : skin.bulb, [0, 0, 0], [w, w, l],
      undefined, variation(rand, j % 5 === 0 ? 0xb6d164 : 0xffffeb, 0.297, 1.121));
    const start = 0.084 + 0.089 * rand();
    const d = 0.342 + 0.036 * rand() - start;
    paint.skin(stem, chicory, skin.catalogna, [0, w * sin(3.86 * start / l) * 1.41, -start],
      [0.029 + 0.031 * rand(), 0.1, d], [0.225 * rand() - 0.119, 0.139 * sin(6 * a), rand() - 0.5],
      variation(rand, j % 4 ? 0x98bc59 : 0x738e44, 0.386, 0.806));
  }
  // Thin inner ribs stay visible over the white base. Each bows out
  // independently before disappearing into the tuft of leaves.
  for (let j = 0; j < 7; j++) {
    const a = j * 0.409 - 1.227;
    const offset = sin(j * 13.84);
    const axis = base.child([0.014 * sin(a), 0.011 * cos(a), -0.005],
      [0.162 * cos(a) + 0.024 * offset, -0.183 * sin(a), -a, 'YXZ']);
    const width = 0.0094 + 0.002 * offset;
    paint.skin(axis, rib, skin.rib, [0, 0, 0], [width, 0.024, 0.19 + 0.061 * offset],
      undefined, j % 2 ? 0xc5e776 : 0xf7ffb6);
  }
}

function blackKale(base, paint, m, rand) {
  for (let j = 0; j < 14; j++) {
    const a = j * 2.4 + rand() * 0.25, radius = 0.013 + rand() * 0.012;
    const stem = base.child([radius * sin(a), radius * cos(a), -0.025 * rand()],
      [cos(a) * 0.088, -sin(a) * 0.101, -0.46 * sin(a), 'YXZ']);
    stem.put(twig, m.produce, [0, 0.003, -0.106], [0.005, 0.211, 0.005], [1.57, 0, 0], 0x94af56);
    paint.skin(stem, kale, skin.kale, [0, 0.002, -0.048], [0.061, 0.222, 0.234 + rand() * 0.062],
      [0.016, 0.037 * cos(a), -0.61 * sin(a)], variation(rand, 0xc9eabc, 0.39, 0.754));
  }
  base.put(loop, m.pack, [0, 0, -0.056], [0.038, 0.038, 0.077], undefined, 0xe45217);
}

export function leafyGreens(crate, paint, m, type, rand) {
  if (type === 'bette' || type === 'choi') return greens(crate, paint, rand, type === 'choi');
  const dark = type === 'kale';
  const count = dark ? 2 : 4;
  for (let i = 0; i < count; i++) {
    const sign = dark && !i ? -1 : 1;
    const z = (i + 0.5 - count / 2) * 0.133 + 0.017 * (rand() - 0.5);
    const yaw = sign * Math.PI / 2 + (rand() - 0.5) * 0.188;
    const base = crate.child([(0.133 + 0.026 * rand()) * sign, 0.161 + 0.014 * rand(), z], [0.024 + 0.035 * sin(i * 3.63), yaw, 0.097 * cos(i * 3.2), 'YXZ']);
    paint.skin(crate, bud, dark ? skin.kale : skin.catalogna, [0, 0.088, z],
      [0.185, 0.066, 0.09], [0, 0, 0.06], dark ? 0x95a492 : 0x6a8026);
    if (dark) blackKale(base, paint, m, rand);
    else catalogna(base, paint, rand);
  }
}

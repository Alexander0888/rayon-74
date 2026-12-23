import { tau } from '../../model.js';
import { bud, dot, globe, skin, variation } from './surfaces.js';

const turnip = globe(19, 14, (x, y, z, a) => {
  const wobble = 1 + 0.027 * Math.cos(3 * a + y) + 0.011 * Math.sin(7 * a - y * 1.6);
  const r = wobble * (1 + 0.115 * y);
  const stem = Math.max(0, (y - 0.945) * 1.67);
  const tail = Math.min(0, (y + 0.97) * 3.68);
  return [x * r + 0.035 * y, y - stem + tail, z * r, 1 - 1.95 * stem];
});
const rough = globe(18, 13, (x, y, z, a) => {
  const b = Math.sin(7 * a + 3 * y) * Math.cos(11 * y) + 0.51 * Math.sin(12 * x - 9 * z);
  const sw = 1 + 0.047 * b - 0.08 * y;
  return [x * sw, y + 0.04 * b, z * sw + 0.045 * x, 0.99 + b * 0.072];
});
const knuckle = globe(11, 10, (x, y, z, a) => {
  const r = 1 + 0.12 * Math.cos(y * 8 - a) - 0.16 * Math.sin(3 * y);
  return [x * r, y, z * r + 0.38 * y * y - 0.1];
});
const red = globe(20, 13, (x, y, z, a) => {
  const r = 1 + 0.024 * Math.cos(5 * a + y * 1.8) + 0.011 * Math.sin(x * 12 - y * 8);
  return [x * r, y + 0.03 * x, z * r, r];
});

// Bottom layer, top layer and radii, in metres. Keep some clearance
// for the rim, and nest the smaller upper rows in the hollows below.
const roots = {
  navet: [4, 3, 0.046, 0.053, 0.045, turnip],
  boule: [5, 4, 0.036, 0.037, 0.036, turnip],
  rave: [3, 2, 0.063, 0.062, 0.065, rough],
  rouge: [3, 2, 0.061, 0.057, 0.063, red],
  celeri: [3, 2, 0.059, 0.061, 0.064, rough],
  topinambour: [7, 5, 0.021, 0.033, 0.0195, knuckle],
  betterave: [4, 3, 0.0455, 0.049, 0.045, turnip],
};

function stem(root, paint, random, purple) {
  const pos = purple ? 0.96 : 0.885, size = purple ? 0.29 : 0.16;
  const angle = -Math.PI / 2;
  paint.skin(root, bud, skin.heart, [0, pos, 0], [size, 0.105, size * 0.92], undefined, 0x745521);
  paint.skin(root, dot, skin.heart, [0, pos + 0.097, 0], [size * 0.97, size * 0.93, 1], [angle, 0, random() * tau]);
}

export function rootVegetables(crate, paint, type, random) {
  const [nx, nz, rx, ry, rz, shape] = roots[type];
  const large = nx === 3;
  const tiny = type === 'topinambour', redCabbage = type === 'rouge', round = type === 'boule';
  const layers = tiny || round ? 3 : 2;
  const dx = 0.346 / nx, dz = 0.254 / nz;
  for (let layer = 0; layer < layers; layer++) {
    const top = layer === layers - 1;
    const fewer = layer === 1 && round;
    const cols = nx - (fewer ? 1 : 0), rows = nz - (fewer ? 1 : 0);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = (i - (cols - 1) / 2 + (top ? 0.298 : 0.155) * (random() - 0.5)) * dx;
      const z = (j - (rows - 1) / 2 + (top ? 0.298 : 0.155) * (random() - 0.5)) * dz;
      const y = (tiny ? 0.055 : round ? 0.056 : large ? 0.085 : 0.072)
        + layer * (tiny ? 0.037 : round ? 0.047 : large ? 0.081 : 0.067) + (top ? 0.035 : 0.008) * random();
      const size = (top ? 0.906 : 0.96) + random() * (top ? 0.243 : 0.114);
      const tilt = tiny ? 0.77 + random() * 1.54 : random() * (redCabbage || round ? 2.85 : 2.125);
      const piece = crate.child([x, y, z], [tilt, tau * random(), random() * 0.36 - 0.18, 'YXZ'],
        [rx * size, ry * size * (0.91 + 0.15 * random()), rz * size]);
      const variant = skin[type] + (!tiny && random() > (round ? 0.73 : 0.47) ? 1 : 0);
      const tint = variation(random, 0xffffff, 0.243, top ? 1.014 : 0.578 + layer * 0.19);
      paint.skin(piece, shape, variant, [0, 0, 0], undefined, undefined, tint);
      if (!top) continue;
      if (tiny) {
        paint.skin(piece, bud, variant, [0.64, 0.21, 0.26], [0.59, 0.39, 0.66], [0.24, 0, -0.33], tint);
      } else if (type === 'celeri') {
        for (let k = 0; k < 6; k++) {
          const a = k * 2.4;
          paint.skin(piece, bud, skin.celeri2, [0.57 * Math.sin(a), -0.62, 0.57 * Math.cos(a)],
            [0.286, 0.32 + 0.2 * random(), 0.27], [0.19, a, 0], tint);
        }
      } else if (redCabbage || random() < 0.29 && variant !== skin.boule2) {
        stem(piece, paint, random, redCabbage);
      }
    }
  }
  // Set the last pieces into the spaces between four neighbouring roots.
  const ridge = large ? 2 : tiny ? 7 : round ? 6 : 3;
  for (let j = 0; j < ridge; j++) {
    const x = large ? (j - 0.5) * dx : (j + 0.5 - ridge / 2) * (tiny ? 0.042 : round ? 0.049 : 0.087);
    const z = (random() - 0.5) * (large ? 0.038 : tiny ? 0.145 : 0.041) + (large || tiny ? 0 : j % 2 ? 0.057 : -0.054);
    const d = 0.848 + 0.16 * random();
    const face = skin[type] + (tiny || j % 2 === 0 || round && j !== 3 ? 0 : 1);
    paint.skin(crate, shape, face, [x, (large ? 0.241 : tiny ? 0.166 : round ? 0.207 : 0.198) + 0.012 * random(), z],
      [rx * d, ry * d, rz * d], [random() * 1.31, random() * tau, 1.2 * random(), 'YXZ']);
  }
}

import { plane, tau } from '../../model.js';
import { bud, globe, patch, print, variation } from './surfaces.js';

const { cos, sin } = Math;
const bulb = globe(12, 9, (x, y, z, a) => {
  const d = 1 + 0.061 * sin(a * 6) - 0.135 * y;
  return [x * d, y + 0.32 * Math.max(0, y) ** 8, z * d];
});
const mesh = patch(14, 10, (u, v) => {
  const a = u * tau, r = Math.pow(sin(v * Math.PI), 0.269);
  return [sin(a) * r, cos(a) * r, 1 - 2 * v];
});
const bag = patch(9, 13, (u, v) => {
  const x = u - 0.5, z = 0.5 - v;
  const h = (1 - Math.pow(x * 2, 6)) * (1 - Math.pow(z * 2, 6));
  return [x, h * 0.83 + sin(31 * u + 6 * v) * 0.08, z, u, v, 0.76 + 0.24 * h];
});

function nets(crate, paint, rand, garlic) {
  for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
    const parcel = crate.child([(i - 1) * 0.112, 0.084 + k * 0.081, (j - 0.5) * 0.263],
      [0.12 - rand() * 0.22, 0.27 - rand() * 0.54, rand() * 0.33]);
    for (let n = -1; n <= 1; n++) {
      paint.goods(parcel, bulb, garlic ? print.garlic : print.potato, [0, 0, n * 0.071],
        [0.045, 0.039, 0.042], [rand() * tau, 0, 0.26], variation(rand, garlic ? 0xfff9ea : 0xffbc62));
    }
    paint.goods(parcel, mesh, print.net, [0, 0, 0], [0.052, 0.048, 0.132], undefined, garlic ? 0xfff6ea : 0xffc570);
    paint.goods(parcel, plane, garlic ? print.garlicTag : print.tag, [0, 0.05, -0.013],
      [0.071, 0.045, 1], [-1.57, 0.08, 0.24]);
  }
}

export function potatoEnd(crate, m, paint, col, front, rand) {
  if (col === 5 || !front && col === 4) {
    nets(crate, paint, rand, col === 5);
  } else if (!front && col === 2 || front && col === 1) {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
      const p = crate.child([(i - 0.5) * 0.176, 0.108, (j - 1) * 0.184], [0.119, 0.115 - rand() * 0.23, 0]);
      p.box(m.pack, [0, 0, 0], [0.166, 0.135, 0.173], undefined, front ? 0x86a038 : 0xc29773);
      paint.goods(p, bag, front ? print.greenBag : print.paper, [0, 0.062, 0], [0.17, 0.047, 0.18]);
    }
  } else {
    const onion = col >= 3;
    const cols = onion ? 5 : 4;
    for (let j = 0; j < 7; j++) for (let i = 0; i < cols; i++) {
      const x = (i + 0.5 - cols / 2 + (rand() - 0.5) * 0.17) * 0.35 / cols;
      const z = (j - 3) * 0.078 + 0.018 * (rand() - 0.5);
      const r = (onion ? 0.036 : 0.044) * (0.9 + 0.18 * rand());
      const face = onion ? (rand() < 0.5 ? print.onion2 : print.onion) : print.potato;
      paint.goods(crate, onion ? bulb : bud, face, [x, 0.12 + 0.044 * rand(), z],
        [r, r * 0.951, r * 1.07], [rand() * 1.41, rand() * tau, rand()], variation(rand, 0xffffff, 0.329));
    }
  }
}

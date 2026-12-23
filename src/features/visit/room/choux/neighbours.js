import { lathe, Model, plane, randomSource, ring, tau, tubes } from '../../model.js';
import { batch, bud, globe, patch, print, twig, variation } from './surfaces.js';

const { cos, sin, abs } = Math;
const aubergine = globe(13, 10, (x, y, z) => {
  const d = 1 + 0.29 * z;
  return [x * d + z * z * 0.33, y * d, z];
});
const zucchini = globe(10, 10, (x, y, z) => {
  const d = 1 + 0.73 * z * z + 0.13 * z;
  return [x * d + 0.39 * z * z, y * d, z];
});
const pepper = globe(16, 10, (x, y, z, a) => {
  const d = 1.1 + 0.135 * sin(4 * a) + 0.162 * y;
  return [x * d, y * (1.11 - 0.32 * abs(y) ** 12), z * d];
});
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

function packagedVegetable(root, m, materials, paint, type, wide = false) {
  const herb = type === 'herbs', plum = type === 'aubergine';
  const w = wide ? 0.161 : 0.134, d = herb ? 0.318 : 0.235;
  if (!herb) {
    root.box(materials.label, [0, -0.023, 0], [w, 0.009, d], undefined, 0xa78c66);
    for (const s of [-1, 1]) {
      root.box(materials.label, [s * w * 0.492, -0.011, 0], [0.003, 0.025, d], undefined, 0xccb790);
      root.box(materials.label, [0, -0.011, s * d * 0.491], [w, 0.025, 0.003], undefined, 0xccb790);
    }
  }
  if (herb) paint.goods(root, bag, print.herbs, [0, -0.069, 0], [w, 0.145, d]);
  else {
    for (const side of [-1, 1]) {
      const tray = root.child([side * w * 0.231, 0.017, 0], [0, side === 1 ? Math.PI : 0, 0]);
      paint.goods(tray, plum ? aubergine : zucchini, plum ? print.aubergine : print.zucchini,
        [0, 0, 0], [w * 0.203, 0.04, d * 0.48]);
      tray.put(twig, m.produce, [0.009, 0, -d * 0.441], [0.012, 0.027, 0.013], [1.57, 0, 0], 0x698435);
    }
    root.box(m.cream, [0, 0.059, 0.015], [0.056, 0.001, 0.041]);
    for (let i = 0; i < 12; i++) root.box(m.charcoal, [-0.015 + i * 0.0027, 0.06, 0.018], [0.0011, 0.0003, 0.014]);
  }
  root.put(bag, materials.cellophane, [0, -0.01, 0], [w * 1.133, 0.114, d * 1.14]);
}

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

// Only the reverse side visible above the choux and from the two ends.
export function reverseSide(crate, m, paint, type, rand) {
  const long = type === 'squash' || type === 'aubergine', tomato = type === 'tomato';
  const cols = type === 'squash' ? 6 : type === 'aubergine' ? 5 : tomato ? 4 : 3;
  const rows = long ? 2 : tomato ? 6 : 5;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const piece = crate.child([(i + 0.5 - cols / 2 + 0.14 * (rand() - 0.5)) * (0.352 / cols),
      0.131 + rand() * 0.042, (j + 0.5 - rows / 2) * (0.551 / rows)],
      [(rand() - 0.5) * (long ? 0.15 : 1.82), long ? (rand() - 0.5) * 0.179 : tau * rand(), 0.41 * rand()]);
    if (long) {
      const dark = type === 'aubergine';
      paint.goods(piece, dark ? aubergine : zucchini, dark ? print.aubergine : print.zucchini,
        [0, 0, 0], [dark ? 0.034 : 0.028, 0.037, 0.132], undefined, variation(rand));
      piece.put(twig, m.produce, [0.012, 0, -0.121], [0.012, 0.028, 0.014], [1.57, 0, 0], 0x728332);
    } else {
      const color = type === 'yellow' ? 0xffb203 : type === 'pepper' && i % 2 ? 0x4a8428 : 0xe62411;
      const r = tomato ? 0.045 : 0.049;
      piece.put(tomato ? bud : pepper, m.produce, [0, 0, 0], [r, tomato ? 0.042 : 0.061, r], undefined, variation(rand, color, 0.27));
      piece.put(twig, m.produce, [0, r, 0], [0.006, 0.021, 0.006], [0.15, 0, 0.36], 0x507123);
      for (let k = 0; k < 3; k++) {
        piece.put(bud, m.produce, [0, r * 0.886, 0], [0.023, 0.004, 0.005], [0, k * 1.047, 0], 0x57852b);
      }
    }
  }
}

// Round wicker baskets at the junction of the two sides of the island.
const wicker = lathe([[0.004, 0.003], [0.15, 0.003], [0.163, 0.036], [0.202, 0.568], [0.231, 0.658],
  [0.236, 0.7], [0.229, 0.7], [0.216, 0.667], [0.193, 0.619], [0.001, 0.602]], 32);
for (let i = 0; i < wicker.attributes.uv.count; i++) {
  wicker.attributes.uv.setY(i, wicker.attributes.position.getY(i) * 4.52);
}
const trim = tubes([ring(0.233, 0.7), ring(0.232, 0.686), ring(0.161, 0.018)], 0.007, 6);
function straw(body, m, rand) {
  for (let j = 0; j < 97; j++) {
    const a = j * 2.4, r = 0.185 * Math.sqrt(j / 97);
    body.box(m.reed, [r * cos(a), 0.639 + 0.019 * rand(), r * sin(a)],
      [0.054 + 0.042 * rand(), 0.002, 0.006], [rand(), 0.62 * rand() - a + 1.2, 0.27 * rand()], variation(rand, 0xffe3b5, 0.4));
  }
}

export function vegetableBaskets(m, materials) {
  const model = new Model(), rand = randomSource(453), paint = batch(materials);
  for (const dx of [-0.252, 0.252]) for (const dz of [-0.242, 0.242]) {
    const herb = dx > 0 && dz > 0;
    const type = herb ? 'herbs' : dx > 0 ? 'aubergine' : 'zucchini';
    const h = dx < 0 && dz > 0 ? 0.786 : 0.672;
    const p = model.child([dx, 0, dz], [0, herb ? 1.13 : dx > 0 ? 2.11 : 2.63, 0]);
    const body = p.child([0, 0, 0], undefined, [1, h / 0.7, 1]);
    materials.contact(p, 0, 0.011, 0, 0.549, 0.555);
    body.put(wicker, m.wicker, [0, 0, 0], undefined, undefined, 0x805c43);
    body.put(trim, m.reed, [0, 0, 0]);
    body.put(bud, m.reed, [0, 0.614, 0], [0.208, 0.034, 0.209]);
    straw(body, m, rand);
    const rows = herb ? [2, 1] : [2, 2, 1];
    rows.forEach((count, row) => {
      for (let i = 0; i < count; i++) {
        const pack = p.child([(i + 0.5 - 0.5 * count) * 0.147, h + 0.041 + (herb ? 0.028 : 0.069) * (row - 1),
          (i - 0.5) * 0.034 + 0.043 * (1 - row)], [0.168 + 0.265 * rand(), 0.63 * (rand() - 0.5), 0.236 * (rand() - 0.5)]);
        packagedVegetable(pack, m, materials, paint, type, herb);
      }
    });
    if (!herb && (dx > 0 || dz < 0)) {
      const card = p.child([0, h - 0.018, 0.24], [-0.31, 0, 0]);
      card.box(m.frame, [0, 0, 0], [0.143, 0.107, 0.006]);
      card.box(m.pack, [0, 0.044, 0.004], [0.137, 0.012, 0.001], undefined, 0xb31e26);
      m.letters(card, dx > 0 ? 'Aubergine' : 'Courgettes', [0, 0.019, 0.004], 0.121, 0.029, 'white');
    }
  }
  paint.finish();
  return model;
}

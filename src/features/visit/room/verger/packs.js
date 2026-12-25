import { shape } from '../champignons/surface.js';
import { fruitBatch } from './fruit.js';

const band = shape('Anse en carton', (add) => {
  add(null, 1, 14, (u, v) => {
    const t = v * 2 - 1;
    return [(u - 0.5) * (0.016 + 0.012 * t ** 8), 0.126 - 0.043 * t ** 6, 0.052 * t];
  });
});
const swiss = shape('Bandeau suisse', (add) => {
  add(28, 1, 1, (u, v) => [u - 0.5, 0.5 - v, 0, u, v], true);
}, 8);
const ticket = shape('Étiquette Gala', (add) => {
  add(19, 1, 1, (u, v) => [(u - 0.5) * 0.077, 0.11534, (v - 0.5) * 0.051, u, v], true);
}, 8);

// The veneer rounds off towards the rim. Dimensions are in metres.
function contour(u, power, w, d) {
  const a = u * Math.PI * 2;
  const x = Math.sin(a), z = Math.cos(a);
  const radius = (Math.abs(x) ** power + Math.abs(z) ** power) ** (-1 / power);
  return [x * radius * w, z * radius * d];
}

const veneer = shape('Barquette de bois', (add, far) => {
  const n = far ? 36 : 72;
  add(null, n, 1, (u, v) => {
    const [x, z] = contour(u, 14, 0.131, 0.082);
    return [x * v, 0.0025, z * v, v, u, 0.91];
  }, true);
  add(null, n, 3, (u, v) => {
    const [x, z] = contour(u, 14 - v * 4, 0.131 + 0.0025 * v, 0.082 + 0.0024 * v);
    return [x, 0.055 * v, z, u, v, 0.72 + 0.28 * v + 0.042 * Math.sin(76 * u)];
  }, false, true);
  add(null, n, 1, (u, v) => {
    const [x, z] = contour(u, 14, 0.131, 0.082);
    return [x * v, 0, z * v, v, u, 0.56];
  });
});
const trim = shape('Liseré vert', (add, far) => {
  add(null, far ? 36 : 72, 1, (u, v) => {
    const [x, z] = contour(u, 10, 0.1339, 0.0848);
    return [x, 0.0514 + 0.004 * v, z];
  }, false, true);
});

// The lower film leaves the rim vertically, pulls in over the fruit and
// flattens at the ticket. Four level patches support the transverse tray.
const filmProfile = [
  [1, 0.055, 10], [1, 0.079, 7.8], [0.995, 0.088, 6.7],
  [0.982, 0.095, 5.9], [0.961, 0.101, 5.2], [0.923, 0.106, 4.7],
  [0.876, 0.11, 4.2], [0.803, 0.1123, 4.1], [0.734, 0.1142, 4],
  [0.626, 0.1151, 4], [0.522, 0.1151, 4], [0.389, 0.1151, 4], [0, 0.1151, 4],
];
const wrap = shape('Film tendu', (add, far) => {
  add(null, far ? 36 : 72, filmProfile.length - 1, (u, v) => {
    const [r, h, power] = filmProfile[Math.round(v * (filmProfile.length - 1))];
    const [x, z] = contour(u, power, 0.1338 * r, 0.0847 * r);
    const pull = Math.max(0, r - 0.68);
    const crease = Math.sin(173 * u + 7 * v) * Math.sin(44 * u + 12 * v);
    return [x, h + 0.0015 * pull * crease, z, 0.5 + x / 0.268, 0.5 + z / 0.17];
  }, false, true);
});

function galaTray(tray, m, rand, turn) {
  tray.put(veneer, m.veneer, [0, 0, 0]);
  tray.put(trim, m.green, [0, 0, 0]);
  for (const end of [-1, 1]) {
    const joint = tray.child([end * 0.095, 0.027, -0.0836], [-0.043, 0, 0]);
    joint.box(m.kraft, [0, 0, 0], [0.012, 0.047, 0.001]);
    for (const y of [-0.011, 0.011]) joint.box(m.lip, [0, y, -0.0007], [0.0055, 0.0006, 0.0004]);
  }
  fruitBatch(tray, m, 'galaPack', 'galaPack', rand);
  tray.put(wrap, m.film, [0, 0, 0]);
  tray.put(ticket, m.paper, [0, 0, 0], undefined, [0, turn, 0]);
}

export function galaCrate(crate, m, rand) {
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    const tray = crate.child([0.0873 * dx, 0.0265, 0.136 * dz], [0, dx * dz * Math.PI / 2, 0]);
    galaTray(tray, m, rand, -0.46 + rand() * 0.92);
  }
  const display = crate.child([0.005, 0.14185, 0.013], [0, -0.159, 0]);
  galaTray(display, m, rand, -0.241);
}

// The ten open paper baskets each have two folded gussets on either end.
// Their flat feet rest on a corrugated pad, under the white carrying strap.
export function pearBaskets(crate, m, rand) {
  crate.box(m.kraft, [0, 0.0445, 0], [0.35, 0.036, 0.548]);
  for (let i = 0; i < 10; i++) {
    const x = (i % 2 - 0.5) * 0.175, z = (Math.floor(i / 2) - 2) * 0.109;
    const basket = crate.child([x, 0.0625, z]);
    basket.box(m.kraft, [0, 0.001, 0], [0.167, 0.002, 0.102]);
    for (const side of [-1, 1]) {
      basket.box(m.carton, [0.0845 * side, 0.042, 0], [0.0013, 0.084, 0.103], [0, 0, -side * 0.027]);
      basket.box(m.carton, [0, 0.042, 0.0518 * side], [0.168, 0.084, 0.0012], [0.015 * side, 0, 0]);
      basket.box(m.kraft, [0.08372 * side, 0.038, 0], [0.00028, 0.073, 0.101], [0, 0, -side * 0.027]);
      basket.box(m.kraft, [0, 0.038, 0.051 * side], [0.166, 0.073, 0.00028], [0.015 * side, 0, 0]);
      basket.put(swiss, m.paper, [0.039, 0.052, 0.0531 * side], [0.063, 0.033, 1], [0, side < 0 ? Math.PI : 0, 0]);
      for (const end of [-1, 1]) {
        basket.box(m.carton, [0.081 * end, 0.075, side * 0.047], [0.012, 0.017, 0.001],
          [0, end * side * Math.PI / 4, 0]);
      }
    }
    basket.put(band, m.carton, [0, 0, 0]);
    fruitBatch(basket, m, i === 1 || i === 3 ? 'poiresVertes' : 'poiresPanier', 'panier' + i, rand);
  }
}

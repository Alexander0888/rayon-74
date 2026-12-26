import { lathe, randomSource, tau } from '../../model.js';
import { patches } from '../fourM/surface.js';

const height = 137;
export const jarHeight = height / 1000;

// Dimensions in mm. A flat foot bridges four rolled lid rims on the second tier.
const glass = lathe([
  [0, 2], [36, 2], [39, 0], [44, 0], [47, 2], [48.5, 5], [49, 9],
  [49, 23], [50, 28], [50, 86], [49, 91], [49, 103], [48, 108],
  [44, 111], [43, 113], [44.8, 115], [44.8, 117], [43, 118], [43, 125],
], 40).scale(0.001, 0.001, 0.001);
// The four pressed corners are only visible above and below the paper.
const wall = glass.attributes.position;
for (let i = 0; i < wall.count; i++) {
  const y = wall.getY(i), a = glass.attributes.uv.getX(i) * tau;
  if ((y > 0.09 && y < 0.107) || (y > 0.008 && y < 0.024)) {
    const k = 1 - 0.022 * Math.sin(2 * a) ** 16;
    wall.setXYZ(i, k * wall.getX(i), y, k * wall.getZ(i));
    // Keep the normals identical on both sides of the lathe's UV seam.
    const normal = glass.attributes.normal;
    const turn = 0.704 * Math.sin(2 * a) ** 15 * Math.cos(2 * a);
    const r = Math.hypot(normal.getX(i), normal.getZ(i));
    normal.setXYZ(i, r * Math.sin(a + turn), normal.getY(i), r * Math.cos(a + turn));
  }
}

const lid = lathe([
  [42, 122], [45.6, 122], [46.3, 123], [46, 124], [46, 135],
  [45, height], [41, height], [39, 135.5], [34, 135.5], [33, 136], [0, 136],
], 34).scale(0.001, 0.001, 0.001);

// One die-cut paper sleeve with a window around the rear seam. The second
// island of the same print follows the neck and bends over the lid edge.
function packaging() {
  const paper = patches();
  function panel(profile, angle, columns, left, right, offset = 0, peak = false) {
    paper.add(columns, profile.length - 1, (u, v) => {
      let [r, y, pixel] = profile[Math.round(v * (profile.length - 1))];
      if (peak && v === 1) {
        const cut = Math.abs(u - 0.5) * 94;
        pixel += cut;
        y -= cut / 10;
      }
      const a = offset + (u - 0.5) * angle;
      return [r * Math.sin(a) / 1000, y / 1000, r * Math.cos(a) / 1000,
        (left + u * (right - left)) / 3072, 1 - pixel / 704];
    });
  }
  panel([[50.36, 30, 660], [50.36, 86, 100]], 5.65, 64, 1, 2839);
  panel([[50.36, 86, 100], [49.35, 91, 50], [49.35, 95.8, 2]], 0.78, 10, 1224, 1616, 0, true);
  panel([[49.4, 93, 518], [49.4, 103, 411], [48.4, 108, 356], [45.4, 112, 305],
    [45.4, 119, 228], [46.7, 123, 184], [46.4, 135, 55], [45.5, 136.8, 45]],
  0.345, 4, 2871, 3034, Math.PI);
  return paper.finish();
}

const sleeve = packaging();

// The stem texture is the lower 976 rows of the 2304 × 1488 print.
// Keep the cutting coordinates in pixels from the original sheet.
function polar(a, r, y, x, t, light = 1) {
  return [Math.sin(a) * r / 1000, y / 1000, Math.cos(a) * r / 1000, x / 2304, (1488 - t) / 976, light];
}

// Keep the pale fibres on each curved face. The ends roll into the darker
// inner layer, with a different slope, length and cut on each piece.
function filling() {
  const mesh = patches(), rand = randomSource(152838);
  function ring(profile, left = 3, right = 2301) {
    mesh.add(24, profile.length - 1, (u, v) => {
      const [r, y, t, shade] = profile[Math.round(v * (profile.length - 1))];
      return polar(u * tau, r, y, left + u * (right - left), t, shade);
    });
  }
  ring([[0, 4, 1326, .48], [36, 4, 1326, .48], [42, 3, 1356, .68], [47, 3.6, 1333, .85], [48, 8, 1284, .93]]);
  ring([[48, 8, 930, .82], [46.2, 31, 759, .93], [46.2, 81, 729, .84],
    [46.2, 104, 523, .96], [44, 108, 522, .79]], 200, 2296);
  ring([[44, 108, 1484, .72], [41.1, 110.5, 1463, .88], [41.1, 123.7, 1366, .8]]);
  for (const top of [false, true]) {
    const count = top ? 8 : 9;
    for (let i = 0; i < count; i++) {
      const angle = (i + 0.5) * tau / count;
      const span = (0.89 + 0.1 * rand()) * tau / count;
      const centre = (top ? 93 : 21) + 6 * (rand() - .5);
      const slope = (rand() - 0.5) * (top ? 19 : 13);
      const half = (top ? 10.7 : 9.4) + 2 * rand() - Math.abs(slope) * .64;
      const tile = Math.floor(rand() * 4), light = .87 + .24 * rand();
      mesh.add(6, 4, (u, v) => {
        const x = 2 * u - 1, y = 2 * v - 1;
        const a = angle + x * span * .5 * (1 - .11 * y ** 6);
        const height = centre + slope * x + half * y * (1 - .15 * x ** 6) + .72 * x * x;
        const edge = Math.max(x ** 8, y ** 8);
        const r = 47.45 - 1.8 * edge + .22 * y * y + .15 * Math.cos(v * 15);
        return polar(a, r, height, 204 + 528 * tile + 504 * u, 1268 - v * 294, light * (1 - .21 * edge));
      });
    }
  }
  return mesh.finish();
}

function rearStalk() {
  const mesh = patches();
  // The uncovered panel beneath the seal shows a longer vertical stalk.
  mesh.add(8, 4, (u, v) => polar(Math.PI + (u - .5) * .9, 47 + .4 * Math.sin(u * 13),
    27 + 55 * v, 1266 + 492 * v, 975 + 287 * u, .96));
  return mesh.finish();
}

const stems = filling(), rear = rearStalk();
const origin = [0, 0, 0];
// Allow for the pressed corners of the glass at any rotation of the filling.
const inset = [0.98, 1, 0.98];

export function cardonJar(root, goods, spin) {
  root.put(stems, goods.cardon, origin, inset, [0, spin, 0]);
  root.put(rear, goods.cardon, origin, inset);
  root.put(glass, goods.brine, origin);
  root.put(sleeve, goods.cardonPaper, origin);
  root.put(lid, goods.lid, origin);
}

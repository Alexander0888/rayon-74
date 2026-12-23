import * as THREE from 'three';
import { cylinder, lathe, randomSource, tau } from '../../model.js';
import { caseBack, shelves } from './layout.js';
import { patches } from './surface.js';

const yellow = 0xffc911, crimson = 0xa80f46, violet = 0x731653, green = 0x086450;
const white = 0xf1efe3, caramel = 0x954416, ink = 0x15151b, cream = 0xf8e1b2;

// Diameter, height (including cap), sauce, cap, label, bottle profile.
// Only the faces and lid colours are used for identification.
const assortment = [
  [73, 238, 0xf8dfbd, yellow, 0, 'round'],
  [62, 198, 0xe2bd7f, crimson, 1, 'round'],
  [61, 199, 0xefaa5c, 0xcd5624, 2, 'round'],
  [66, 187, 0xcb6d0e, white, 3, 'jar'],
  [64, 213, caramel, 0x1842a1, 4, 'round'],
  [64, 213, 0xf7f1d6, 0x1842a1, 13, 'round'],
  [59, 222, 0xf7edc9, ink, 5, 'long'],
  [59, 222, 0xe9d699, ink, 5, 'long'],
  [50, 187, 0xe49703, 0xf0550f, 6, 'glass'],
  [50, 187, 0x291210, 0x112026, 7, 'glass'],
  [50, 187, 0x74380a, green, 8, 'glass'],
  [50, 187, 0x964e11, 0xc78019, 9, 'glass'],
  [65, 216, cream, violet, 10, 'ribbed'],
  [65, 216, 0xe7c98b, green, 11, 'ribbed'],
  [65, 216, cream, violet, 10, 'ribbed'],
  [65, 216, cream, violet, 10, 'ribbed'],
  [65, 216, 0x9c431c, violet, 12, 'ribbed'],
  [65, 216, cream, violet, 10, 'ribbed'],
  [72, 252, 0xf6e1c6, violet, 10, 'ribbed'],
];

export function bottleLanes() {
  const { y, z } = shelves[0];
  const left = -1.857, right = -0.637;
  const gap = (right - left - assortment.reduce((w, b) => w + b[0] / 1000, 0)) / (assortment.length - 1);
  let edge = left;
  return assortment.map(([d, h, sauce, cap, label, shape]) => {
    const r = d / 2000, x = edge + r;
    edge += 2 * r + gap;
    const step = 2 * r + 0.005;
    const count = Math.floor((z - caseBack - 0.018) / step);
    return { x, y, z: z - r - 0.009, r, h: h / 1000, cap, sauce, label, shape, step, count };
  });
}

const grooves = [];
for (let i = 0; i < 5; i++) {
  const a = 0.46 + i * 0.074;
  grooves.push([1, a], [0.942, a + 0.012], [0.99, a + 0.019], [1, a + 0.066]);
}
function bottle(neck, shoulder, labelStart, labelHeight) {
  const wall = [[0, 0.005], [0.75, 0.005], [0.88, 0], [0.96, 0.006], [1, 0.02], ...shoulder,
    [neck - 0.07, 0.904], [neck - 0.045, 0.917], [neck - 0.045, 0.934], [0, 0.934]];
  return {
    full: lathe(wall, 22), back: lathe([wall[0], wall[3], wall[4], shoulder[0], ...shoulder.slice(-3),
      [neck - 0.08, 0.93], [0, 0.93]], 11),
    neck, labelStart, labelHeight,
  };
}
const shapes = {
  round: bottle(0.435, [[1, 0.649], [0.995, 0.69], [0.923, 0.743], [0.75, 0.79], [0.505, 0.82], [0.377, 0.858]], 0.136, 0.462),
  long: bottle(0.451, [[1, 0.626], [0.966, 0.653], [0.885, 0.67], [0.485, 0.676], [0.398, 0.686]], 0.067, 0.517),
  glass: bottle(0.648, [[1, 0.648], [0.963, 0.69], [0.659, 0.766], [0.586, 0.81]], 0.084, 0.513),
  jar: bottle(0.671, [[1, 0.742], [0.958, 0.767], [0.613, 0.848], [0.602, 0.88]], 0.11, 0.516),
  ribbed: bottle(0.422, [[1, 0.438], ...grooves, [1, 0.831], [0.946, 0.848], [0.421, 0.864], [0.36, 0.875]], 0.05, 0.377),
};

const sleeve = patches();
sleeve.add(24, 1, (u, v) => {
  const a = (u - 0.5) * 4.38;
  return [Math.sin(a), v, Math.cos(a), u, v, 0.7 + 0.3 * v];
});
const band = sleeve.finish();
const ribCap = lathe([[0, 0], [1, 0], [1, 0.14], [0.95, 0.18], [0.951, 0.224], [1, 0.24], [1, 0.896],
  [0.98, 0.944], [0.916, 0.99], [0.802, 1], [0.778, 0.962], [0, 0.962]], 24);
const seal = new THREE.CircleGeometry(1, 24);

export function dressings(model, m, batch, distant = false) {
  const rand = randomSource(61689);
  const lanes = bottleLanes();
  for (const lane of lanes) {
    const { x, y, r, h, cap, sauce, label, shape, count, step } = lane;
    const { full, back, neck, labelStart, labelHeight } = shapes[shape];
    for (let j = 0; j < count; j++) {
      const z = lane.z - step * j;
      const root = model.child([x, y, z], [0, (rand() - 0.5) * (j === 0 ? 0.22 : 0.67), 0]);
      const rear = distant || j > 3;
      const light = 1 - j / count * 0.48;
      const liquid = new THREE.Color(sauce).multiplyScalar(light).getHex();
      const tint = new THREE.Color(cap).multiplyScalar(light).getHex();
      const capRadius = r * neck;
      root.put(rear ? back : full, m.sauce, [0, 0, 0], [r, h, r], undefined, liquid);
      if (!rear) {
        root.put(full, m.lacquer, [0, 0, 0], [r * 1.006, h * 1.003, r * 1.006]);
        root.put(ribCap, m.pack, [0, h * 0.918, 0], [capRadius, h * 0.082, capRadius], undefined, tint);
      } else {
        root.put(cylinder, m.pack, [0, h * 0.96, 0], [capRadius, h * 0.08, capRadius], undefined, tint);
      }
      if (j < (distant ? 2 : 8) || lane === lanes[0]) {
        batch.put(root, band, m.bottles, label, [0, labelStart * h, 0], [r * 1.01, h * labelHeight, r * 1.01]);
      }
      if (!distant && (shape === 'glass' || label === 4 || label === 13)) {
        batch.put(root, seal, m.bottles, shape === 'glass' ? 14 : 15, [0, h + 0.0001, 0],
          [capRadius * 0.88, capRadius * 0.88, 1], [-Math.PI / 2, 0, 0]);
      }
      m.contact(model, x, y, z, r * 3.36, r * 3.36);
    }
  }
}

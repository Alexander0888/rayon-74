import { Quaternion } from 'three';
import { Model, randomSource } from '../../model.js';
import { floorY } from '../exotics/layout.js';
import { floorBaskets } from '../epiphanie/layout.js';
import { ticket } from './details.js';
import { basket } from './wicker.js';
import { dryPack } from './dried.js';
import { finishDisplay } from './surface.js';
import { potimarron } from './squash.js';
import { fillCima, cimaTicket } from './cima.js';

// The original small basket, 484 mm across. Convex bodies settled offline
// against the flared rim and straw. Millimetres (centre and radii), then xyzw.
const pile = [
  [-27.47, -31.236, -55.3, 57.599, 62.089, 53.703, -0.04268, 0.15421, 0.0835, 0.98358],
  [28.98, -28.949, 149.96, 55.869, 54.533, 56.205, 0.28878, -0.16477, 0.10346, 0.93742],
  [125.65, -29.148, 85.23, 58.292, 58.846, 56.353, -0.23216, 0.50876, -0.04973, 0.82752],
  [117.62, -29.576, -58.88, 58.905, 63.88, 58.954, 0.00386, 0.91582, -0.09209, 0.39086],
  [38.04, -35.808, -145.58, 55.602, 55.473, 52.822, 0.01536, 0.92029, -0.0102, 0.39081],
  [-85.36, -20.955, -137.91, 60.814, 58.826, 58.865, -0.16288, 0.72454, -0.62975, -0.22787],
  [-154.9, -20.627, -35.42, 61.1, 65.66, 59.122, -0.51518, 0.42042, -0.37637, -0.64512],
  [-88.27, -24.685, 128.82, 59.805, 61.536, 55.819, -0.33965, 0.45741, -0.1817, -0.8015],
  [102.77, 42.41, 171.31, 56.531, 58.282, 52.279, 0.65259, 0.27264, -0.17548, 0.68483],
  [178.27, 34.058, 18.48, 59.34, 61.822, 57.154, 0.1693, 0.67068, -0.35473, 0.62904],
  [108.59, 26.051, -146.42, 56.502, 56.67, 53.08, 0.31231, -0.08931, -0.93473, -0.14408],
  [-14.46, 41.99, -194.27, 58.539, 64.305, 54.395, 0.20952, -0.02864, -0.90363, -0.37247],
  [-112.09, 73.321, 19.01, 59.152, 63.998, 59.844, -0.50973, 0.63758, -0.52178, -0.24783],
  [-23.93, 54.967, 95.14, 60.942, 65.126, 60.289, 0.27601, 0.2028, 0.18942, -0.92022],
  [49.27, 19.331, 14.12, 58.351, 65.788, 59.587, 0.66368, -0.05566, -0.52815, 0.52677],
  [93.27, 96.865, 79.38, 61.338, 64.601, 57.847, 0.50956, 0.42742, -0.08151, 0.7423],
  [-4.2, 117.201, 4.87, 58.222, 60.052, 55.097, -0.10585, 0.94462, -0.23264, -0.20582],
];

function courges(top, m) {
  const shades = [0xffe2a7, 0xffaf85, 0xffd09b, 0xffeac3, 0xf79973, 0xffc189];
  pile.forEach(([x, y, z, w, h, d, ...rotation], i) => {
    top.part('potimarron-' + i).put(potimarron, m.produce, [x / 1000, y / 1000, z / 1000], [w / 1000, h / 1000, d / 1000],
      new Quaternion(...rotation).normalize(), shades[i % shades.length]);
  });
}

function paquets(top, m, random, { id, level }) {
  const morels = id === 'basket-morilles';
  // Two by two morels, three by two bolets. The bottom course rests on the straw.
  const n = morels ? 2 : 3;
  const bundles = top.child([0, level + .0101, 0], [0, morels ? .81 : 1.035, 0]);
  for (let i = 0; i < n; i++) for (const row of [-1, 1]) {
    const x = (i - (n - 1) / 2) * .113, z = row * .074;
    const count = i === 0 && row === 1 ? 1 : 2;
    for (let j = 0; j < count; j++) {
      const yaw = -Math.PI / 2 + (random() - .5) * .048;
      const stack = bundles.part((morels ? 'morilles-' : 'bolets-') + [i, row, j].join('/'));
      const pack = stack.child([x + j * .001, j * .04777, z - j * .001], [0, yaw, 0], [.88, .88, .88]);
      dryPack(pack, m, random, morels, j < count - 1);
    }
  }
}

function rearClip(top, m, spec, tomatoes) {
  const greens = spec.id === 'gift-baskets';
  const clip = top.child([0, 0, 0], [0, greens ? .80 : 1.06, 0]);
  clip.box(m.charcoal, [0, .018, -spec.r + .01], [.028, .094, .012]);
  clip.box(m.charcoal, [0, .012, -spec.r], [.031, .014, .04]);
  const card = clip.child([0, greens ? .089 : .111, -spec.r + .015], [-.34, 0, 0]);
  if (greens) cimaTicket(card, tomatoes);
  else ticket(card, m, 11, [0, 0, 0], 0, 0, .147);
}

export function marketBaskets(m, tomatoes, contact) {
  return floorBaskets.map((spec, i) => {
    const { id, radius, height } = spec;
    const model = new Model(), rand = randomSource(281226 + 177 * i);
    contact(model, 0, floorY, 0, spec.r * 1.88, spec.r * 1.88);
    const top = basket(model, m, rand, { ...spec, x: 0, z: 0, flared: true, floorY });
    if (id === 'gift-baskets' || id === 'pumpkin-baskets') {
      rearClip(top, m, spec, tomatoes);
      if (id === 'gift-baskets') fillCima(top, tomatoes, rand, spec.level);
      else courges(top, m);
    } else paquets(top, m, rand, spec);
    return { id, node: finishDisplay(model, id, m), w: 2 * radius, d: 2 * radius, radius, height, pickSurfaces: true };
  });
}

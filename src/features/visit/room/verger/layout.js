import { rackCells, crateSize } from '../../carrot/layout.js';
import { worldOffset } from '../../floorGeometry.js';

// Facing the stand, from the scales to the exotic fruit cart. The IDs from
// the first December plan are persistent keys, not the names on the slates.
const rear = [
  ['golden-1', 'bioPair'], ['granny-2', 'tentation'], ['blush-3', 'granny'],
  ['blush-4', 'pinkLady'], ['red-5', 'braeburn'], ['blush-6', 'jazz'],
  ['red-7', 'galaLocal'], ['conference-8', 'conference'], ['kaiser-9', 'poireBrune'],
  ['abate-10', 'decana'], ['fred-11', 'williams'], ['decana-12', 'fred'],
];
const front = [
  ['red-13', 'galaVictor'], ['red-14', 'galaPack'], ['blush-15', 'boskoop'],
  ['blush-16', 'goldenLocal'], ['red-17', 'braeburn'], ['golden-18', 'jazz'],
  ['red-19', 'nashi'], ['conference-20', 'conference'], ['louise-21', 'louise'],
  ['abate-22', 'abate'], ['nashi-23', 'williams'], ['swiss-24', 'poiresPanier'],
];

const cells = rackCells(rear.length);
export const bays = [...rear, ...front].map(([productId, type], index) => ({
  ...cells[index], productId, type, index,
  sign: index < rear.length ? type !== 'poireBrune' : rear[index - rear.length][1] !== type,
}));

// The first rear bay has a transverse seam and two independent handles.
export const halfSize = { ...crateSize, depth: crateSize.depth / 2 };
export const halves = ['pommeJauneBio', 'galaBio'].map((type, i) => ({
  ...bays[0], type, half: true, sign: !i, z: bays[0].z + (i ? 0.148 : -0.148),
  id: '1:1:' + (i + 1), productId: 'verger-' + type,
}));
export const positions = [...halves, ...bays.slice(1)];

export function orchardViews(plan, view) {
  const [x, z, yaw] = plan.stands['pear-stand'];
  function shot(eye, aim, fov, frameWidth) {
    const offset = ([a, , b]) => worldOffset({ x, z, yaw }, a, b);
    const from = offset(eye), to = offset(aim);
    const step = worldOffset({ x, z, yaw }, aim[0], 1.34);
    const args = [to.x, to.z, aim[1], fov, 'pear-stand'];
    return {
      ...view(from.x, from.z, eye[1], ...args), frameWidth, followYaw: true,
      start: view(step.x, step.z, 1.57, ...args).start,
    };
  }
  return {
    verger: shot([0, 2.65, 2.83], [0, 0.737, 0.078], 39, 5.74),
    depuisLesPommes: shot([-2.96, 1.66, 1.931], [-0.78, 0.704, 0.02], 47, 3.42),
    depuisLesPoires: shot([2.865, 1.654, 1.882], [0.69, 0.724, 0], 46, 3.49),
    pommesBio: shot([-2.156, 1.786, 0.152], [-2.2, 0.991, -0.256], 47, 0.55),
    pommesVictor: shot([-2.04, 1.257, 0.735], [-2.2, 0.736, 0.34], 33, 0.424),
    galaEmballees: shot([-1.783, 1.514, 0.627], [-1.8, 0.76, 0.292], 47.5, 0.536),
    pommesJaunesEtVertes: shot([-1.537, 1.972, 0.767], [-1.58, 0.85, 0.03], 55, 1.367),
    pommesBicolores: shot([-0.619, 1.984, 0.773], [-0.599, 0.854, 0.03], 55, 1.445),
    pommesJazz: shot([-0.237, 1.687, 0.209], [-0.198, 0.987, -0.25], 48, 0.56),
    poiresNashi: shot([0.235, 1.497, 0.662], [0.2, 0.759, 0.299], 47, 0.513),
    poiresConference: shot([0.658, 1.743, 0.245], [0.596, 0.982, -0.269], 46, 0.565),
    poiresBrunes: shot([1.317, 1.575, 0.463], [1.015, 0.955, -0.222], 40, 0.591),
    poiresAbate: shot([1.282, 1.484, 0.717], [1.407, 0.752, 0.284], 47, 0.546),
    poiresDecana: shot([1.32, 1.726, 0.169], [1.388, 0.995, -0.264], 47, 0.526),
    poiresSuisses: shot([1.91, 1.993, 0.759], [1.81, 0.849, 0.032], 55.2, 1.38),
    poiresFred: shot([2.073, 1.786, 0.202], [2.201, 0.985, -0.248], 46, 0.548),
    paniersPoires: shot([2.123, 1.498, 0.659], [2.206, 0.75, 0.297], 47.2, 0.541),
  };
}

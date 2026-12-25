import { cellDepth, cellWidth, crateSize } from '../../carrot/layout.js';
import { worldOffset } from '../../floorGeometry.js';

// From the gift cart to potatoes. One step is a half-depth crate. In bay
// four the full crate bridges the middle of the two nominal rack slots.
export const bays = [
  [['courgette', 2], ['courgettePack', 2]],
  [['courgetteBio', 2], ['aubergine', 2]],
  [['aubergineBio', 1], ['violetta', 1], ['auberginePack', 2]],
  [['poivronsBio', 1], ['poivronsBio', 2], ['padron', 1]],
  [['jaune', 2], ['rougePoivron', 2]],
  [['vert', 1], ['vert', 1], ['trioPack', 2]],
  [['datterini', 1], ['marinda', 1], ['piccadilly', 2]],
  [['sanMarzano', 1], ['ceriseExtra', 1], ['cerise', 2]],
  [['grappe', 2], ['coeur', 1], ['camone', 1]],
];
export const halfSize = { ...crateSize, depth: crateSize.depth / 2 };
export const positions = bays.flatMap((bay, col) => {
  let row = 0;
  return bay.map(([type, units], i) => {
    const id = 'soleil:' + (col + 1) + ':' + (i + 1);
    const x = (col + 0.5 - bays.length / 2) * cellWidth;
    const z = (row + units / 2 - 2) * cellDepth / 2;
    row += units;
    return { type, x, z, half: units === 1, id, productId: type + '-' + id, sign: bay[i - 1]?.[0] !== type };
  });
});

export function tomatoViews(plan, view) {
  const [x, z, yaw] = plan.stands.vegetables;
  const offset = ([dx, , dz]) => worldOffset({ x, z, yaw }, dx, dz);
  function camera(eye, aim, fov, frameWidth, basket = false) {
    const from = offset(eye), to = offset(aim);
    const step = worldOffset({ x, z, yaw }, aim[0], 1.34);
    const args = [to.x, to.z, aim[1], fov, basket ? 'gift-baskets' : 'vegetables'];
    const shot = view(from.x, from.z, eye[1], ...args);
    shot.start = view(step.x, step.z, 1.57, ...args).start;
    return { ...shot, frameWidth, followYaw: true };
  }
  return {
    legumesDuSoleil: camera([0, 2.45, 2.46], [0, 0.783, 0.04], 57, 4.49),
    depuisCourgettes: camera([-2.245, 1.63, 1.364], [-0.85, 0.765, 0.12], 59, 2.98),
    depuisTomates: camera([2.134, 1.71, 1.61], [0.67, 0.762, 0.046], 56, 3.37),
    courgettes: camera([-1.503, 1.79, 1.022], [-1.32, 0.836, 0.056], 53, 1.115),
    courgettesBarquette: camera([-1.549, 1.183, 0.652], [-1.58, 0.697, 0.364], 39, 0.425),
    aubergines: camera([-0.98, 1.715, 0.966], [-0.925, 0.827, 0.052], 53, 1.082),
    auberginesViolettes: camera([-0.632, 1.376, 0.226], [-0.806, 0.94, -0.088], 38, 0.42),
    poivrons: camera([0.018, 1.851, 0.998], [-0.007, 0.846, 0.065], 53.5, 1.5),
    poivronsRouges: camera([0.198, 1.164, 0.645], [-0.024, 0.735, 0.33], 38.5, 0.442),
    padron: camera([-0.434, 1.141, 0.745], [-0.411, 0.673, 0.47], 39, 0.519),
    tomates: camera([1.097, 1.863, 1.037], [1.156, 0.85, 0.065], 52.8, 1.65),
    tomatesGrappe: camera([1.505, 1.46, 0.233], [1.598, 0.992, -0.216], 51, 0.532),
    tomatesAnciennes: camera([1.381, 1.343, 0.644], [1.589, 0.782, 0.325], 50, 0.674),
    tomatesDatterini: camera([0.673, 1.614, 0.094], [0.825, 0.994, -0.213], 43, 0.566),
    tomatesCerises: camera([0.944, 1.095, 0.664], [0.982, 0.703, 0.395], 37.6, 0.429),
    paniersDeChoux: camera([-3.257, 1.533, 1.627], [-2.205, 0.52, 0.18], 49.7, 2.102, true),
    cimeDiRapa: camera([-2.526, 1.639, 0.796], [-2.343, 0.784, 0.101], 53, 1.305, true),
  };
}

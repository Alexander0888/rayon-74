import { worldOffset } from '../floorGeometry.js';
import { islandScales } from './layout.js';

// All coordinates below are relative to the equipment, with +Z towards
// the shopper. A close-up can look over a counter, its walking start cannot.
export function equipmentViews(plan, market, view) {
  const stations = { ...islandScales(plan), ...market };
  function camera(id, eye, aim, fov, frameWidth, walk) {
    const [x, z, yaw] = plan.stands[id] ?? [];
    const pose = stations[id] ?? { x, z, yaw };
    const from = worldOffset(pose, eye[0], eye[2]);
    const to = worldOffset(pose, aim[0], aim[2]);
    const step = worldOffset(pose, walk[0], walk[1]);
    const args = [to.x, to.z, aim[1], fov, id];
    const shot = view(from.x, from.z, eye[1], ...args);
    shot.start = view(step.x, step.z, 1.57, ...args).start;
    shot.followYaw = true;
    shot.frameWidth = frameWidth;
    return shot;
  }

  return {
    pesee: camera('fruit-scale', [-0.038, 1.535, 0.788], [0, 0.887, 0.003], 68, 0.844, [0, 0.83]),
    ecranBalance: camera('fruit-scale', [0.041, 1.404, 0.34], [0.055, 1.208, -0.107], 38.5, 0.573, [0, 0.69]),
    plateauBalance: camera('choux-scale', [-0.35, 1.289, 0.424], [0, 0.86, 0.047], 39, 0.553, [-0.25, 0.78]),
    imprimante: camera('choux-scale', [0.665, 1.355, 0.273], [0.117, 1.109, -0.086], 42, 0.54, [0.23, 0.79]),
    dosBalance: camera('choux-scale', [0.62, 1.63, -0.702], [0.072, 1.133, -0.089], 38, 0.771, [0.57, 0.779]),
    balanceHerbes: camera('herb-scale', [-0.376, 1.601, 1.466], [0.013, 0.741, -0.159], 55, 1.473, [0, 0.88]),
    balanceBaies: camera('berry-scale', [0.463, 1.682, 1.557], [0.268, 0.808, -0.055], 58, 2.048, [0.09, 0.86]),
    balanceAgrumes: camera('citrus-scale', [0.594, 1.614, 0.843], [0.026, 1.011, -0.08], 45, 0.989, [0, 0.837]),
    sacsPommesDeTerre: camera('potatoes', [0, 1.503, 3.181], [0, 0.633, 0.09], 46, 3.718, [0, 1.439]),
    sacsAil: camera('potatoes', [1.256, 1.143, 1.215], [1.26, 0.79, 0.565], 48.5, 0.578, [1.25, 1.374]),
    fixationSacs: camera('potatoes', [1.841, 1.219, 0.161], [1.285, 0.761, 0.457], 55, 0.733, [1.76, 0.354]),
    sacsBananes: camera('tropical', [2.792, 1.182, 0.945], [2.468, 0.888, 0.578], 40.5, 0.455, [2.722, 1.285]),
    sacsPommes: camera('pear-stand', [-2.789, 1.399, 1.34], [-2.332, 0.814, 0.454], 42, 0.972, [-2.625, 1.34]),
    sacsClementines: camera('mandarins', [1.56, 1.591, 2.625], [0.061, 0.626, 0.048], 43.8, 3.458, [0.913, 1.53]),
    sacsChampignons: camera(
      'mushroom-stand',
      [0.962, 1.315, 1.542],
      [0.541, 0.836, 0.653],
      38.2,
      0.92,
      [0.786, 1.62],
    ),
    sacsCarottes: camera('carrot-stand', [-1.97, 1.362, 1.156], [-1.174, 0.791, 0.452], 43, 1.155, [-1.661, 1.32]),
    panierMyrtilles: camera('berry-basket', [-0.04, 1.68, 1.011], [-0.097, 0.655, -0.044], 62, 0.998, [0, 0.757]),
    panierFilets: camera('berry-basket', [0.362, 1.15, 0.72], [0, 0.322, 0], 36.1, 0.58, [0.317, 0.743]),
    tressagePanier: camera('berry-basket', [0.674, 0.68, 0.464], [0, 0.308, 0], 44, 0.583, [0.553, 0.616]),
    filetsManor: camera('berry-basket', [0.012, 1.016, 0.116], [0, 0.473, 0], 45, 0.459, [0, 0.668]),
    detailFilets: camera('berry-basket', [0.054, 0.863, 0.164], [0.008, 0.518, 0.003], 35, 0.295, [0.041, 0.648]),
  };
}

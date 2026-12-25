import { cellDepth, crateSize, rackCells } from '../../carrot/layout.js';
import { worldOffset } from '../../floorGeometry.js';

// Folder 7, looking from the bananas. The two smaller crates sit at the
// ridge in bay 3. They have independent rims, signs and editor slots.
const back = [
  'blueberryPremium', 'strawberry', ['blackberry', 'currant'], 'aledo', 'redGrapes',
  'whiteGrapes', 'persimmon', 'kakiPack', 'kakiPack',
];
const front = [
  'blueberry', 'raspberry', 'cherry', 'napoleon', 'duoGrapes',
  'fig', 'persimmon', 'kakiPack', 'quince',
];

export const halfCrate = { ...crateSize, depth: crateSize.depth / 2 };
const cells = rackCells(back.length);
export const positions = [...back, ...front].flatMap((entry, index) => {
  const { x, z, id } = cells[index];
  const half = Array.isArray(entry);
  return [entry].flat().map((type, part) => {
    const key = id + (half ? ':' + (part + 1) : '');
    return {
      type, half, x, z: z + (half ? (part ? 1 : -1) * cellDepth / 4 : 0),
      id: 'baies:' + key, productId: 'baies-' + type + '-' + key,
      sign: ![8, 13, 15, 16].includes(index), seed: 83123 + index * 577 + part * 71,
    };
  });
});

export function berryViews(plan, view) {
  const [x, z, yaw] = plan.stands.berries;
  function camera(eye, target, fov, frameWidth, walkX = target[0]) {
    const offset = ([a, , b]) => worldOffset({ x, z, yaw }, a, b);
    const from = offset(eye), to = offset(target);
    const step = worldOffset({ x, z, yaw }, walkX, 1.37);
    const aim = [to.x, to.z, target[1], fov, 'berries'];
    return {
      ...view(from.x, from.z, eye[1], ...aim), followYaw: true, frameWidth,
      start: view(step.x, step.z, 1.57, ...aim).start,
    };
  }
  return {
    baies: camera([-0.14, 2.37, 2.28], [0, 0.755, 0.08], 41, 4.4),
    baiesDepuisBalance: camera([-2.62, 1.66, 1.62], [-0.56, 0.775, 0.04], 51, 3.07, -1.75),
    baiesDepuisKakis: camera([2.45, 1.64, 1.69], [0.42, 0.78, 0.047], 52, 3.14, 1.62),
    petitsFruits: camera([-1.34, 1.93, 0.922], [-1.2, 0.805, 0.041], 52, 1.472),
    myrtilles: camera([-1.755, 1.3, 0.539], [-1.598, 0.798, 0.108], 38, 0.489),
    fraises: camera([-1.284, 1.41, 0.035], [-1.206, 0.926, -0.225], 38, 0.422),
    framboises: camera([-1.116, 1.11, 0.604], [-1.193, 0.714, 0.315], 34, 0.342),
    muresEtGroseilles: camera([-0.719, 1.588, 0.097], [-0.8, 0.928, -0.225], 46.5, 0.532),
    cerises: camera([-0.944, 1.15, 0.745], [-0.807, 0.735, 0.361], 38, 0.45),
    raisins: camera([-0.073, 1.983, 0.925], [-0.03, 0.818, 0.057], 51, 1.45),
    raisinBlanc: camera([-0.293, 1.358, 0.048], [-0.401, 0.961, -0.209], 36, 0.348),
    raisinRose: camera([-0.524, 1.145, 0.66], [-0.397, 0.727, 0.351], 37, 0.381),
    raisinsBarquettes: camera([0.118, 1.485, 0.375], [0.06, 0.845, 0.008], 44, 0.711),
    figues: camera([0.53, 1.19, 0.739], [0.4, 0.742, 0.34], 39, 0.475),
    kakisEtCoings: camera([1.37, 1.956, 0.944], [1.2, 0.806, 0.042], 51.8, 1.486),
    kakis: camera([0.695, 1.172, 0.669], [0.803, 0.74, 0.331], 36.8, 0.426),
    barquettesKaki: camera([1.087, 1.297, 0.671], [1.202, 0.733, 0.333], 37, 0.49),
    coings: camera([1.709, 1.27, 0.771], [1.614, 0.745, 0.336], 38, 0.497),
  };
}

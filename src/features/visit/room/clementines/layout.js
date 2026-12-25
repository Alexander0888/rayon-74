import { rackCells } from '../../carrot/layout.js';
import { worldOffset } from '../../floorGeometry.js';

// Seen from Fnac, berries on the left, long citrus face on the right.
// The six crates on castors are permanent. Each deck has its own picking
// plane, even where their footprints overlap in the view from above.
export const lower = { y: 0.164, slope: 0.095 };
const slope = ['calabria', 'calabria', 'calabria', 'calabria', 'espagne', 'tacle'];
const bottom = ['peanutBio', 'peanutGold', 'peanutGold', 'alixBio', 'corse', 'corse'];
const cells = rackCells(6);
// Reproducible piles selected for full shoulders and a low, even rim.
const seeds = [
  727449, 534038, 560641, 765556, 761243, 598031,
  937397, 692218, 816605, 618161, 586526, 738236,
];

export const positions = [...slope, ...slope, ...bottom].map((type, index) => {
  const foot = index >= 12;
  const { x, z } = cells[foot ? index - 6 : index];
  const id = 'clementines:' + (1 + Math.floor(index / 6)) + ':' + (1 + index % 6);
  return { x, z, id, type, foot, productId: type + '-' + id, index, seed: seeds[index] ?? 24395 + index * 8103 };
});

export function clementineViews(plan, view) {
  const [x, z, yaw] = plan.stands.mandarins;
  function camera(eye, aim, fov, frameWidth, walk = [aim[0], 1.36]) {
    const offset = ([a, , b]) => worldOffset({ x, z, yaw }, a, b);
    const from = offset(eye), to = offset(aim);
    const step = worldOffset({ x, z, yaw }, ...walk);
    const args = [to.x, to.z, aim[1], fov, 'mandarins'];
    const shot = view(from.x, from.z, eye[1], ...args);
    shot.start = view(step.x, step.z, 1.57, ...args).start;
    return { ...shot, frameWidth, followYaw: true };
  }
  return {
    clementines: camera([0.007, 1.58, 2.817], [0, 0.597, 0.117], 42, 3.56),
    clementinesEtAgrumes: camera([2.092, 1.488, 1.746], [0.51, 0.506, 0], 59.05, 3.85, [1.18, 1.58]),
    clementinesDepuisBaies: camera([-1.948, 1.671, 2.093], [-0.144, 0.645, 0.023], 46, 3.306, [-1.11, 1.54]),
    clementinesFeuilles: camera([-0.546, 2.15, 0.736], [-0.495, 0.825, 0.037], 54, 1.773),
    rameaux: camera([-0.434, 1.196, 0.655], [-0.558, 0.747, 0.344], 37.2, 0.44),
    clementinesEspagne: camera([0.514, 1.761, 0.206], [0.606, 0.975, -0.297], 42.8, 0.561),
    mandarinesTacle: camera([1.11, 1.776, 0.139], [0.997, 0.989, -0.31], 43, 0.575),
    basClementines: camera([0, 0.73, 2.42], [0, 0.289, 0.453], 31, 2.86),
    arachidesSachets: camera([-0.387, 0.55, 1.349], [-0.605, 0.259, 0.426], 39.4, 1.398),
    filetsBio: camera([0.117, 0.493, 0.89], [0.194, 0.259, 0.475], 39.4, 0.477),
    clementinesCorse: camera([0.71, 0.547, 1.217], [0.79, 0.276, 0.438], 37.2, 0.98),
    barquetteCorse: camera([0.65, 0.404, 0.738], [0.687, 0.29, 0.51], 38, 0.259),
  };
}

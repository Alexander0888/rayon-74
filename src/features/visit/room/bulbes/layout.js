import { cellDepth, cellWidth, crateSize } from '../../carrot/layout.js';
import { worldOffset } from '../../floorGeometry.js';

// 24 Dec, 13:42:38 and 15:35:28–34. From the tomato side to the scale,
// back to front on the slope, then the sliding shelf below. Pairs have
// separate rims, price clips and half-depth drop targets.
export const bays = [
  ['racletteVrac', 'chairFerme', 'patateDouce'],
  ['mignonne', ['sacBleu', 'farineuse'], 'echaloteBio'],
  [['pdtBio', 'sacRaclette'], ['sacVert', 'sacFamille'], 'echalote'],
  ['oignonRouge', ['oignonRouge', 'oignonJaune'], 'sunions'],
  [['jauneBio', 'rougeBio'], ['filetOrange', 'ailSec'], 'filetRouge'],
  [['ailBio', 'ailFilet'], ['ailFrais', 'ailNoir'], 'filetBlanc'],
];

export const bottom = { y: 0.16, slope: 0.095 };
export const halfSize = { ...crateSize, depth: crateSize.depth / 2 };
export const positions = bays.flatMap((bay, column) => bay.flatMap((contents, row) => {
  const items = [contents].flat();
  const half = items.length === 2, foot = row === 2;
  return items.map((type, i) => {
    const key = [column + 1, row + 1, i + 1].join(':');
    return {
      type, half, foot, id: 'bulbes:' + key, productId: 'bulbes-' + type + '-' + key,
      x: (column - 2.5) * cellWidth,
      z: ((foot ? 1 : row) - 1 + (i + 0.5) / items.length) * cellDepth,
      sign: !foot && !(type === 'oignonRouge' && half) && type !== 'sacFamille',
    };
  });
}));

export function bulbViews(plan, view) {
  const [x, z, yaw] = plan.stands.potatoes;
  const offset = (u, v) => worldOffset({ x, z, yaw }, u, v);
  function shot([u, y, v], [tu, ty, tv], fov, frameWidth, walk = [tu, 1.32]) {
    const eye = offset(u, v), aim = offset(tu, tv), step = offset(...walk);
    const args = [aim.x, aim.z, ty, fov, 'potatoes'];
    // Keep the walking camera in the aisle even for a macro over a crate.
    return { ...view(eye.x, eye.z, y, ...args), frameWidth, followYaw: true,
      start: view(step.x, step.z, 1.57, ...args).start };
  }
  return {
    pommesDeTerre: shot([0.063, 1.798, 2.51], [0, 0.609, 0.132], 41.6, 3.37),
    depuisCarottes: shot([-2.45, 1.62, 1.64], [-0.34, 0.57, 0.04], 48.2, 3.67, [-2.23, 1.52]),
    coteBalance: shot([2.05, 1.82, 1.9], [0.34, 0.565, 0.02], 49.5, 3.71, [1.57, 1.27]),
    pommesDeTerreVrac: shot([-0.853, 1.37, 0.78], [-0.994, 0.744, 0.305], 38, 0.51),
    missMignonne: shot([-0.47, 1.51, 0.167], [-0.605, 0.952, -0.236], 44.2, 0.516),
    sacsPapier: shot([-0.608, 1.62, 0.849], [-0.348, 0.769, 0.26], 42.1, 1.041),
    raclette: shot([-0.257, 1.476, 0.265], [-0.2, 0.944, -0.169], 36.2, 0.507),
    oignons: shot([0.261, 1.429, 0.646], [0.205, 0.737, 0.356], 42.6, 0.621),
    oignonsRouges: shot([0.093, 1.312, 0.056], [0.209, 0.926, -0.193], 33.7, 0.362),
    filetsBioOignons: shot([0.725, 1.556, 0.177], [0.6, 0.966, -0.232], 45.8, 0.56),
    ail: shot([1.023, 1.814, 0.607], [0.899, 0.813, 0.102], 48.8, 0.91),
    ailFrais: shot([0.918, 1.207, 0.401], [1.025, 0.796, 0.221], 38.3, 0.405),
    ailSec: shot([0.52, 1.053, 0.7], [0.61, 0.681, 0.486], 35, 0.33),
    ailNoir: shot([0.958, 1.113, 0.704], [1.024, 0.68, 0.502], 37.8, 0.435),
    basPommesDeTerre: shot([0, 0.631, 2.21], [0, 0.352, 0.442], 31.6, 2.9),
    patatesDouces: shot([-0.874, 0.51, 1.036], [-0.997, 0.274, 0.481], 32, 0.469),
    echalotes: shot([-0.49, 0.51, 1.108], [-0.406, 0.272, 0.45], 36.4, 0.879),
    filetsOignons: shot([0.383, 0.531, 1.371], [0.591, 0.254, 0.433], 36.6, 1.32),
  };
}

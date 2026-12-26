import { worldOffset } from '../../floorGeometry.js';
import { carrotStand } from '../../carrot/layout.js';
import { saladStand } from '../../salads/layout.js';
import { shiftMarket } from '../../salads/marketPosition.js';

export function primeurViews(view, inRoom, plan) {
  function rack(stand, id) {
    const fixture = inRoom(stand, false, plan);
    return ([x, h, z], [tx, ty, tz], fov, frameWidth) => {
      const eye = worldOffset(fixture, x, z);
      const target = worldOffset(fixture, tx, tz);
      // A close-up looks down from above the crate. Start walking in
      // the aisle, looking at the same product, even after a rotation.
      const step = worldOffset(fixture, tx, 1.18);
      const aim = [target.x, target.z, ty, fov, id];
      return {
        ...view(eye.x, eye.z, h, ...aim),
        frameWidth,
        followYaw: true,
        start: view(step.x, step.z, 1.57, ...aim).start,
      };
    };
  }
  const carrots = rack(shiftMarket(carrotStand), 'carrot-stand');
  const salads = rack(saladStand, 'salad-stand');
  return {
    carottesVrac: carrots([-0.819, 1.821, 0.997], [-1, 0.761, 0.085], 52.5, 0.897),
    detailCarottes: carrots([-0.821, 1.328, 0.735], [-1, 0.68, 0.365], 48, 0.576),
    carottesFanes: carrots([0.49, 1.555, 0.258], [0.6, 0.913, -0.212], 47.4, 0.586),
    bottesProfil: carrots([1.058, 1.283, 0.183], [0.605, 0.914, -0.182], 47.4, 0.651),
    etalSalades: salads([0.044, 2.634, 2.339], [0, 0.74, 0.045], 40.2, 4.785),
    coteChampignons: salads([-2.226, 1.806, 1.535], [-1.062, 0.82, -0.01], 48, 2.36),
    saladesTrio: salads([-1.818, 1.724, 0.725], [-1.407, 0.829, 0.044], 55.3, 1.149),
    laituesPommees: salads([-1.275, 1.625, 0.269], [-1.181, 0.926, -0.196], 46, 0.62),
    feuilleDeChene: salads([-1.322, 1.45, 0.756], [-1.186, 0.72, 0.372], 45, 0.564),
    batavias: salads([-0.691, 1.619, 0.222], [-0.805, 0.901, -0.212], 46, 0.588),
    laituesRomaines: salads([-0.55, 1.64, 0.284], [-0.405, 0.915, -0.205], 43, 0.587),
    ramponEtMini: salads([-0.555, 1.512, 0.739], [-0.598, 0.702, 0.35], 45, 0.985),
    chicorees: salads([0.147, 1.934, 0.678], [0.001, 0.797, 0.078], 55, 1.097),
    concombresBio: salads([0.616, 1.897, 0.639], [0.633, 0.778, 0.069], 58.3, 1.186),
    radisBotte: salads([1.481, 1.555, 0.24], [1.6, 0.926, -0.209], 47.6, 0.553),
    radisEtOignons: salads([1.932, 1.899, 0.661], [1.545, 0.816, 0.064], 56, 1.08),
  };
}

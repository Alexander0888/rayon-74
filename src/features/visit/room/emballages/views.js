import { worldOffset } from '../../floorGeometry.js';

export function packViews(view, carrots, salads) {
  // Work in the local frame of each rack. The close-ups look down over
  // the shelf, while the walking camera stays on the clear aisle tile.
  function camera(stand, eye, target, fov, frameWidth) {
    const from = worldOffset(stand, eye[0], eye[2]);
    const to = worldOffset(stand, target[0], target[2]);
    const step = worldOffset(stand, target[0], 1.19);
    const fixture = stand === carrots ? 'carrot-stand' : 'salad-stand';
    const shot = view(from.x, from.z, eye[1], to.x, to.z, target[1], fov, fixture);
    shot.start = view(step.x, step.z, 1.57, to.x, to.z, target[1]).start;
    return { ...shot, frameWidth, followYaw: true };
  }
  return {
    carottesEmballage: camera(carrots, [-.46, 1.57, .535], [-.40, .838, -.080], 44, .874),
    carottesSuisse: camera(carrots, [-.632, 1.107, .495], [-.60, .680, .323], 34, .373),
    carottesBio: camera(carrots, [-.153, 1.128, .535], [-.2, .680, .323], 33, .373),
    haricotsExtra: camera(carrots, [.965, 1.142, .687], [.999, .622, .444], 35, .384),
    endivesEmballage: camera(salads, [1.352, 1.787, .827], [1.20, .792, .04], 50, .671),
    endivesDiva: camera(salads, [1.165, 1.241, .684], [1.20, .704, .32], 37, .393),
    endivesCrunchi: camera(salads, [1.245, 1.34, .078], [1.20, .816, -.128], 36, .396),
  };
}

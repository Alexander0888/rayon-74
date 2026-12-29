import { inTakeAway } from './layout.js';

export function takeAwayViews(plan, view) {
  function shot(u, depth, y, targetU, targetDepth, targetY, fov) {
    const eye = inTakeAway(plan, u, depth);
    const target = inTakeAway(plan, targetU, targetDepth);
    return view(eye.x, eye.z, y, target.x, target.z, targetY, fov);
  }
  function detail(u, depth, y, targetU, targetDepth, targetY, fov, frameWidth) {
    const view = shot(u, depth, y, targetU, targetDepth, targetY, fov);
    const aisle = inTakeAway(plan, u, Math.min(depth, -.42));
    return { ...view, frameWidth, start: { ...view.start, ...aisle, pitch: -.47 } };
  }
  const { frontRun, right, board } = plan;
  return {
    ilotEmporter: shot(-3.10, -.98, 1.80, .24, .96, .93, 76),
    facadeEmporter: shot(frontRun + .85, -1.04, 1.72, 3.43, -.56, 1.02, 70),
    saladesEmporter: shot(1.24, -1.65, 1.72, 1.24, .22, .87, 58),
    rayonSalades: detail(1.10, -1.25, 1.57, 1.10, .27, .91, 48, 1.63),
    duoSalades: detail(1.079, -.115, .974, 1.10, .147, .64, 40, .425),
    rampon: detail(.647, -.050, .997, .602, .151, .653, 33, .212),
    laBianca: detail(1.34, -.076, 1.008, 1.395, .151, .65, 33, .212),
    bordSalades: detail(1.672, -.225, .841, 1.397, .144, .624, 29, .31),
    etiquetteSalades: detail(.596, -.36, .633, .598, .145, .613, 17, .166),
    pileRampon: detail(1.07, -.08, 1.139, .66, .569, .878, 26, .39),
    derriereBarquettes: detail(1.27, -.16, 1.247, 1.49, .715, 1.098, 20, .62),
    hautSalades: detail(1.40, -.17, 1.423, 1.58, .755, 1.335, 25, .59),
    // Aim through the narrow part of the aisle. Holding forward must
    // clear the black end panel, then pass the bin on the oven side.
    entreeAtelier: shot(right + 3.08, 3.22, 1.71, board + .92, 2.53, .75, 68),
    fondAtelier: shot(4.60, 2.53, 1.57, board, 2.50, 1.13, 80),
    depuisAtelier: shot(2.47, 2.50, 1.92, 3.27, -.89, 1.11, 78),
    sortieAtelier: shot(3.80, 2.74, 1.57, right + 1.00, 3.06, 1.02, 76),
  };
}

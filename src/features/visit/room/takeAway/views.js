import { inTakeAway } from './layout.js';

export function takeAwayViews(plan, view) {
  function shot(u, depth, y, targetU, targetDepth, targetY, fov) {
    const eye = inTakeAway(plan, u, depth);
    const target = inTakeAway(plan, targetU, targetDepth);
    return view(eye.x, eye.z, y, target.x, target.z, targetY, fov);
  }
  const { frontRun, right, board } = plan;
  return {
    ilotEmporter: shot(-3.10, -.98, 1.80, .24, .96, .93, 76),
    facadeEmporter: shot(frontRun + .85, -1.04, 1.72, 3.43, -.56, 1.02, 70),
    saladesEmporter: shot(1.17, -1.65, 1.72, 1.17, .22, .87, 56),
    entreeAtelier: shot(right + 2.18, 1.79, 1.71, right - .46, 2.40, 1.00, 82),
    fondAtelier: shot(4.60, 2.53, 1.57, board, 2.50, 1.13, 80),
    depuisAtelier: shot(2.47, 2.50, 1.92, 3.27, -.89, 1.11, 78),
    sortieAtelier: shot(3.80, 2.64, 1.57, right + .12, 2.83, 1.01, 77),
  };
}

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
    duoSalades: detail(1.063, .185, 1.058, 1.076, .294, .654, 38, .425),
    rampon: detail(1.020, -.077, .995, .98, .105, .654, 34, .221),
    laBianca: detail(1.329, -.081, 1.00, 1.364, .105, .654, 34, .221),
    bordSalades: detail(1.681, -.26, .857, 1.36, .107, .623, 29, .31),
    etiquetteSalades: detail(.98, -.376, .633, .98, .105, .607, 19, .189),
    pileRampon: detail(1.037, -.103, 1.09, .671, .494, .819, 24, .395),
    derriereBarquettes: detail(1.39, -.09, 1.153, 1.551, .699, 1.024, 21, .609),
    hautSalades: detail(1.292, -.105, 1.327, 1.425, .720, 1.238, 24, .676),
    plongeeSalades: detail(1.177, .288, 2.12, 1.177, .313, .635, 29, 1.436),
    petitsPotsSalades: detail(1.384, .039, .938, 1.444, .468, .819, 30, .661),
    carottesSalades: detail(1.202, .075, 1.147, .851, .575, 1.038, 27, .58),
    avocatsSalades: detail(1.407, -.104, .986, 1.527, .176, .622, 41, .399),
    terreSalades: detail(.609, -.044, .985, .596, .108, .655, 36, .224),
    vegetarienneSalades: detail(.813, -.044, .993, .788, .106, .654, 35, .224),
    fermiereSalades: detail(1.145, -.055, .996, 1.172, .106, .653, 35, .224),
    tabouleSalades: detail(.852, .163, 1.072, .831, .455, .849, 31, .204),
    grecqueSalades: detail(1.401, .164, 1.076, 1.443, .46, .85, 31, .217),
    fantaisieSalades: detail(1.681, .145, 1.044, 1.678, .454, .848, 29, .186),
    lentillesSalades: detail(1.269, .212, 1.203, 1.264, .594, 1, 33, .382),
    lamellesSalades: detail(1.601, .215, 1.196, 1.649, .594, 1, 32, .383),
    bolFruitSalades: detail(.682, .388, 1.404, .671, .699, 1.267, 32, .229),
    bolCarottesSalades: detail(1.219, .388, 1.404, 1.247, .699, 1.267, 32, .228),
    bolTomatesSalades: detail(1.465, .388, 1.404, 1.438, .699, 1.267, 32, .228),
    rouleauxSalades: detail(1.603, .375, 1.406, 1.597, .687, 1.209, 28, .168),
    saucesSalades: detail(.393, -.113, 1.299, .371, .26, .621, 44, .32),
    couvertsSalades: detail(.75, .12, 1.275, .477, .594, 1.04, 32, .374),
    // Aim through the narrow part of the aisle. Holding forward must
    // clear the black end panel, then pass the bin on the oven side.
    entreeAtelier: shot(right + 3.08, 3.22, 1.71, board + .92, 2.53, .75, 68),
    fondAtelier: shot(4.60, 2.53, 1.57, board, 2.50, 1.13, 80),
    depuisAtelier: shot(2.47, 2.50, 1.92, 3.27, -.89, 1.11, 78),
    sortieAtelier: shot(3.80, 2.74, 1.57, right + 1.00, 3.06, 1.02, 76),
  };
}

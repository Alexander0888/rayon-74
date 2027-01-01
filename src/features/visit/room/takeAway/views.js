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
  // Separate the close-up eye from its walking start, especially above
  // the drinks and on either side of the pot. Never change the controls.
  function counter(u, d, y, targetU, targetD, targetY, fov, frameWidth, aisle) {
    const pose = shot(u, d, y, targetU, targetD, targetY, fov);
    pose.frameWidth = frameWidth;
    if (aisle) pose.start = shot(...aisle, 1.57, targetU, targetD, targetY, fov).start;
    return pose;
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
    chaudEmporter: counter(-2.728, 2.346, 1.627, -0.405, 3.144, 0.983, 55, 2.35),
    pouletsRotis: counter(-1.447, 3.744, 2.014, -0.484, 3.426, 1.661, 35, 0.892),
    demiPoulets: counter(-1.31, 3.695, 0.922, -0.496, 3.634, 0.652, 35, 0.692),
    saucissesMoutarde: counter(-1.234, 2.868, 1.524, -0.528, 2.87, 1.311, 36, 0.639),
    cartePoulet: counter(-1.59, 2.181, 1.753, 0.015, 2.195, 1.735, 20, 0.48),
    platsCote: counter(-2.395, 1.068, 1.619, -0.35, 1.475, 1.012, 54, 2.02),
    bolsPesto: counter(-1.152, 2.152, 1.198, -0.481, 1.933, 0.639, 35, 0.674),
    angleCouverts: counter(-1.631, -0.891, 1.635, -0.131, 0.712, 0.841, 55, 1.745),
    misesEnBouche: counter(2.54, -1.308, 1.58, 2.58, 0.33, 0.919, 53, 1.549),
    coffretsEmporter: counter(2.426, -0.156, 0.986, 2.376, 0.153, 0.612, 40, 0.424, [2.426, -0.53]),
    miniBurgers: counter(2.661, 0.047, 1.318, 2.795, 0.671, 1.249, 29, 0.836, [2.63, -0.52]),
    platsFacade: counter(3.71, -1.387, 1.63, 3.684, 0.309, 0.895, 56, 1.82),
    escargotsEmporter: counter(3.408, -0.407, 1.271, 3.481, 0.175, 0.618, 39, 0.79),
    dessertsEmporter: counter(5.314, -1.23, 1.601, 5.202, 0.311, 0.934, 54, 1.81),
    fruitsDecoupes: counter(5.37, 0.065, 1.31, 5.33, 0.586, 0.872, 42, 0.71, [5.35, -0.53]),
    crumbleEmporter: counter(5.23, 0.125, 1.298, 5.35, 0.7, 1.223, 33, 0.64, [5.3, -0.48]),
    angleBoissons: counter(7.429, -0.693, 1.801, 6.26, 0.653, 0.949, 54, 1.95),
    jusEnEventail: counter(6.873, -0.038, 1.969, 6.317, 0.508, 0.672, 38, 1.193, [7.21, -0.21]),
    conveniencesEmporter: counter(8.493, 1.659, 1.703, 6.442, 1.607, 1.053, 58, 2.25),
    sandwichsEmporter: counter(7.176, 1.805, 1.297, 6.22, 1.777, 1.026, 39, 1.15, [7.43, 1.8]),
    casseroleEmporter: counter(6.626, 1.272, 1.959, 6.046, 2.031, 1.774, 36, 0.589, [7.426, 1.44]),
    casseroleAtelier: counter(5.485, 2.785, 2.032, 6.022, 2.017, 1.721, 37, 0.64, [5.312, 2.965]),
    // Aim through the narrow part of the aisle. Holding forward must
    // clear the black end panel, then pass the bin on the oven side.
    entreeAtelier: shot(right + 3.08, 3.22, 1.71, board + .92, 2.53, .75, 68),
    fondAtelier: shot(4.60, 2.53, 1.57, board, 2.50, 1.13, 80),
    depuisAtelier: shot(2.47, 2.50, 1.92, 3.27, -.89, 1.11, 78),
    sortieAtelier: shot(3.80, 2.74, 1.57, right + 1.00, 3.06, 1.02, 76),
    presseAtelier: counter(8.173,2.571,1.449,7.087,3.74,.953,72,1.14,[7.83,2.916]),
    planchaAtelier: counter(6.324,2.805,1.41,5.902,3.666,.986,45,.94,[6.342,2.985]),
    fourAtelier: counter(4.2,2.052,1.242,4.933,3.484,1.009,75,1.37,[4.529,2.501]),
    rotissoireAtelier: counter(3.49,2.078,1.392,4.036,3.488,1.064,71,1.32,[3.92,2.495]),
    pouletsBroche: counter(4.278,2.753,1.496,3.95,3.653,1.404,48,.845,[4.02,2.59]),
    hotteAtelier: counter(5.249,2.11,1.59,5.816,3.4,2.388,58,2.37,[5.574,2.937]),
    plongeEntree: counter(4.874,2.317,1.718,5.285,1.422,1.044,57,1.24,[4.825,2.411]),
    pesageAtelier: counter(4.198,2.242,1.397,4.404,1.391,1.167,49,.785,[4.36,2.37]),
    batteurAtelier: counter(3.246,2.187,1.405,3.779,1.399,1.109,42,.9,[3.555,2.56]),
    petitMateriel: counter(2.754,1.99,1.462,2.635,1.035,1.211,42,1.44,[2.61,2.448]),
    tableAtelier: counter(3.753,3.075,1.457,2.575,1.69,.881,65,3.536,[3.043,2.715]),
    emballageAtelier: counter(1.914,2.387,1.59,1.261,1.347,1.108,51,1.54,[1.588,2.544]),
    coupeLegumes: counter(.802,2.085,1.654,.614,1.447,1.157,43,.641,[1.269,2.401]),
    faitoutAtelier: counter(2.688,2.876,1.574,3.127,3.719,1.067,47,.933,[3.124,2.745]),
    plongeAtelier: counter(2.404,2.354,1.681,2.038,3.704,1.228,54,1.46,[2.31,2.616]),
    douchetteAtelier: counter(2.569,2.962,1.662,2.008,3.858,1.414,46,.729,[2.186,2.738]),
    laveVaisselle: counter(1.478,2.068,1.397,1.088,3.561,.949,73,1.208,[1.498,2.42]),
    chariotAtelier: counter(1.996,2.379,1.346,.568,2.796,.738,59,1.545,[1.543,2.481]),
    planchesAtelier: counter(1.423,2.394,1.508,.575,2.782,1.062,35,.772,[1.362,2.416]),
    tableauAtelier: counter(1.645,2.366,1.47,.273,1.991,1.127,38,1.344,[1.374,2.345]),
    // Leave room for the touch controls above the heading and beside the last weekly total.
    planningPrimeurs: counter(1.175,1.951,1.391,.274,1.947,1.373,16.8,.382,[1.245,2.365]),
    planningTakeAway: counter(1.171,2.292,1.39,.269,2.296,1.391,15.4,.381,[1.301,2.388]),
    congesAtelier: counter(1.084,1.928,1.641,.273,1.56,1.292,25,.413,[1.255,2.309]),
    releveAtelier: counter(1.049,2.063,1.166,.274,2.045,1.064,24,.444,[1.212,2.308]),
    consignesAtelier: counter(3.739,1.721,1.697,3.716,.992,1.383,27,.829,[3.641,2.428]),
    tachesAtelier: counter(3.192,1.573,1.552,3.486,.993,1.383,28,.372,[3.058,2.428]),
    fichesAtelier: counter(1.06,1.661,1.626,.758,.991,1.353,26,.384,[1.159,2.304]),
  };
}

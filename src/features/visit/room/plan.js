import { takeAwayViews } from './takeAway/views.js';
import { cabbageCorner, cabbageWidth, columns } from './choux/layout.js';
import { standColumns } from './tropical/layout.js';
import { tomatoViews } from './tomates/layout.js';
import { clementineViews } from './clementines/layout.js';
import { packViews } from './emballages/views.js';
import { citrusViews } from './agrumes/layout.js';
import { bulbViews } from './bulbes/layout.js';
import { orchardViews } from './verger/layout.js';
import { dairyViews } from './cremerie/layout.js';
import { exoticViews } from './exotics/layout.js';
import { berryViews } from './baies/layout.js';
import { caseWidth } from './fourM/layout.js';
import { refrigeratedStand } from '../bakery/layout.js';
import { carrotStand } from '../carrot/layout.js';
import { mushroomStand, saladStand } from '../salads/layout.js';
import { herbScale, herbStand, oliveStand } from '../groceries/layout.js';
import { herbViews } from './herbs.js';
import { entranceViews } from './reserve/layout.js';
import { equipmentViews } from '../equipment/views.js';
import { basketPose, filets } from './filets/layout.js';
import { exitPlan, exitViews } from './sortie/layout.js';
import { shiftMarket } from '../salads/marketPosition.js';
import { primeurViews } from './primeurs/views.js';
import { worldOffset } from '../floorGeometry.js';

export const tilePitch = 0.60; // Metres, provisional until the on-site measurement.
export const quarter = Math.PI / 2;

// The jamb on the salad side of the service door is (0, 0). X points to Fnac,
// Z to Sushizen. Only distances read on the floor scale with the tile pitch.
// Cabinet sizes, IFCO footprints, wheels and clearance for the viewer stay metric.
export function roomPlan(tile = tilePitch) {
  const grid = (n) => tile * n;
  // Shared floor intersections in the 17:54:26–17:54:41 sequence. The nearest
  // grout lines don't pass exactly through the jamb or the display's toe kick.
  const doorway = 1.50;
  const pivot = grid(0.91);
  const face = grid(7.8);
  const gridOrigin = { x: pivot - grid(0.14), z: face - grid(0.22) };
  const chilledWidth = caseWidth, pizzaWidth = 2.5;
  const tallStart = pivot + chilledWidth + pizzaWidth;
  const turn = tallStart + refrigeratedStand.w;
  const bakeryExtension = 1.58;
  const north = face + grid(4.2) + carrotStand.w / 2;
  const veg = north + carrotStand.w + grid(2.8);
  const fruit = north + 2 * 1.25 + 0.024 + grid(2.5);
  const market = { x: pivot + 0.30, z: north, yaw: quarter };
  const citrus = market.x + grid(13.5);
  const lane = (market.x + 5.95 + citrus) / 2;
  const fruitEnd = citrus + 4.90;
  const citrusEnd = fruitEnd + 1.27;
  const appleFace = fruit + 1.262;
  const pastry = { x: tallStart + refrigeratedStand.w / 2, z: face - refrigeratedStand.d / 2, yaw: quarter };
  // At 18:13:02 the long citrus side reaches the clementines. On the reverse
  // side, the pillar, nuts and weighing scale take the last three crate widths.
  const vegEnd = market.x + 4.75;
  const vegCenter = vegEnd - cabbageWidth / 2;
  const { column, takeAway, scale } = cabbageCorner(vegEnd, veg + 1.262, tile);
  const stands = {
    citrus: [citrus + 2.45, north - 0.637, Math.PI, 12],
    berries: [citrus + 1.85, north + 0.637, 0, 9],
    mandarins: [citrusEnd - 0.625, north, quarter, 6],
    tropical: [citrus + 2.45, fruit - 0.637, Math.PI, standColumns],
    'pear-stand': [citrus + 2.45, fruit + 0.637, 0, 12],
    potatoes: [vegEnd - cabbageWidth - 0.65, veg, -quarter, 6],
    vegetables: [vegCenter, veg - 0.637, Math.PI, columns.length],
    greens: [vegCenter, veg + 0.637, 0, columns.length],
  };
  const christmasX = market.x - carrotStand.d / 2 - grid(2.52) - 0.715;
  const christmasZ = north - 0.10;
  const tree = { x: christmasX + 0.24, z: christmasZ };
  // Low baskets face the main aisle. The two pine boxes back onto the pears.
  const cart = { x: fruitEnd + 0.61, z: fruit, yaw: quarter };
  // Register the short side of the gift cart between the corner of the
  // broccoli bin and the column, keeping the deck clear of the oak cheek.
  const gift = { x: vegEnd + 0.683, z: veg + 0.811, yaw: 1.233, size: [0.81, 1, 0.824] };
  // The wine shelving projects past the side of Sushizen (18:17:38 and 18:17:58).
  const sushi = { x: fruitEnd + grid(1.8) - 2.16, z: appleFace + grid(4.56) + 1.70, yaw: quarter };
  const wine = { x: citrus + 3.26, z: appleFace + grid(3.08) + 0.245, yaw: Math.PI };
  const drinksWidth = 3.79;
  // The small juice rack sits against the end of the drinks case. Its depth
  // clearance is independent of the floor measurement along the apple aisle.
  const juice = { x: wine.x - 1.86, z: sushi.z - drinksWidth / 2 - 0.269, yaw: Math.PI };
  const ceiling = 3.34;
  const pillarRadius = 0.226;
  const pillars = [
    ['noel-column', christmasX - 0.63, christmasZ],
    ['gift-column', column.x, column.z, column.radius],
    ['citrus-column', citrus + 4.515, north + 0.265],
    ['sushi-column', citrus + 4.515, sushi.z + 2.244],
  ];
  const woodEdge = citrusEnd + grid(3.8);
  const exit = exitPlan({ turn, face, bakeryExtension, woodEdge, north });
  // Keep the fish wall at its existing datum. Extend by twelve whole tiles
  // for the dairy aisle, preserving the 8 cm walk grid in the rest of the shop.
  const fishWall = grid(-14);
  const bounds = { left: grid(-26), right: exit.ramp.x + .32, back: grid(-8), front: sushi.z + 2.62 };
  const center = { x: (bounds.left + bounds.right) / 2, z: (bounds.front + bounds.back) / 2 };
  return { tile, gridOrigin, doorway, face, north, veg, citrus, citrusEnd, fruit, appleFace, fruitEnd, lane,
    pivot, chilledWidth, pizzaWidth, tallStart, turn, bakeryExtension, exit, bounds, fishWall, center, market, pastry, stands, tree,
    cart, gift, takeAway, scale, christmasX, christmasZ, ceiling, pillarRadius, pillars, woodEdge, sushi, wine, drinksWidth, juice };
}

export const room = roomPlan();

// Turn each linked set around its existing anchor. The crate and product editors
// receive the resulting stand transforms through the same follow() as in a drag.
export function inRoom(pose, bakery = false, plan = room) {
  const origin = bakery ? refrigeratedStand : shiftMarket(carrotStand);
  const target = bakery ? plan.pastry : plan.market;
  return { ...worldOffset(target, pose.x - origin.x, pose.z - origin.z), yaw: (pose.yaw ?? 0) + target.yaw };
}

export function roomViews(plan = room) {
  const { north, fruit, lane, veg, citrus, citrusEnd, face, appleFace, fruitEnd, sushi, tree, cart, pivot, turn } = plan;
  const mx = plan.market.x;
  const [cx, cz] = plan.stands.greens;
  function jar(back) {
    const eye = worldOffset(plan.gift, back ? 0.156 : 0.045, back ? -0.71 : 0.302);
    const target = worldOffset(plan.gift, 0.0545, back ? -0.263 : -0.155);
    const shot = view(eye.x, eye.z, 1.598, target.x, target.z, 1.538, 24, 'gift-cart');
    // Both close-ups look over the deck. Step off it into the sweets aisle to walk.
    const start = worldOffset(plan.gift, 0.0545, 1.18);
    return { ...shot, followYaw: true, frameWidth: 0.149,
      start: { ...start, yaw: plan.gift.yaw, pitch: -0.12 } };
  }
  // x, z, y at the observation point, then x, z, y at the gaze target.
  function view(x, z, y, tx, tz, ty, fov, fixture) {
    return {
      fixture, eye: [x, y, z], target: [tx, ty, tz], fov,
      start: { x, z, yaw: Math.atan2(x - tx, z - tz), pitch: Math.atan2(ty - 1.57, Math.hypot(x - tx, z - tz)) },
    };
  }
  // Portrait close-ups are taken over the low glass. Place the walking
  // camera a step back so its collision radius clears the plinth.
  function closeUp(x, z, y, tx, ty, fov) {
    const shot = view(pivot + x, face + z, y, pivot + tx, face - 0.55, ty, fov);
    shot.start.z = face + 0.35;
    return shot;
  }
  function greens(x, z, height, tx, tz, ty, fov, frameWidth) {
    const pose = view(cx + x, cz + z, height, cx + tx, cz + tz, ty, fov, 'greens');
    pose.frameWidth = frameWidth;
    pose.start.z = Math.max(cz + 0.96, Math.min(pose.start.z, plan.takeAway.origin.z - .37));
    return pose;
  }
  // The tropical face is turned through 180°. Keep the camera coordinates
  // in shopper order, with walking starts on the clear strip by the berries.
  function fruits(x, z, y, tx, tz, ty, fov, frameWidth, fixture = 'tropical') {
    const [sx, sz] = plan.stands.tropical;
    const pose = view(sx - x, sz - z, y, sx - tx, sz - tz, ty, fov, fixture);
    const dx = Math.abs(x) > 2.45 ? x : tx;
    const dz = fixture === 'basket-pineapple' ? 1.82 : 1.247;
    pose.frameWidth = frameWidth;
    pose.start = {
      x: sx - dx, z: sz - dz, yaw: Math.atan2(tx - dx, tz - dz),
      pitch: Math.atan2(ty - 1.57, Math.hypot(tx - dx, tz - dz)),
    };
    return pose;
  }
  // The mushroom display faces the aisle with three baskets on its left.
  const fungi = inRoom(mushroomStand, false, plan);
  function mushrooms(x, z, height, tx, tz, ty, fov, frameWidth, baskets = false) {
    const pose = view(fungi.x + z, fungi.z - x, height, fungi.x + tz, fungi.z - tx, ty, fov,
      baskets ? 'pumpkin-baskets' : mushroomStand.id);
    pose.frameWidth = frameWidth;
    // Close-ups can sit above the crates. Enter the walk on the clear tiles.
    const dx = (baskets ? 1.46 : 1.24) - tz, dz = baskets ? tx + 1.76 : 0;
    pose.start = {
      x: fungi.x + tz + dx, z: fungi.z - tx + dz, yaw: Math.atan2(dx, dz),
      pitch: Math.atan2(ty - 1.57, Math.hypot(dx, dz)),
    };
    return pose;
  }
  const stand = inRoom(oliveStand, false, plan);
  function olives(x, z, height, tx, tz, ty, fov, frameWidth) {
    const pose = view(stand.x + x, stand.z + z, height, stand.x + tx, stand.z + tz, ty, fov, oliveStand.id);
    pose.frameWidth = frameWidth;
    // The lens can be directly over a tray. Start walking in the aisle.
    pose.start.z = stand.z + 1.04;
    pose.start.yaw = Math.atan2(x - tx, 1.04 - tz);
    pose.start.pitch = Math.atan2(ty - 1.57, Math.hypot(x - tx, 1.04 - tz));
    return pose;
  }
  const { fromDoor, ...entrance } = entranceViews(view, plan.doorway, face);
  return {
    aisle: view(lane + 0.013, appleFace + 2.325, 2.09, lane - 0.424, appleFace - 1.956, 0.521, 85.1),
    cross: { ...view(mx - 3.26, north + 2.748, 2.15, mx + 1.59, north + 1.536, 0.48, 47.4),
      start: { x: mx - 1.97, z: north + 2.22, yaw: -1.51, pitch: -0.26 } },
    reverse: view(citrusEnd + 1.46, north + 2.233, 1.78, citrusEnd - 1.55, north + 2.131, 0.318, 65.35),
    ...entrance,
    cream: view(pivot + 0.048, face + 1.62, 1.887, pivot - 1.136, face - 1.136, 0.549, 87.35),
    ...dairyViews(view),
    fromDoor,
    coldLane: view(pivot - 1.488, face + 1.816, 1.866, pivot + 1.45, face + 1.20, 0.543, 86.8),
    chilled: view(pivot + 3.35, face + 1.87, 1.81, pivot + 2.625, face - 1.04, 0.235, 85.4),
    sauces: closeUp(0.613, 0.208, 1.756, 0.666, 1.028, 53.1),
    coupe: closeUp(1.39, 0.246, 1.715, 1.511, 1.008, 53.4),
    bio: view(pivot + 3.32, face + 0.33, 1.50, pivot + 3.25, face - 0.682, 1.19, 40),
    eisberg: view(pivot + 2.48, face + 0.244, 1.63, pivot + 2.52, face - 0.425, 0.801, 57),
    melanges: view(pivot + 1.91, face + 0.21, 1.064, pivot + 1.822, face - 0.25, 0.704, 43),
    bioDetail: view(pivot + 3.07, face + 0.22, 1.503, pivot + 2.909, face - 0.682, 1.116, 28.7),
    saucesDetail: view(pivot + 0.597, face + 0.30, 1.048, pivot + 0.517, face - 0.11, 0.68, 51.2),
    from4M: {
      ...view(pivot + 1.05, face - 0.296, 1.601, pivot + 2.24, face - 0.688, 0.425, 48.6),
      // The phone looked over the glass. Leave room for a person on foot.
      start: { x: pivot + 1.06, z: face + 0.31, yaw: -1.03, pitch: -0.481 },
    },
    pizzas: view(pivot + 4.51, face + 1.293, 1.762, pivot + 5.257, face - 0.521, 0.885, 76),
    bakery: view(citrus - 1.531, north + 1.722, 1.81, citrus - 1.043, north - 0.218, 0.09, 84.1, 'pastry'),
    fnac: view(citrusEnd, north - 4.582, 1.971, citrusEnd - 1.66, north - 2.085, 0.641, 85.7),
    corner: view(turn + 4.041, face + 2.249, 1.876, turn + 2.242, face - 0.151, 0.21, 86.25),
    noel: view(tree.x + 3.19, tree.z - 2.776, 2.01, tree.x + 0.26, tree.z - 2.125, 0.91, 86.1, 'noel-tree'),
    carrots: view(mx - 1.414, north - 0.21, 1.72, mx + 0.06, north, 0.68, 74, 'carrot-stand'),
    ...primeurViews(view, inRoom, plan),
    salads: view(mx + 2.93, face + 0.69, 1.81, mx + 2.61, north - 0.57, 0.72, 66, 'salad-stand'),
    ...packViews(view, inRoom(shiftMarket(carrotStand), false, plan), inRoom(saladStand, false, plan)),
    champignons: mushrooms(-0.03, 1.78, 2.34, .023, .086, .811, 42.53, 1.839),
    champignonsEtCourges: mushrooms(-1.104, 2.784, 1.61, -0.471, 0.245, 0.678, 48.4, 3.529),
    parisVrac: mushrooms(0.068, 0.938, 1.481, 0, 0.41, 0.733, 52.8, 0.712),
    champignonsBio: mushrooms(0.163, 0.028, 1.648, 0.201, -0.522, 1.039, 40.9, 0.959),
    champignonsSuisses: mushrooms(-0.462, 0.183, 1.824, -0.391, -0.316, 0.947, 49.3, 0.731),
    meilleurPrix: mushrooms(-0.551, 1.005, 1.474, -0.399, 0.428, 0.738, 51.8, 0.744),
    pleurotes: mushrooms(0.467, 0.178, 1.429, 0.397, -0.148, 0.912, 48.6, 0.584),
    chanterelles: mushrooms(0.304, 0.586, 1.204, 0.414, 0.223, 0.775, 48.8, 0.614),
    shiitakes: mushrooms(0.339, 0.998, 1.067, 0.411, 0.594, 0.679, 46.2, 0.548),
    courges: mushrooms(-2.79, 1.977, 1.877, -1.265, 0.38, 0.527, 39.2, 1.941, true),
    champignonsSecs: mushrooms(-1.553, 0.473, 1.604, -1.148, 0.154, 0.896, 46.7, 0.89, true),
    potimarrons: mushrooms(-1.426, 1.346, 1.275, -1.089, 0.665, 0.699, 38.7, 0.802, true),
    butternut: mushrooms(-2.302, 0.669, 1.223, -1.602, 0.463, 0.567, 37, 0.75, true),
    groceries: view(mx + 2.06, veg - 1.79, 1.67, mx + 2.59, north + 0.49, 0.75, 67, 'olive-stand'),
    olives: olives(0, 1.99, 2.26, 0, 0.13, 0.876, 38.5, 2.84),
    olivesNoires: olives(-0.949, 0.888, 1.22, -0.82, 0.532, 0.657, 22.7, 0.364),
    olivesVertes: olives(-0.308, 0.836, 1.054, -0.134, 0.541, 0.657, 23.9, 0.311),
    olivesMarinees: olives(-0.606, 0.248, 1.472, -0.812, -0.144, 1.026, 24.6, 0.38),
    olivesDouces: olives(0.695, 0.93, 1.164, 0.857, 0.537, 0.653, 23.4, 0.369),
    olivesBio: olives(-0.381, -0.062, 1.706, -0.55, -0.456, 1.18, 23.3, 0.36),
    olivesMaxi: olives(0.089, 0.098, 1.609, 0.251, -0.407, 1.232, 32.2, 0.482),
    ...herbViews(inRoom(herbStand, false, plan), view),
    veg: view(mx + 5.15, north + 1.79, 1.79, mx + 2.32, veg - 0.42, 0.7, 60, 'vegetables'),
    ...tomatoViews(plan, view),
    choux: greens(-0.127, 2.79, 2.206, 0, 0.067, 0.805, 43.7, 4.756),
    racines: greens(-1.527, 1.089, 1.789, -1.321, 0.019, 0.764, 54.4, 1.278),
    feuilles: greens(-0.478, 1.069, 1.786, -0.533, 0.03, 0.789, 54.5, 1.282),
    poireaux: greens(0.249, 1.098, 1.796, 0.186, 0.008, 0.794, 55.3, 1.263),
    poireauDetail: greens(0.009, 0.827, 1.573, 0.014, 0.321, 0.751, 41.4, 0.51),
    fenouil: greens(0.41, 0.44, 1.7, 0.4, -0.24, 0.955, 39.7, 0.531),
    brocoli: greens(1.168, 1.08, 1.779, 1.261, 0.03, 0.782, 53.6, 1.252),
    balance: greens(-1.161, 1.356, 1.914, -2.017, 0.072, 0.787, 59.3),
    cardons: greens(1.174, 1.425, 1.94, 1.93, 0.101, 0.877, 58.8),
    emporter: view(cx - 1.206, cz + 1.761, 1.90, cx + 1.788, cz + 1.57, -0.358, 58.4),
    ...takeAwayViews(plan.takeAway, view),
    gifts: view(plan.gift.x + 1.872, plan.gift.z + 0.783, 1.677, plan.gift.x, plan.gift.z, 0.918, 53.7, 'gift-cart'),
    bocalCardons: jar(false),
    dosCardons: jar(true),
    tropical: fruits(-0.18, 2.36, 2.83, -0.103, 0.086, 0.714, 40, 5.93),
    fruitsDepuisCharrette: fruits(-3.29, 1.768, 1.613, -1.038, 0.066, 0.73, 57.7, 3.62),
    fruitsDepuisBalance: fruits(3.334, 1.821, 1.704, 1.052, 0.123, 0.73, 56.4, 3.61),
    paniersExotiques: fruits(-3.892, 2.452, 1.703, -3.13, 0.796, 0.576, 46, 2.21, 'basket-pineapple'),
    avocats: fruits(-1.908, 1.14, 1.764, -1.969, 0.06, 0.816, 51, 1.12),
    avocatsDuo: fruits(-2.15, 0.742, 1.426, -2.2, 0.329, 0.72, 46, 0.593),
    mangues: fruits(-1.139, 1.114, 1.77, -1.065, 0.039, 0.832, 53.5, 1.315),
    manguePremium: fruits(-1.572, 0.699, 1.343, -1.396, 0.318, 0.759, 43.9, 0.535),
    physalis: fruits(-0.492, 0.193, 1.72, -0.6, -0.233, 0.953, 42, 0.548),
    melonsEtLitchis: fruits(-0.323, 1.02, 1.891, -0.187, 0.052, 0.81, 48.2, 0.899),
    litchis: fruits(-0.279, 0.756, 1.261, -0.2, 0.339, 0.775, 43.2, 0.472),
    kiwis: fruits(0.383, 1.089, 1.75, 0.404, 0.053, 0.827, 52.6, 1.039),
    kiwisRouges: fruits(0.293, 0.185, 1.506, 0.202, -0.225, 0.968, 42.7, 0.483),
    plantains: fruits(0.885, 0.996, 1.829, 1.003, 0.073, 0.812, 54.7, 0.868),
    bananes: fruits(1.8, 1.128, 1.857, 1.8, 0.091, 0.822, 53.8, 1.542),
    bananesBio: fruits(1.497, 0.535, 1.315, 1.499, 0.019, 0.894, 33.7, 0.462),
    bananesChiquita: fruits(2.229, 0.646, 1.299, 2.105, 0.115, 0.872, 35.4, 0.507),
    balanceFruits: fruits(4.214, 1.423, 1.56, 2.635, -0.36, 0.743, 48.8, 2.52, 'fruit-scale'),
    apples: view(citrus + 4.402, appleFace + 1.334, 2.149, citrus + 3.397, appleFace - 1.493, 0.65, 85.4, 'pear-stand'),
    ...orchardViews(plan, view),
    cart: view(cart.x + 2.21, appleFace + 1.431, 2.32, cart.x - 0.14, appleFace - 0.447, 1.37, 55.3, 'charrette'),
    ...exoticViews(plan, view),
    appleLane: view(citrus - 1.67, appleFace + 0.827, 1.88, citrus + 1.33, appleFace + 0.854, 0.784, 58),
    sushi: view(sushi.x + 4.58, sushi.z - 2.22, 1.96, sushi.x + 1.63, sushi.z - 1.67, 1.47, 84.4),
    ...equipmentViews(plan, {
      'herb-scale': inRoom(herbScale, false, plan),
      'mushroom-stand': fungi,
      'carrot-stand': inRoom(shiftMarket(carrotStand), false, plan),
      [filets.id]: basketPose(plan),
    }, view),
    kiwisEtPommes: fruits(.04, 1.18, 1.81, .047, -.559, .983, 43, 1.69),
    ...berryViews(plan, view),
    ...clementineViews(plan, view),
    ...citrusViews(plan, view),
    ...bulbViews(plan, view),
    ...exitViews(plan, view),
  };
}

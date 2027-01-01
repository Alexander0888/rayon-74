import { worldOffset } from '../../floorGeometry.js';
import { attachments } from './vitrines/attachments.js';
import { caseProfile, saladShelves } from './shelves.js';

// Fixed cabinet sizes estimated from the two returns and front panel joints.
// Only the tie to the pillar changes when the hall tile pitch is recalibrated.
const frontRun = 6.10;
const cut = .72;
const end = 2.52;
const left = -cut, right = frontRun + cut;
const { rear, bumper, height, fascia } = caseProfile;
const board = left + rear, binSide = right - rear;
// The clips at the back of the front counter end just past the side returns.
const workBack = cut + rear * Math.tan(Math.PI / 8) + .005;
const top = .915;
const wall = 4.08;
const juicerEnd = 7.53;
// Retain the aisle edge. Seat the cart 2 mm short of the tile so the
// two footprints stay disjoint after transforming into the hall.
const juiceFront = 3.554;
const juiceRear = wall - .002;
const juiceDepth = juiceRear - juiceFront;
const hotHeight = 1.93;

export const counterLabels = [
  { id: 'salades', text: 'Salades', from: .55, to: 3.05 },
  { id: 'plats', text: 'Plats cuisinés', from: 3.05, to: 4.30 },
  { id: 'desserts', text: 'Desserts', from: 4.30, to: 5.55 },
];

// Model X = u, Y up, Z towards the customer. Depth is positive into the
// kitchen. Use the same frame for stock, photography and floor obstacles.
export function inTakeAway(plan, u, depth) {
  return worldOffset(plan.origin, u, -depth);
}

export function sectionPose(plan, section) {
  return { ...inTakeAway(plan, section.u, section.depth), yaw: plan.origin.yaw + section.turn };
}

function counter(id, from, to, miterLeft, miterRight, label) {
  const du = to[0] - from[0], dd = to[1] - from[1];
  const turn = Math.atan2(dd, du), w = Math.hypot(du, dd);
  const u = (from[0] + to[0]) / 2, depth = (from[1] + to[1]) / 2;
  const joint = Math.tan(Math.PI / 8);
  const a = miterLeft ? joint : 0, b = miterRight ? joint : 0;
  // Widest section is the stainless rail. Its outer corners coincide with
  // the next rail. Adjacent blocking rectangles meet on the inside of the mitres.
  const startPad = miterLeft ? a * bumper : .015;
  const endPad = miterRight ? b * bumper : .015;
  const offset = (rear - bumper) / 2, shift = (endPad - startPad) / 2;
  const width = w + startPad + endPad;
  // A flying camera can approach the recessed rails over the open deck.
  // Keep the low buffer and the two sloping end panels solid independently.
  const volume = (front, base, cap) => {
    const l = miterLeft ? a * front : -.015;
    const r = miterRight ? b * front : -.015;
    return {
      x: (l - r) / 2 - shift, w: w - l - r, d: rear - front,
      z: offset - (rear + front) / 2, base, height: cap,
    };
  };
  const hitBoxes = [volume(-bumper, 0, .72)];
  for (let i = 1; i < saladShelves.length; i++) {
    const next = saladShelves[i + 1];
    const base = i === 1 ? .72 : saladShelves[i].y - caseProfile.priceRail;
    const front = Math.min(saladShelves[i].lip - caseProfile.nose, fascia);
    hitBoxes.push(volume(front, base, next ? next.y - caseProfile.priceRail : height));
  }
  if (!miterLeft || !miterRight) {
    const x = (miterLeft ? 1 : -1) * w / 2 - shift;
    for (let i = 0; i < 8; i++) {
      const front = caseProfile.glass.front + (fascia - caseProfile.glass.front) * i / 8 - .013;
      const band = (height - .72) / 8;
      hitBoxes.push({ ...volume(front, .72 + i * band, .72 + (i + 1) * band), x, w: .03 });
    }
  }
  hitBoxes.push(...attachments(id,w,shift,offset,height));
  return {
    id, from, to, turn, span: w, a, b, label, offset, shift,
    u: u + shift * Math.cos(turn) - offset * Math.sin(turn),
    depth: depth + shift * Math.sin(turn) + offset * Math.cos(turn),
    w: width, d: rear + bumper, height, hitBoxes,
  };
}

const cases = [
  counter('emporter-plats-cote', [left, end], [left, cut], false, true, 'Plats cuisinés'),
  counter('emporter-angle-salades', [left, cut], [0, 0], true, true),
  counter('traiteur', [0, 0], [frontRun, 0], true, true),
  counter('emporter-angle-desserts', [frontRun, 0], [right, cut], true, true),
  counter('emporter-conveniences', [right, cut], [right, end], true, false, 'Conveniences'),
];

// Cabinet fronts face the aisle. A half turn puts a module against the
// back of the cold case. For an end panel, its local X runs along depth.
function unit(id, u0, u1, d0, d1, height, turn = 0, hitBoxes) {
  const side = Math.abs(turn) === Math.PI / 2;
  return {
    id: 'emporter-' + id, u: (u0 + u1) / 2, depth: (d0 + d1) / 2, turn,
    w: side ? d1 - d0 : u1 - u0, d: side ? u1 - u0 : d1 - d0, height, hitBoxes,
  };
}

const prep = [
  // Discrete counter appliances leave a clear preparation surface in the middle.
  { id: 'balance-entree', u: 4.42, depth: 1.44, w: .43, d: .52, h: .55 },
  { id: 'blender', u: 3.94, depth: 1.33, w: .23, d: .26, h: .44 },
  { id: 'robot', u: 3.55, depth: 1.42, w: .34, d: .43, h: .46 },
  { id: 'balance-fond', u: 1.61, depth: 1.44, w: .43, d: .52, h: .55 },
  { id: 'emballage', u: 1.14, depth: 1.45, w: .49, d: .614, h: .13 },
  { id: 'coupe-legumes', u: .62, depth: 1.418, w: .47, d: .57, h: .52 },
];
const bench = unit('preparation', board + .022, binSide, workBack, 1.89, 1.55, Math.PI);
bench.hitBoxes = [
  { w: bench.w, d: bench.d, height: top },
  { w: bench.w - .30, d: workBack - rear, z: (workBack + rear) / 2 - bench.depth, height: top },
  ...prep.map(p => ({ x: bench.u - p.u, z: p.depth - bench.depth, w: p.w, d: p.d, base: top, height: top + p.h })),
  { x: bench.u - .86, z: 1.22 - bench.depth, w: .158, d: .18, base: top, height: 1.15 },
  { x: bench.u - 5.24, z: -.16, w: .91, d: .72, base: top, height: 1.49 },
  { w: bench.w - .28, d: workBack - rear, z: (workBack + rear) / 2 - bench.depth, base: top, height: 1.55 },
];

const units = [
  unit('vitrine-chaude', left + .035, board - .245, end + .025, wall, hotHeight, -Math.PI / 2),
  // 17:08:44 and the floor grid at 17:09:14: roughly 40 cm of white
  // tile between the juice cart and the start of the next department.
  unit('mur', left, juicerEnd + .40, wall, wall + .12, 2.46),
  unit('planning', board, board + .022, workBack, end, 1.565, Math.PI / 2),
  bench,
  unit('bac', 5.245, binSide - .012, 2.04, 2.548, .985, Math.PI),
  unit('presse-agrumes', 6.846, juicerEnd, juiceFront, juiceRear, 1.83, 0, [
    { w: .684, d: juiceDepth, height: .73 },
    { w: .604, d: juiceDepth, base: .73, height: 1.83 },
  ]),
  unit('plancha', 5.455, 6.83, 3.458, wall, 1.135, 0, [
    { w: 1.375, d: .622, height: .906 },
    { x: -.349, w: .48, d: .5, base: .906, height: 1.135 },
    { x: -.04, z: -.263, w: .245, d: .096, base: .906, height: 1.135 },
  ]),
  unit('four', 4.531, 5.44, 3.292, wall, 1.975),
  unit('rotissoire', 3.506, 4.516, 3.292, wall, 1.919, 0, [
    { w: 1.01, d: .788, height: 1.919 },
    { x: -.545, z: .105, w: .09, d: .31, base: 1.38, height: 1.81 },
  ]),
  unit('meuble-bas', 2.724, 3.491, 3.35, wall, 1.25, 0, [
    { w: .767, d: .73, height: top },
    { x: .016, z: -.17, w: .61, d: .32, base: top, height: 1.25 },
    { x: .071, z: .158, w: .574, d: .316, base: top, height: 1.09 },
  ]),
  unit('plonge', 1.447, 2.709, 3.35, wall, 1.81, 0, [
    { w: 1.262, d: .73, height: top },
    { x: -.14, z: -.15, w: .51, d: .42, base: top, height: 1.81 },
    { x: .32, z: -.212, w: .461, d: .242, base: top, height: 1.2 },
    { z: -.253, w: 1.262, d: .224, base: top, height: 1.665 },
    { z: -.318, w: 1.262, d: .094, base: top, height: 1.81 },
    ...[-1,1].map(side => ({ x: side*.625, w: .012, d: .73, base: top, height: 1.063 })),
  ]),
  unit('hobart', .68, 1.432, 3.35, wall, 1.72, 0, [
    { w: .752, d: .73, height: 1.72 },
    { x: -.587, z: .007, w: .415, d: .686, height: 1.31 },
    { x: -.426, z: .497, w: .23, d: .222, height: .34 },
  ]),
  // The steel cabinet ends almost flush with the heated case (17:06:16).
  unit('armoire', board - .245, board, end + .025, wall, hotHeight + .01, Math.PI / 2),
  unit('seau', board + .032, .699, 1.921, 2.413, .627, Math.PI / 2),
  unit('chariot', board + .018, .851, 2.553, 3.042, 1.325, Math.PI / 2),
  unit('extincteur', board, .564, 3.063, 3.314, 1.03, Math.PI / 2),
];

// The hanging utensils end well above the press. Keep the free space
// beneath the utensils accessible to the inspection camera.
const tiles = units.find(s => s.id === 'emporter-mur');
const panini = units.find(s => s.id === 'emporter-plancha');
tiles.hitBoxes = [
  { w: tiles.w, d: tiles.d, height: tiles.height },
  { x: panini.u - tiles.u - .13, z: tiles.d / 2 + .068, w: .46, d: .136, base: 1.395, height: 1.856 },
];

export function takeAwayPlan(column, tile) {
  const origin = { x: column.x + .94 * tile, z: column.z + 2.52 * tile, yaw: Math.PI };
  return {
    origin, frontRun, cut, left, right, end, wall, board, top, cases, units, prep,
    // The shared hood stops over the oven's red panel. The rotisserie
    // has its own narrow flue (17:31:17), outside this canopy.
    hood: {
      u0: 4.68, u1: 6.84, front: 2.74, rear: wall, bottom: 2.28, top: 2.73,
      filterCenters: [5.20, 5.76, 6.32], filterDepth: 3.45, filterDrop: .255,
      risers: [5.34, 6.18], riserDepth: 3.46,
    },
  };
}

// The provisional return used to run across the kitchen. In both views
// along the aisle (17:06:12 and 18:51:35) it continues the fish wall.
export function charcuterie(room) {
  const start = room.north + .22 + 8.5 / 2 + .05;
  const stop = room.bounds.front - .05;
  return {
    x: room.fishWall + .59, z: (start + stop) / 2, yaw: Math.PI / 2,
    w: stop - start, d: .92, height: 2.802,
  };
}

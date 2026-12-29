import { halfExtents, worldOffset } from '../../floorGeometry.js';
import { bridge, giftLevels, tables, wings, woodLevels } from './layout.js';

const bottle = (diameter, height) => ({ width: diameter, depth: diameter, footprintRadius: diameter / 2, height });
const carton = (width, depth, height) => ({ width, depth, height, shelfStep: Math.abs(width - depth) < .01 ? 90 : 180 });
const daval = bottle(.089, .266);
const truffles = carton(.108, .064, .198);
export const sizes = {
  davalApricot: daval, davalPear: daval, davalApple: daval, davalBox: carton(.154, .153, .234),
  parini: bottle(.087, .302), spinetta: bottle(.08, .296), leon: bottle(.089, .311),
  moetWhite: carton(.099, .099, .32), moetPink: carton(.099, .099, .32),
  lindorMilk: truffles, lindorGold: truffles,
  spinettaCase: carton(.302, .151, .3), moetCase: carton(.335, .26, .316), leonCase: carton(.325, .236, .164),
};

// Each position is valid for any package that clears the posts, the shelf
// above, and the adjacent facings. Package dimensions stay metric on import.
export function fitsSeat(seat, size, yaw) {
  const radius = size.footprintRadius;
  const half = radius ? { x: radius, z: radius } : halfExtents({ w: size.width, d: size.depth }, yaw);
  return half.x <= seat.halfWidth && half.z <= seat.halfDepth && size.height <= seat.clearance;
}

function stock(prefix) {
  const slots = [], pieces = [];
  function group(type, name, { x, y, z, yaw = 0 }, cols, rows, dx, dz, clearance) {
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const center = worldOffset({ x, z, yaw }, (col - (cols - 1) / 2) * dx, ((rows - 1) / 2 - row) * dz);
      const key = prefix + '-' + name + '-' + (row + 1) + '-' + (col + 1);
      const slot = slots.length;
      slots.push({ id: key + '-slot', ...center, y, yaw, halfDepth: dz / 2 - .0005,
        halfWidth: dx / 2 - .0005, slope: 0, clearance });
      pieces.push({ id: key, type, slot, layer: 0, row, col });
    }
  }
  return { slots, pieces, group };
}

function localJuices() {
  const { group, pieces, slots } = stock('daval');
  const { base, deck, top, board } = woodLevels;
  group('davalApricot', 'abricot', { ...bridge, y: top }, 6, 3, .097, .096, .27);
  group('davalPear', 'poire', { ...bridge, z: bridge.z + .006, y: deck + board }, 5, 3, .097, .093, top - deck - 2 * board);
  for (const wing of wings) {
    const { yaw, side } = wing;
    const right = side > 0;
    const counter = worldOffset(wing, side * .137, .005);
    group(right ? 'davalApple' : 'davalPear', right ? 'pomme' : 'williams',
      { ...counter, yaw, y: deck }, 2, 3, .098, .103, .268);
    group('davalBox', right ? 'carton-d' : 'carton-g',
      { ...worldOffset(wing, 0, -.002), yaw, y: base + board }, 3, 2, .163, .156, deck - base - 2 * board);
  }
  return { slots, pieces };
}

export const riser = (i) => ({ x: tables[i] + [.046, 0, 0, -.046][i], z: -.078 });
export const riserWidth = .38;
export const riserDepth = .382;

function gifts() {
  const { group, pieces, slots } = stock('sushi');
  const { foot, middle, low, table, top } = giftLevels;
  const [left, gold, red, right] = tables;
  // The two green reserve cartons have independent, thin shelf supports.
  group('moetCase', 'moet-reserve', { x: left, y: foot, z: .08 }, 1, 1, .399, .32, low - foot - .024);
  for (const [i, y] of [foot, middle].entries()) {
    group('leonCase', 'leon-reserve-' + i, { x: right, y, z: .103 }, 1, 1, .39, .28, .167);
  }
  group('moetWhite', 'moet', { x: riser(0).x, y: low, z: .119 }, 3, 2, .113, .112, .335);
  group('parini', 'parini', { ...riser(0), y: table }, 4, 4, .092, .092, .34);
  group('moetPink', 'rose', { ...riser(1), y: top }, 3, 3, .117, .117, .33);
  group('lindorMilk', 'lait-haut', { ...riser(2), y: top }, 3, 5, .124, .073, .33);
  group('lindorGold', 'or', { x: gold, y: table, z: -.076 }, 3, 5, .115, .073, .324);
  group('lindorMilk', 'lait', { x: red, y: table, z: -.076 }, 3, 5, .115, .073, .324);
  group('spinetta', 'moscato', { x: riser(3).x, y: table, z: .016 }, 4, 2, .089, .094, .34);
  group('spinettaCase', 'moscato-reserve', { x: riser(3).x, y: table, z: -.178 }, 1, 1, .35, .17, .34);
  group('leon', 'leon', { x: right, y: low, z: .215 }, 5, 1, .106, .102, .34);
  group('leon', 'leon-d', { x: right + .218, y: low, z: -.047 }, 1, 4, .103, .102, .34);
  group('leonCase', 'leon-fond', { x: right - .046, y: low, z: -.091 }, 1, 1, .339, .282, .334);
  return { slots, pieces };
}

export const juiceStock = localJuices();
export const giftStock = gifts();

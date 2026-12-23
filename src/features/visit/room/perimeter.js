import * as THREE from 'three';
import { Model, cylinder, randomSource } from '../model.js';
import { coffeeMachine, holidayTree } from '../surroundings.js';
import { chilledCase, coldWall } from './coldCases.js';
import { bottles } from './season.js';
import { quarter, room } from './plan.js';

function sushiCounter(m) {
  const base = new Model();
  const counter = base.child([0, 0, -0.236], undefined, [0.904, 1, 1]);
  const front = counter.child([0, 0, 1.68]);
  front.box(m.frame, [0, 0.291, 0], [3.77, 0.582, 0.956]);
  front.box(m.satin, [0, 0.54, 0.473], [3.774, 0.062, 0.042]);
  m.letters(front, 'SUSHIZEN', [0, 0.276, 0.481], 0.84, 0.211, 'white');
  front.box(m.plain, [0, 0.32, 0.481], [0.822, 0.008, 0.002], undefined, 0xd22d24);
  front.box(m.glass, [0, 0.894, 0.357], [3.746, 0.722, 0.013], [-0.294, 0, 0]);
  front.box(m.glass, [0, 1.236, -0.108], [3.746, 0.019, 0.703]);
  front.box(m.steel, [0, 1.231, 0.253], [3.77, 0.043, 0.021]);
  for (const side of [-1, 1]) {
    front.box(m.glass, [side * 1.865, 0.868, -0.117], [0.013, 0.728, 0.715]);
    front.rod(m.frame, [side * 1.875, 0.563, 0.473], [side * 1.875, 1.234, 0.25], 0.019);
  }
  const toppings = [0xf3834a, 0xa8b450, 0xf2e5aa, 0xc0473b, 0xee894c];
  for (let row = 0; row < 3; row++) {
    const shelf = front.child([0, 0.579 + 0.225 * row, 0.247 - row * 0.091], [0.08, 0, 0]);
    shelf.box(m.satin, [0, 0, -0.099], [3.70, 0.038, 0.54]);
    shelf.box(m.led, [0, -0.017, 0.152], [3.652, 0.01, 0.023]);
    for (let i = 0; i < 14; i++) {
      const tray = shelf.child([(i - 6.5) * 0.257, 0.041, 0.048]);
      if (i < 3) {
        for (let j = -1; j <= 1; j++) {
          const x = j * 0.08;
          tray.put(cylinder, m.pack, [x, 0.058, 0], [0.038, 0.145, 0.038], undefined, [0xeb8c24, 0xd4cc62, 0xe6ba3e][row]);
          tray.put(cylinder, m.cream, [x, 0.141, 0], [0.022, 0.019, 0.022]);
          tray.put(cylinder, m.interior, [x, 0.062, 0], [0.039, 0.061, 0.039]);
        }
        continue;
      }
      tray.box(m.frame, [0, 0, 0], [0.238, 0.034, 0.173]);
      tray.box(m.glass, [0, 0.049, 0], [0.234, 0.067, 0.172]);
      for (let j = 0; j < 5; j++) {
        const x = (j - 2) * 0.044;
        tray.box(m.cream, [x, 0.033, 0], [0.039, 0.032, 0.11]);
        tray.box(m.pack, [x, 0.053, 0], [0.04, 0.016, 0.113], undefined, toppings[(i + j + row) % 5]);
      }
    }
  }
  counter.box(m.satin, [0, 0.579, 0.916], [3.768, 1.158, 0.553]);
  counter.box(m.frame, [0, 1.164, 0.916], [3.772, 0.055, 0.58]);
  counter.box(m.satin, [0, 0.562, -0.778], [3.764, 1.124, 0.62]);
  counter.box(m.charcoal, [-1.591, 0.745, -0.252], [0.55, 1.49, 2.848]);
  counter.box(m.charcoal, [1.378, 0.745, -0.252], [0.146, 1.49, 2.848]);
  for (const x of [-1.17, 0.38]) {
    counter.box(m.steel, [x, 1.289, 0.841], [0.061, 0.26, 0.119]);
    counter.box(m.frame, [x, 1.478, 0.84], [0.429, 0.3, 0.051], [0.19, 0, 0]);
    counter.box(m.pack, [x, 1.48, 0.868], [0.38, 0.25, 0.004], [0.19, 0, 0], 0x2780a6);
  }
  for (const x of [-0.56, -0.17, 0.19, 0.745, 1.053]) {
    counter.put(cylinder, m.steel, [x, 1.318, 1.055], [0.118, 0.256, 0.118]);
    counter.put(cylinder, m.dark, [x, 1.449, 1.055], [0.103, 0.008, 0.103]);
  }
  return base;
}

function wineShelf(m) {
  const rack = new Model();
  rack.box(m.frame, [0, 0.7, -0.199], [2.56, 1.4, 0.035]);
  for (let tier = 0; tier < 3; tier++) {
    const y = 0.15 + tier * 0.398;
    rack.box(m.frame, [0, y, 0], [2.56, 0.032, 0.396]);
    for (let col = 0; col < 5; col++) {
      const tierGroup = rack.child([(col - 2) * 0.497, y + 0.016, 0.095]);
      if (col % 2 === 0) bottles(tierGroup, m, 5, 0, 0);
      else for (let i = -2; i <= 2; i++) {
        tierGroup.box(m.pack, [i * 0.096, 0.142, 0], [0.092, 0.284, 0.161], undefined, tier ? 0xb03227 : 0xd0b994);
      }
    }
  }
  for (const x of [-1.274, 0, 1.274]) rack.box(m.frame, [x, 0.619, 0.188], [0.022, 1.238, 0.022]);
  return rack;
}

function juiceShelf(m) {
  const rack = new Model();
  for (let tier = 0; tier < 3; tier++) {
    const y = 0.05 + tier * 0.39;
    rack.box(m.oak, [0, y, 0], [1.10, 0.057, 0.5]);
    for (const side of [-1, 1]) {
      rack.box(m.oak, [side * 0.535, y + 0.221, 0], [0.03, 0.389, 0.495]);
      for (let i = 0; i < (tier ? 1 : 3); i++) {
        rack.box(m.oak, [0, y + 0.067 + i * 0.092, side * 0.241], [1.07, 0.066, 0.021]);
      }
    }
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.115;
      rack.put(cylinder, m.pack, [x, y + 0.149, 0.159], [0.055, 0.242, 0.055], undefined, tier === 2 ? 0xf49514 : 0xbd7821);
      rack.put(cylinder, m.interior, [x, y + 0.149, 0.159], [0.056, 0.101, 0.056]);
      rack.put(cylinder, m.pack, [x, y + 0.28, 0.159], [0.033, 0.032, 0.033], undefined, 0xffac3a);
      rack.put(cylinder, m.cream, [x, y + 0.305, 0.159], [0.026, 0.019, 0.026]);
    }
  }
  rack.box(m.frame, [0, 1.207, -0.237], [1.05, 0.577, 0.03]);
  m.letters(rack, 'Local', [0, 1.386, -0.212], 0.296, 0.105);
  return rack;
}

function offerBoard(m) {
  const board = new Model();
  board.box(m.steel, [0, 0.018, 0], [0.787, 0.036, 0.191]);
  board.box(m.satin, [0, 1.135, 0], [0.78, 2.236, 0.028]);
  for (const angle of [0, Math.PI]) {
    const face = board.child([0, 0, 0], [0, angle, 0]);
    face.box(m.plain, [0, 1.244, 0.016], [0.772, 2.017, 0.008], undefined, 0x34542e);
    m.letters(face, 'OFFRE', [0, 2.137, 0.022], 0.28, 0.085);
    m.letters(face, 'FESTIVE', [0, 2.056, 0.022], 0.337, 0.092);
    m.letters(face, 'DU JOUR', [0, 1.978, 0.022], 0.392, 0.081);
    for (let col = 0; col < 2; col++) for (let row = 0; row < 4; row++) {
      const x = col * 0.345 - 0.173, y = 1.758 - row * 0.306;
      face.box(m.cream, [x, y, 0.028], [0.339, 0.296, 0.006]);
      face.box(m.pack, [x, y + 0.016, 0.033], [0.167, 0.115, 0.003], [0, 0, 0.14], [0xd49b68, 0x9d3262, 0xa2a282, 0x85312d][row]);
      for (const dy of [-0.069, -0.093]) face.box(m.frame, [x, y + dy, 0.033], [0.174, 0.008, 0.002]);
    }
    m.letters(face, 'MANOR FOOD', [0, 0.462, 0.024], 0.55, 0.107);
  }
  return board;
}

function booth(m, place, overhead) {
  const { sushi, ceiling, drinksWidth } = room;
  place('sushizen', sushiCounter(m), { ...sushi, x: sushi.x + 0.236 }, 3.47, 3.848, 1.53, { fixed: true });
  place('sushi-drinks', coldWall(m, 0.48, 1.82, 1, ''),
    { x: sushi.x + 1.632, z: sushi.z + 1.997, yaw: quarter }, 0.49, 0.93, 1.82, { fixed: true });
  place('boissons', chilledCase(m, drinksWidth, 'Boissons'), { x: sushi.x - 2.24, z: sushi.z, yaw: -quarter },
    drinksWidth, 1.06, 1.59, { fixed: true });
  place('wine-shelf', wineShelf(m), room.wine, 2.581, 0.469, 1.40, { type: 'wine-shelf' });
  place('juice-shelf', juiceShelf(m), room.juice, 1.10, 0.501, 1.499);
  place('sushi-offer', offerBoard(m), { x: sushi.x + 1.832, z: sushi.z - 2.237, yaw: 2.079 },
    0.793, 0.195, 2.253, { type: 'market-sign', thin: true });
  const top = new Model();
  const canopy = top.child([sushi.x, 0, sushi.z], [0, quarter, 0]);
  canopy.box(m.satin, [0, 2.339, 0.192], [1.47, 0.398, 1.13]);
  canopy.box(m.frame, [0, 2.139, 0.192], [1.49, 0.064, 1.15]);
  canopy.put(new THREE.CylinderGeometry(0.344, 0.994, 0.577, 4, 1, false, Math.PI / 4), m.satin,
    [0, 2.79, 0.192], [1.05, 1, 0.82]);
  canopy.box(m.satin, [0, 3.13, 0.192], [0.557, 0.536, 0.46]);
  for (const x of [-0.82, 0.82]) canopy.rod(m.frame, [x, ceiling, 2.092], [x, 2.738, 2.092], 0.009);
  canopy.box(m.plain, [0, 2.722, 2.092], [2.37, 0.531, 0.112], undefined, 0x86bb24);
  for (const side of [-1, 1]) {
    const board = canopy.child([0, 2.72, 2.092], [0, side < 0 ? Math.PI : 0, 0]);
    m.letters(board, 'MANOR', [-0.475, 0, 0.061], 1.11, 0.34, 'ink');
    m.letters(board, 'FOOD', [0.623, 0, 0.061], 0.923, 0.34, 'white');
    board.box(m.plain, [0.073, 0.086, 0.062], [0.066, 0.068, 0.009], [0, 0, 0.69], 0xdc3126);
  }
  overhead.add(top.finish('Hotte et enseigne Manor Food', false));
}

function fishIsland(m) {
  const counter = new Model();
  counter.box(m.frame, [0, 0.062, 0], [7.36, 0.124, 1.34]);
  counter.box(m.wood, [0, 0.352, 0], [7.45, 0.49, 1.38]);
  counter.box(m.satin, [0, 0.62, 0], [7.45, 0.058, 1.38]);
  counter.box(m.frame, [0, 0.81, 0], [7.45, 0.366, 0.099]);
  counter.box(m.frame, [0, 1.032, 0], [7.46, 0.087, 0.27]);
  for (const s of [-1, 1]) {
    const half = counter.child([0, 0, 0], [0, s < 0 ? Math.PI : 0, 0]);
    half.box(m.glass, [0, 0.812, 0.658], [7.45, 0.365, 0.021], [-0.175, 0, 0]);
    half.box(m.glass, [0, 1.012, 0.34], [7.45, 0.019, 0.589]);
    half.box(m.steel, [0, 0.991, 0.625], [7.47, 0.04, 0.04]);
    half.box(m.cool, [0, 1.004, 0.125], [7.42, 0.012, 0.023]);
    for (let i = 0; i < 6; i++) half.box(m.frame, [(i - 2.5) * 1.48, 0.999, 0.352], [0.035, 0.038, 0.56]);
    for (let i = 0; i < 31; i++) for (const dz of [0.18, 0.46]) {
      const x = (i - 15) * 0.237;
      half.box(m.interior, [x, 0.669, dz], [0.227, 0.035, 0.268]);
      half.box(m.pack, [x, 0.708, dz], [0.189, 0.044, 0.231], undefined, [0xe88753, 0xe88054, 0xf0c9b0, 0x975843][Math.floor(i / 4) % 4]);
      half.box(m.cream, [x, 0.732, dz + 0.032], [0.077, 0.002, 0.14]);
    }
  }
  return counter;
}

function fishAndDeli(m, place, vegetables) {
  place('fish-island', fishIsland(m), { x: room.christmasX - 2.78, z: room.north - 1.39, yaw: quarter },
    7.47, 1.39, 1.08, { fixed: true });
  const { takeAway } = room;
  const deli = chilledCase(m, takeAway.width, 'Plats cuisinés', vegetables);
  place('traiteur', deli, takeAway, takeAway.width, takeAway.depth, 1.58, { fixed: true });
  place('traiteur-retour', coldWall(m, 8.23, 2.15, 11, 'CHARCUTERIE'),
    { x: room.market.x - 0.077, z: room.bounds.front - 0.64, yaw: Math.PI }, 8.23, 0.92, 2.17, { fixed: true });
  const fish = new Model();
  fish.box(m.charcoal, [0, 1.672, -0.544], [8.5, 3.344, 0.14]);
  fish.box(m.steel, [0, 0.561, 0.058], [8.45, 1.122, 0.983]);
  fish.box(m.glass, [0, 1.259, 0.39], [8.45, 0.514, 0.033], [-0.45, 0, 0]);
  for (let i = 0; i < 18; i++) {
    const x = (i - 8.5) * 0.465;
    fish.box(m.interior, [x, 1.116, 0.02], [0.44, 0.057, 0.578], [0.08, 0, 0]);
    fish.box(m.pack, [x, 1.164, 0.034], [0.377, 0.037, 0.51], [0.08, 0, 0], i % 4 ? 0xccbdb4 : 0xe78856);
  }
  for (const x of [-2.77, 0, 2.77]) {
    fish.box(m.led, [x, 1.511, 0.25], [2.752, 0.02, 0.034]);
    fish.box(m.satin, [x + 1.356, 1.278, 0.25], [0.022, 0.464, 0.034]);
  }
  m.letters(fish, 'POISSONNERIE', [0, 2.691, -0.469], 3.25, 0.49);
  place('poissonnerie', fish, { x: room.bounds.left + 0.74, z: room.north + 0.22, yaw: quarter }, 8.5, 1.27, 1.55, { fixed: true });
}

function fnac(group, m, place) {
  const { woodEdge, north, bounds } = room;
  const boards = new Model(), rand = randomSource(388);
  const width = bounds.right - woodEdge + 0.71;
  for (let i = 0; i < 80; i++) {
    const z = (i + 0.5) * 0.171 + north - 5.276;
    const a = 0.251 + rand() * 1.68;
    for (const [start, end] of [[0, a], [a, a + 1.99], [a + 1.99, width]]) {
      if (end <= start) continue;
      boards.box(m.oak, [woodEdge + (start + end) / 2, -0.003, z], [end - start - 0.002, 0.018, 0.169],
        undefined, i % 3 ? 0xe6d4b2 : 0xf5dfc8);
    }
  }
  boards.box(m.steel, [woodEdge, 0.005, north + 1.564], [0.026, 0.009, 13.684]);
  group.add(boards.finish('Seuil en bois côté Fnac', false));
  // End of the tiled aisle. Only the fixtures silhouetted against the next department.
  const end = new Model();
  for (let bay = 0; bay < 3; bay++) {
    const display = end.child([(bay - 1) * 0.849, 0, 0]);
    display.box(m.frame, [0, 0.872, -0.205], [0.845, 1.74, 0.062]);
    for (let row = 0; row < 4; row++) {
      const y = row * 0.37 + 0.179;
      display.box(m.oak, [0, y, 0.02], [0.846, 0.028, 0.489]);
      display.box(m.led, [0, y - 0.024, 0.235], [0.805, 0.009, 0.023]);
      for (let n = 0; n < 5; n++) {
        const parcel = display.child([(n - 2) * 0.159, y + 0.014, 0.113]);
        const color = [0x6e171d, 0xc1974c, 0xe5d69e, 0x465450, 0xdad0be][(n + row + bay) % 5];
        parcel.box(m.pack, [0, 0.136, 0], [0.146, 0.271, 0.207], undefined, color);
        parcel.box(m.interior, [0, 0.162, 0.106], [0.097, 0.079, 0.005]);
      }
    }
  }
  end.box(m.frame, [0, 1.78, 0.005], [2.55, 0.14, 0.52]);
  place('fnac-end', end, { x: woodEdge + 1.334, z: room.wine.z - 1.145, yaw: -quarter },
    2.56, 0.55, 1.87, { fixed: true });
  const station = new Model(), tree = new Model();
  coffeeMachine(station, m);
  holidayTree(tree, m);
  place('nespresso', station, { x: woodEdge + 1.02, z: north + 1.96, yaw: -quarter }, 0.71, 0.55, 1.7);
  place('coffee-tree', tree, { x: woodEdge + 1.08, z: north + 0.872, yaw: -quarter }, 1.01, 1.01, 1.998, { radius: 0.48 });
}

export function perimeter(group, m, place, overhead, vegetables) {
  booth(m, place, overhead);
  fishAndDeli(m, place, vegetables);
  fnac(group, m, place);
}

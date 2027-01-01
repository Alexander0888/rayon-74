import * as THREE from 'three';
import { Model, cylinder, lathe, plane, printFace, randomSource } from '../../model.js';
import { pastryFinish, fillTray } from './pastries.js';

const quarter = Math.PI / 2;
const green = 0x87a64b;
const tin = new THREE.CylinderGeometry(1, 1, 1, 10);
const handle = new THREE.TorusGeometry(.042, .0073, 5, 12, Math.PI);
const bag = new THREE.CylinderGeometry(.064, .059, .168, 9, 4);
for (let i = 0; i < bag.attributes.position.count; i++) {
  const p = bag.attributes.position;
  const u = p.getX(i), v = p.getY(i), w = p.getZ(i);
  const wrinkle = 1 + .084 * Math.sin(142 * v + 234 * u);
  p.setXYZ(i, u * wrinkle, v, .671 * w * wrinkle);
}
bag.computeVertexNormals();

function rack(m, trays) {
  const stand = new Model();
  const z = trays ? -.314 : -.293;
  stand.box(m.tile, [0, 1.155, z], [1.17, 1.438, .032], undefined, 0xfff4db);
  stand.box(m.steel, [0, 1.901, z], [1.215, .034, .044]);
  stand.box(m.steel, [0, .194, z], [1.164, .037, .029]);
  for (const side of [-1, 1]) {
    const x = .601 * side;
    stand.box(m.satin, [x, .994, z], [.035, 1.873, .063]);
    stand.box(m.steel, [x, .09, -.014], [.033, .04, .662]);
    for (let i = 0; i < 29; i++) stand.box(m.frame, [x, .501 + i * .049, z + .032], [.013, .026, .002]);
    for (const k of [-1, 1]) {
      stand.put(tin, m.frame, [x, .039, k * .283], [.039, .027, .039], [0, 0, quarter]);
      stand.put(tin, m.satin, [x, .039, k * .283], [.025, .028, .025], [0, 0, quarter]);
    }
    stand.box(m.satin, [side * .464, .287, .261], [.036, .574, .041]);
    stand.box(m.satin, [side * .464, .157, .005], [.026, .023, .531]);
    stand.box(m.satin, [side * .464, .163, z], [.026, .132, .024]);
  }
  return stand;
}

function shelf(stand, m, y, slope, depth = .566) {
  const level = stand.child([0, y, .031], [slope, 0, 0]);
  for (const side of [-1, 1]) {
    level.box(m.satin, [side * .541, -.041, -.044], [.032, .04, depth + .026]);
    level.box(m.steel, [side * .562, -.048, -.306], [.109, .08, .025]);
  }
  for (let i = 0; i < 11; i++) {
    level.box(m.oak, [0, -.011, ((i + .5) / 11 - .5) * depth], [1.17, .022, depth / 11 - .007]);
  }
  for (let j = 0; j < 2; j++) {
    level.rod(m.steel, [-.565, .043 + j * .043, depth / 2], [.565, .043 + j * .043, depth / 2], .0056);
  }
  for (const x of [-.566, 0, .566]) level.box(m.satin, [x, .039, depth / 2], [.012, .117, .014]);
  return level;
}

function ticket(m, text) {
  return m.print(256, 172, (ctx, w, h) => {
    ctx.fillStyle = '#ebe7dc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#181923'; ctx.fillRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#c2d869'; ctx.fillRect(4, 4, w - 8, 28);
    ctx.fillStyle = '#253026'; ctx.font = 'bold 20px Georgia';
    ctx.fillText('Frais & fait maison', 13, 25);
    ctx.fillStyle = '#fff8e6'; ctx.font = 'italic 38px Georgia';
    text.split('|').forEach((line, i) => ctx.fillText(line, 13, 82 + i * 41, 229));
    ctx.font = '12px Arial'; ctx.fillText('MANOR FOOD', 152, 155);
  }, .3);
}

function label(level, m, x, text, z = .295) {
  level.box(m.satin, [x, .042, z - .009], [.031, .018, .033]);
  const panel = level.child([x, .014, z], [-.27, 0, 0]);
  panel.box(m.frame, [0, 0, 0], [.135, .094, .009]);
  panel.put(plane, ticket(m, text), [0, 0, printFace(.009)], [.131, .089, 1]);
}

const trays = [
  [['croissant', 'Croissant'], ['croissant', 'Croissant|au beurre'], ['croissant', 'Croissant|rustique']],
  [['escargot', 'Escargot'], ['pain', 'Petit pain'], ['chocolat', 'Petit pain|au chocolat'], ['sucre', 'Boule|au sucre']],
  [['boule', 'Boules'], ['boule']],
];
function pastries(m) {
  const stand = rack(m, true);
  for (const [row, types] of trays.entries()) {
    const y = .577 + row * .449, width = 1.154 / types.length;
    const level = shelf(stand, m, y, .105);
    types.forEach(([kind, text], i) => {
      const x = (i - (types.length - 1) / 2) * width;
      const pan = level.child([x, .008, -.005]);
      pan.box(m.iron, [0, -.004, 0], [width - .004, .008, .538]);
      for (const s of [-1, 1]) {
        pan.box(m.steel, [s * (width / 2 - .006), .014, 0], [.006, .035, .535]);
        pan.box(m.satin, [0, .014, s * .265], [width - .009, .035, .007]);
      }
      fillTray(pan, m, kind, width - .021, .519, row * 419 + i * 136 + 17);
      if (text) label(level, m, x, text);
    });
    const guard = stand.child([0, y + .268, .159], [-.969, 0, 0]);
    guard.box(m.glass, [0, 0, 0], [1.152, .464, .005]);
    guard.box(m.film, [0, -.232, 0], [1.15, .008, .007]);
    for (const s of [-1, 1]) {
      guard.box(m.satin, [s * .562, .23, 0], [.024, .035, .025]);
      stand.box(m.steel, [s * .562, y + .397, -.168], [.012, .014, .279]);
    }
  }
  stand.box(m.plain, [0, .367, .295], [1.069, .302, .025], undefined, green);
  const print = m.print(768, 222, (ctx, w) => {
    ctx.fillStyle = '#1e2016'; ctx.textAlign = 'center';
    ctx.font = 'bold 119px Georgia'; ctx.fillText('Frais &', w / 2, 103);
    ctx.font = 'bold 80px Georgia'; ctx.fillText('fait maison', w / 2, 194);
  });
  stand.put(plane, print, [0, .367, .308], [1.008, .288, 1]);
  // The kraft sleeve holder projects past the cabinet and moves with it.
  const sleeve = stand.child([-.458, .376, .395], [-.058, 0, 0]);
  for (let i = 0; i < 13; i++) {
    sleeve.box(m.plain, [0, .047 + .016 * Math.sin(i * 7), (i - 6) * .009], [.2, .269, .007],
      [0, 0, .064 * Math.cos(i * 11)], i % 2 ? 0xb48445 : 0xce9d5c);
  }
  for (const s of [-1, 1]) {
    sleeve.box(m.oak, [s * .115, 0, 0], [.011, .217, .155]);
    sleeve.box(m.oak, [0, 0, s * .077], [.235, .217, .011]);
  }
  sleeve.box(m.oak, [0, -.111, 0], [.234, .01, .153]);
  return stand;
}

function carton(group, m, yaw, size = 1) {
  const box = group.child([0, 0, 0], [0, yaw, 0], [size, size, size]);
  const paper = m.paint(0xffefd2, .85);
  box.box(paper, [0, .084, 0], [.175, .168, .156]);
  box.box(m.pack, [0, .013, 0], [.177, .026, .158], undefined, 0xbac679);
  box.box(m.iron, [0, .089, .079], [.126, .105, .003]);
  m.decal(box, 55, [0, .089, .081], .121, .097);
  box.box(m.film, [0, .089, .082], [.123, .099, .001]);
  box.put(handle, paper, [0, .168, .001], [1, .628, 1]);
  for (const s of [-1, 1]) {
    box.box(paper, [0, .171, s * .041], [.176, .006, .075], [-s * .072, 0, 0]);
    for (let i = 0; i < 4; i++) {
      box.put(tin, m.pack, [s * .089, .088 + (i % 2 - .5) * .034, ((i >> 1) - .5) * .034],
        [.014, .002, .014], [0, 0, quarter], 0xa42f2f);
    }
  }
}

function packaged(level, m, row) {
  const rand = randomSource(83 + row * 742);
  for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) {
    const x = (i - 3.5) * .138;
    const type = row === 2 ? 48 + Number(i > 4) : row === 1 ? 50 + Number(i > 2) : 52 + Number(i > 5);
    const item = level.child([x, 0, .189 - k * .14], [0, (rand() - .5) * .105, 0], [1, .91 + .089 * rand(), 1]);
    item.put(bag, m.film, [0, .086, 0]);
    if (type === 53) {
      item.box(m.film, [0, .192, 0], [.109, .072, .055], [0, .132, .1]);
      item.box(m.pack, [0, .174, 0], [.081, .015, .046], [0, .15, .09], 0xec5798);
    } else {
      item.box(m.film, [0, .175, 0], [.125, .026, .021]);
    }
    for (let j = 0; j < 3; j++) {
      item.put(tin, m.pack, [0, .027 + .046 * j, 0], [.053, .054, .034],
        [0, 0, j ? (rand() - .5) * .134 : 0], j % 2 ? 0xd1964a : 0xe6b265);
    }
    m.decal(item, type, [0, .082, .039], .108, .154);
  }
}

function biscuitStand(m) {
  const stand = rack(m, false);
  // Three rows of wrapped pastries above the permanent six carry boxes.
  for (const [row, y] of [.896, 1.206, 1.467].entries()) {
    const level = shelf(stand, m, y, .087, .535);
    packaged(level, m, row);
    label(level, m, row === 0 ? .162 : -.314, ['Biscuits', 'Sachets', 'Feuilletés'][row], .286);
  }
  stand.box(m.oak, [0, .562, .04], [1.176, .031, .561]);
  stand.box(m.oak, [0, .62, .316], [1.182, .088, .022]);
  for (let i = 0; i < 6; i++) carton(stand.child([(i - 2.5) * .189, .5775, .209]), m, 0);
  stand.box(m.plain, [0, .391, .298], [1.13, .343, .029], undefined, green);
  m.letters(stand, 'MANOR', [0, .432, .314], .572, .174, 'white');
  m.letters(stand, 'FOOD', [0, .316, .314], .271, .119, 'white');
  return stand;
}

const base = lathe([[0, 0], [.231, 0], [.226, .034], [.157, .08], [.061, .137], [.039, .184]], 28);
function roundDisplay(m) {
  const stand = new Model();
  stand.put(base, m.iron, [0, 0, 0]);
  stand.put(cylinder, m.iron, [0, .859, 0], [.039, 1.39, .039]);
  for (let tier = 0; tier < 5; tier++) {
    const y = .291 + .304 * tier, radius = .329 - tier * .031;
    stand.put(cylinder, m.frame, [0, y - .012, 0], [radius, .024, radius]);
    const n = [7, 5, 4, 3, 3][tier];
    for (let i = 0; i < n; i++) {
      const a = i / n * 2 * Math.PI + .417 * tier;
      const item = stand.child([0, y, 0], [0, a, 0]).child([0, 0, radius - .108]);
      if (tier === 4) {
        item.box(m.pack, [0, .151, 0], [.109, .302, .104], undefined, 0xeee5d1);
        m.decal(item, 56, [0, .151, .053], .108, .301);
        item.box(m.foil, [0, .304, 0], [.112, .006, .106], undefined, 0xd5b26a);
      } else carton(item, m, 0, .83);
    }
  }
  return stand;
}

export function bakeryEnd(m, place, { rack, biscuits, pedestal }) {
  const pastry = { ...m, ...pastryFinish(m) };
  place('sortie-four', pastries(pastry), rack, 1.241, .737, 1.937, {
    overhangs: [{ x: -.456, z: .412, w: .249, d: .153, base: .241, height: .593 }],
  });
  place('sortie-biscuits', biscuitStand(m), biscuits, 1.241, .72, 1.937);
  place('sortie-tour', roundDisplay(m), pedestal, .666, .666, 1.814, { radius: .333 });
}

import * as THREE from 'three';
import { Model, cylinder, plane, randomSource } from '../../model.js';
import { atlasBatch } from '../fourM/surface.js';
import { sleeve, tile, vessel } from './shapes.js';

const halfTurn = Math.PI / 2;
const origin = [0, 0, 0];
const panes = new THREE.ShapeGeometry(new THREE.Shape([
  new THREE.Vector2(-.517, .44), new THREE.Vector2(.504, .44), new THREE.Vector2(.504, .606),
  new THREE.Vector2(.099, 1.553), new THREE.Vector2(-.517, 1.553),
]));

// Interior face of each shelf lip, left to right from the end by the juices.
// Cold tea and canned drinks on top; glass bottles and energy drinks below.
// Complements in the hidden rows are estimates, without SKU or order data.
export const shelves = [
  { y: .474, front: .438, rows: 10, lanes: [
    [54, 6, 'pet', 0x48cfc2, 0xffada8], [55, 6, 'pet', 0xbdd4e8, 0xebf0ed],
    [55, 4, 'pet', 0xb7cce1, 0xea3324], [56, 6, 'can'], [57, 8, 'can'],
  ] },
  { y: .817, front: .23, rows: 8, lanes: [
    [45, 2, 'glass', 0x347663, 0xe4dfd4], [46, 3, 'glass', 0x12734d, 0x3eb681],
    [47, 3, 'glass', 0xaccacd, 0x2c9962], [48, 3, 'pet', 0x2c6841, 0x299957],
    [49, 3, 'pet', 0xba5c14, 0x45a85b], [50, 3, 'can'], [51, 5, 'can'],
    [52, 4, 'can'], [53, 4, 'can'],
  ] },
  { y: 1.144, front: .079, rows: 6, lanes: [
    [40, 5, 'pet', 0x642711, 0xf6be56], [41, 5, 'pet', 0xada540, 0x339657],
    [42, 6, 'pet', 0x592719, 0xdadce3], [43, 7, 'can'], [44, 7, 'can'],
  ] },
];
export const drinks = {
  pet: { radius: .032, height: .208, label: [.076, .157] },
  glass: { radius: .0325, height: .237, label: [.036, .105] },
  can: { radius: .032, height: .16, label: [.009, .15] },
};

export function coldStock(width) {
  const items = [], random = randomSource(185157);
  for (const { y, front, rows, lanes } of shelves) {
    const pitch = (width - .074) / lanes.reduce((n, [, count]) => n + count, 0);
    let col = 0;
    for (const [print, count, kind, color = 0xb7bdc9, cap = 0xe7e8e9] of lanes) {
      for (let n = 0; n < count; n++, col++) for (let j = 0; j < rows; j++) {
        const x = .037 - width / 2 + pitch * (col + .5);
        const z = front - .044 - .071 * j;
        const yaw = (random() - .5) * (j ? .61 : .19);
        const edge = Math.abs(x) > width / 2 - .14;
        items.push({ kind, print, color, cap, x, y, z, yaw, row: j, edge });
      }
    }
  }
  return items;
}

const pet = [[0, .005], [.018, .004, .6], [.026, 0, .35], [.0315, .008], [.032, .02, 1.16],
  [.03, .026, .78], [.032, .032, 1.12], [.032, .04], [.029, .044, .57], [.0315, .049, 1.25],
  [.0315, .057], [.03, .064, .7], [.032, .073], [.032, .16], [.031, .168, 1.22],
  [.024, .178], [.014, .186], [.014, .199], [0, .199]];
const glass = [[0, .004], [.024, 0, .4], [.031, .004, .7], [.0325, .015],
  [.0325, .124], [.03, .142], [.025, .16], [.015, .183], [.011, .211], [.011, .23], [0, .231]];
const can = [[0, .004], [.024, 0, .62], [.028, .002], [.032, .009], [.032, .15],
  [.027, .155], [.028, .16], [.026, .16], [.025, .157], [0, .157, .75]];

function containers(m, items, fine) {
  const model = new Model(), batch = atlasBatch();
  const shapes = {};
  for (const [kind, profile] of Object.entries({ pet, glass, can })) {
    const { radius, height, label } = drinks[kind];
    const simple = [[0, 0], [radius, 0, .72], [radius, label[1]], [kind === 'can' ? .027 : .014, height - .01], [0, height - .01]];
    const sides = fine ? 16 : 8;
    shapes[kind] = {
      shell: vessel(fine ? profile : simple, sides),
      wrap: sleeve(radius + (fine ? .0003 : .0009), ...label, undefined, undefined, 0, sides / 2),
    };
  }
  const closure = new THREE.CylinderGeometry(1, 1, 1, fine ? 14 : 7);
  for (const { x, y, z, kind, print, color, cap, yaw, row } of items) {
    const { shell, wrap } = shapes[kind];
    const bottle = model.child([x, y, z], [0, yaw, 0]);
    const shade = 1 - row * .063;
    bottle.put(shell, m.cold, origin, undefined, undefined, new THREE.Color(color).multiplyScalar(shade));
    const mineral = print === 54 || print === 55;
    batch.put(bottle, wrap, m.drink, print, mineral ? [0, .035, 0] : origin,
      mineral ? [1, .7, 1] : undefined, undefined, new THREE.Color(shade, shade, shade));
    if (kind === 'can') {
      if (fine) {
        bottle.put(closure, m.trim, [0, .158, -.002], [.006, .0016, .012]);
        bottle.put(closure, m.nail, [0, .159, .003], [.0038, .0006, .004]);
      } else bottle.put(closure, m.trim, [0, .155, 0], [.028, .01, .028]);
    } else {
      const r = kind === 'pet' ? .015 : .0125;
      bottle.put(closure, m.pack, [0, drinks[kind].height - .006, 0], [r, .012, r], undefined, cap);
    }
  }
  batch.finish();
  return model.finish('Boissons • ' + (fine ? 'Détail' : 'Allée'), false);
}

export function drinksCabinet(m, { w }) {
  const shell = new Model();
  shell.box(m.frame, [0, .029, -.007], [w - .032, .068, .986]);
  shell.box(m.black, [0, .257, -.013], [w - .02, .39, .99]);
  shell.box(m.chilledMetal, [0, .439, 0], [w, .035, 1.035]);
  shell.box(m.grille, [0, .953, -.492], [w - .012, 1.004, .052]);
  for (let i = -1; i <= 1; i++) {
    const x = i * w / 3;
    shell.box(m.lightWood, [x, .242, .499], [w / 3 - .003, .359, .036]);
    shell.box(m.frame, [x, .365, .514], [w / 3 - .002, .042, .016]);
    shell.box(m.trim, [x, .365, .521], [w / 3 - .003, .033, .004]);
  }
  shell.box(m.black, [-w / 2 + .153, .245, .517], [.117, .049, .009]);
  m.letters(shell, '3.1', [-w / 2 + .153, .245, .5217], .058, .032, 'white');
  shell.put(cylinder, m.trim, [-w / 2 + .244, .245, .515], [.012, .015, .012], [halfTurn, 0, 0]);
  shell.box(m.black, [0, 1.505, -.217], [w, .1, .59]);
  shell.box(m.lightWood, [0, 1.51, .084], [w - .033, .104, .028]);
  shell.box(m.lightWood, [0, 1.558, -.217], [w - .033, .011, .575]);
  m.letters(shell, 'Boissons', [0, 1.511, .0985], .553, .092, 'engraved');
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - .01);
    shell.box(m.lightWood, [x, .242, -.014], [.019, .36, 1.009]);
    shell.put(panes, m.pane, [x, 0, 0], undefined, [0, -halfTurn, 0]);
    shell.rod(m.black, [x, .603, .504], [x, 1.553, .099], .0098);
    shell.box(m.black, [x, .523, .504], [.018, .171, .02]);
    shell.box(m.black, [x, 1.004, -.509], [.018, 1.1, .024]);
    shell.box(m.black, [x, 1.549, -.204], [.019, .023, .606]);
  }
  for (const [i, { y, front }] of shelves.entries()) {
    const back = -.466;
    const thick = i ? .027 : .0175;
    shell.box(m.chilledMetal, [0, y - thick / 2, (front + back) / 2], [w - .041, thick, front - back]);
    if (i) {
      shell.box(m.pane, [0, y + .04, front - .003], [w - .043, .08, .005]);
      shell.box(m.trim, [0, y + .08, front - .003], [w - .043, .002, .005]);
      for (const x of [-w * .42, 0, w * .42]) {
        shell.box(m.satin, [x, y - .045, -.263], [.015, .036, .406]);
      }
    }
    const rail = shell.child([0, y - .014, front + .016], [i ? -.07 : -1.05, 0, 0]);
    rail.box(m.satin, [0, 0, 0], [w - .042, .039, .017]);
    for (let n = 0; n < 13; n++) {
      rail.put(tile(62), m.print, [(n - 6) * .16, 0, .0087], [.071, .032, 1]);
    }
    shell.box(m.cool, [0, i ? y - .032 : 1.449, i ? front - .018 : .045], [w - .052, .009, .018]);
  }
  shell.box(m.dark, [0, .461, .48], [w - .044, .008, .063]);
  for (let i = -93; i <= 93; i++) shell.box(m.chilledMetal, [i * .0112, .469, .48], [.005, .008, .06]);
  shell.box(m.pane, [0, .533, .508], [w - .041, .15, .007]);
  const cabinet = shell.finish('Boissons', false);
  const items = coldStock(w);
  const contacts = new Model();
  for (const { x, y, z, row } of items) if (row < 3) {
    contacts.put(plane, m.contact, [x, y + .0004, z], [.088, .088, 1], [-halfTurn, 0, 0]);
  }
  cabinet.add(contacts.finish('Pieds des boissons', false));
  // Bottles in the centre of each shelf are hidden behind two complete
  // rows. Retain all of them, including their label, cap and real height.
  const detailed = item => item.edge || item.row < 2;
  cabinet.add(containers(m, items.filter(item => !detailed(item)), false));
  const outside = items.filter(detailed);
  const lod = new THREE.LOD();
  lod.position.y = .98;
  for (const fine of [true, false]) {
    const level = containers(m, outside, fine);
    level.position.y = -.98;
    lod.addLevel(level, fine ? 0 : 3.9, .08);
  }
  cabinet.add(lod);
  return cabinet;
}

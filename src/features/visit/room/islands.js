import * as THREE from 'three';
import { Model, plane, randomSource } from '../model.js';
import { bananas } from '../produce.js';
import { makeRack } from '../carrot/fixtures.js';
import { crateShell } from '../carrot/crates.js';
import { rackCells } from '../carrot/layout.js';
import { createRackCrateEditor } from '../carrot/rackCrateEditor.js';
import { makeFloorBaskets } from '../pear/baskets.js';
import { loadOrchardTextures } from '../pear/display.js';
import { fillFruitCrate, orchardMaterials } from '../pear/fruit.js';
import { makeLocalSign } from '../pear/localSign.js';
import { cabbageEditors } from './choux/display.js';
import { potatoEnd, reverseSide } from './choux/neighbours.js';
import { batch } from './choux/surfaces.js';
import { quarter, room } from './plan.js';

// Group the provisional stock by silhouette and colour. Unidentified products
// intentionally have no SKU, shelf price or link to sales data.
const varieties = {
  orange: [4, 6, 0xf48618, 0xfa9e12], lemon: [4, 6, 0xffcf18, 0xf7e642],
  lime: [5, 7, 0x789722, 0x95bf22], pomelo: [3, 4, 0xf49c4b, 0xf3c55e],
  mandarin: [5, 7, 0xff7604, 0xfda20e], persimmon: [4, 6, 0xf49024, 0xe97115],
  grapes: [6, 10, 0xc3d46a, 0xc5bc30], dark: [6, 10, 0x37223d, 0x69304f],
  fig: [5, 7, 0x4c2234, 0x85476f], quince: [3, 5, 0xe9c540, 0xf3da68],
  berries: [7, 11, 0xc91e35, 0xeb4138], blue: [7, 11, 0x33476e, 0x524275],
  avocado: [4, 5, 0x314222, 0x613b2b], mango: [3, 5, 0x9bac2c, 0xd9541a],
  melon: [2, 3, 0xddbf7e, 0xaaa647], lychee: [7, 10, 0xcb6250, 0xcf8863],
  kiwi: [5, 7, 0x926435, 0xae8650],
  sweet: [4, 4, 0xbc6126, 0xe37c2b], onion: [4, 6, 0x9f3260, 0xac6629],
  nuts: [4, 6, 0xc9a879, 0xb4925c],
};
const stock = {
  citrus: ['orange', 'orange', 'lime', 'orange', 'pomelo', 'orange', 'orange', 'orange', 'pomelo', 'lemon', 'lemon', 'lime'],
  berries: ['berries', 'blue', 'berries', 'grapes', 'grapes', 'dark', 'fig', 'persimmon', 'quince'],
  mandarins: Array(6).fill('mandarin'),
  tropical: ['avocado', 'avocado', 'mango', 'mango', 'melon', 'melon', 'lychee', 'kiwi', 'kiwi', 'banana', 'banana', 'banana'],
  vegetables: ['squash', 'squash', 'aubergine', 'pepper', 'yellow', 'pepper', 'tomato', 'tomato', 'tomato'],
};

const fruitBody = new THREE.SphereGeometry(1, 10, 7);
const leaf = new THREE.SphereGeometry(1, 6, 3);

function label(crate, m, z) {
  const card = crate.child([-0.087, 0.175, z], [-0.38, 0, 0]);
  card.box(m.frame, [0, 0, 0], [0.134, 0.081, 0.009]);
  card.box(m.frame, [0, -0.041, -0.009], [0.023, 0.059, 0.009]);
  card.box(m.cream, [0, 0.021, 0.005], [0.075, 0.005, 0.002]);
  card.box(m.cream, [-0.029, -0.012, 0.005], [0.039, 0.004, 0.002]);
  card.box(m.cream, [0.032, -0.017, 0.005], [0.033, 0.008, 0.002]);
}

function loadedCrate(crate, m, orchard, type, rand, half = false) {
  const depth = half ? 0.26 : 0.54;
  crateShell(half ? crate.child([0, 0, 0], undefined, [1, 1, 0.49]) : crate, orchard);
  if (type === 'banana') {
    crate.box(m.pack, [0, 0.055, 0], [0.357, 0.042, 0.552], undefined, 0x3c679b);
    for (let row = 0; row < 4; row++) for (const side of [-1, 1]) {
      bananas(crate, m, [side * 0.087, 0.109 + 0.03 * rand(), (row - 1.5) * 0.133], 0.089, side * (0.16 + 0.1 * rand()));
    }
    return;
  }
  const [cols, fullRows, a, b] = varieties[type];
  const rows = half ? Math.ceil(fullRows / 2) : fullRows;
  const pitch = 0.35 / cols, span = depth / rows;
  const height = Math.min(pitch * 0.55, span * 0.54);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = (i + 0.5 - cols / 2 + 0.13 * (rand() - 0.5)) * pitch;
    const z = (j + 0.5 - rows / 2 + 0.13 * (rand() - 0.5)) * span;
    const y = Math.max(0.105, height + 0.044) + 0.032 * rand();
    const rx = pitch * (0.444 + rand() * 0.092), rz = span * (0.425 + rand() * 0.12);
    const tint = new THREE.Color(a).lerp(new THREE.Color(b), rand()).multiplyScalar(0.78 + rand() * 0.33);
    const rot = [0.04 - rand() * 0.12, (rand() - 0.5) * 0.79, 0.2 - 0.4 * rand()];
    crate.put(fruitBody, m.produce, [x, y, z], [rx, height, rz], rot, tint);
    if (['mandarin', 'persimmon'].includes(type) && rand() > 0.43) {
      crate.put(leaf, m.produce, [x + 0.009, y + height, z], [rx * 0.73, 0.0035, rz * 0.25],
        [0.18, rand() * 6, 0.19], rand() < 0.6 ? 0x4a712b : 0x6e9a27);
    }
  }
  if (['grapes', 'dark', 'berries', 'blue', 'fig'].includes(type)) {
    for (let i = 0; i < 2; i++) for (let j = 0; j < (half ? 1 : 2); j++) {
      const x = (i - 0.5) * 0.175, z = half ? 0 : (j - 0.5) * depth / 2;
      crate.box(m.glass, [x, 0.176, z], [0.168, 0.01, 0.248]);
      crate.box(m.pack, [x, 0.183, z], [0.054, 0.002, 0.112], undefined, 0xf6efd7);
    }
  }
}

function sideStock(stand, m, orchard, vegetables) {
  const model = new Model();
  const paint = batch(vegetables);
  const rand = randomSource(557 + stand.id.charCodeAt(2));
  const shelf = model.child([0, stand.y, 0], [stand.slope, 0, 0]);
  const cap = ['mandarins', 'potatoes'].includes(stand.id);
  rackCells(stand.columns).forEach(({ x, z }, index) => {
    const col = index % stand.columns, type = stock[stand.id]?.[col];
    const crate = shelf.child([x, 0.004, z]);
    if (stand.id === 'potatoes' || stand.id === 'vegetables') {
      crateShell(crate, orchard);
      if (stand.id === 'potatoes') potatoEnd(crate, m, paint, col, index >= stand.columns, rand);
      else reverseSide(crate, m, paint, type, rand);
      for (const side of [-1, 1]) {
        paint.slate(crate, plane, 19, [side * 0.12, 0.065, side * 0.294], [0.087, 0.022, 1], [0, side < 0 ? Math.PI : 0, 0]);
      }
    } else if (type === 'mango' || (stand.id === 'berries' && index === 11)) {
      for (const offset of [-0.15, 0.15]) loadedCrate(crate.child([0, 0, offset]), m, orchard, type, rand, true);
    } else loadedCrate(crate, m, orchard, type, rand);
    if (index < stand.columns) label(crate, m, -0.258);
    if (cap && index >= stand.columns) {
      const foot = model.child([x, 0.17, 0.303], [0.16, 0, 0]);
      const type = stand.id === 'mandarins' ? (col % 3 ? 'nuts' : 'mandarin') : (col < 3 ? 'sweet' : 'onion');
      foot.box(m.dark, [0, -0.038, 0], [0.375, 0.032, 0.56]);
      loadedCrate(foot, m, orchard, type, rand);
    }
  });
  paint.finish();
  return model.finish(stand.name);
}

const fruitOrder = [
  'golden', 'granny', 'blush', 'blush', 'red', 'blush', 'red', 'conference', 'kaiser', 'abate', 'fred', 'decana',
  'red', 'red', 'blush', 'blush', 'red', 'golden', 'red', 'conference', 'louise', 'abate', 'nashi', 'swiss',
];

function applesAndPears(root, m, orchard, stand, proxy) {
  const models = fruitOrder.map((type, i) => {
    const model = new Model(), apples = i % 12 < 7;
    fillFruitCrate(model, orchard, type, 8311 + i * 335, !apples, false);
    if (apples && i < 12) label(model, m, -0.26);
    if (i === 13) {
      for (const x of [-0.087, 0.087]) for (const z of [-0.133, 0.133]) {
        model.box(m.glass, [x, 0.148, z], [0.167, 0.028, 0.257]);
        model.box(m.cream, [x, 0.168, z], [0.056, 0.009, 0.116]);
      }
    }
    return model.finish(type);
  });
  root.add(...models);
  return createRackCrateEditor({
    root, stand, proxy, slots: rackCells(12), types: fruitOrder, models, ids: fruitOrder.map((name, i) => name + '-' + (i + 1)),
    bounds: room.bounds, kind: 'pear-crate', pickHeight: 0.236,
  });
}

export async function createIslands(materials, m, renderer, signal, vegetables) {
  const textures = await loadOrchardTextures(materials, renderer, signal);
  if (!textures) return null;
  const root = new THREE.Group(), fixtures = [];
  root.name = 'Fruits et légumes';
  const orchard = orchardMaterials(materials, textures);
  const wood = materials.textures['carrot-stand-oak'];
  const editors = [];
  for (const [id, [x, z, yaw, columns]] of Object.entries(room.stands)) {
    const stand = { id, name: id, x, z, yaw, columns, w: columns * 0.4 + 0.1, d: 1.25, y: 0.68, slope: 0.35,
      openBase: ['potatoes', 'mandarins'].includes(id), dispenser: ['potatoes', 'mandarins', 'tropical'].includes(id) };
    const { group, proxy } = makeRack(materials, wood, stand);
    root.add(group);
    const fixture = { ...stand, node: group, height: 1.14 };
    if (id === 'pear-stand') {
      const crates = applesAndPears(root, m, orchard, stand, proxy);
      editors.push(crates);
      fixture.follow = crates.setStandPose;
      fixture.proxy = proxy;
    } else if (id === 'greens') {
      const display = cabbageEditors(root, stand, proxy, room.bounds, m, orchard, vegetables);
      editors.push(...display);
      fixture.follow = (pose) => display.forEach((editor) => editor.setStandPose(pose));
      fixture.proxy = proxy;
      fixture.height = 1.23;
    } else group.add(sideStock(stand, m, orchard, vegetables));
    fixtures.push(fixture);
  }
  const local = makeLocalSign(materials, textures['local-sign']);
  const reverse = new Model();
  reverse.put(plane, materials.material({ map: textures['local-sign'], roughness: 0.54 }), [0, 1.3305, -0.007],
    [0.395, 0.551, 1], [0, Math.PI, 0]);
  local.node.add(reverse.finish('Local', false));
  local.node.position.set(room.citrus - 0.31, 0, room.appleFace - 0.32);
  local.node.rotation.y = -0.17;
  root.add(local.node);
  const floor = makeFloorBaskets(materials, m, orchard, textures, 0);
  const aroundCart = [[-0.318, -1.414], [0.239, -1.439], [0.777, -1.152]];
  floor.fixtures.forEach(({ node }, i) => {
    const [dx, dz] = aroundCart[i];
    node.position.set(room.cart.x + dx, 0, room.cart.z + dz);
    node.rotation.y = quarter;
  });
  root.add(floor.group);
  fixtures.push(local, ...floor.fixtures);
  return { root, fixtures, editors, hudSources: floor.hudSources,
    dispose() { editors.forEach((editor) => editor.dispose()); floor.dispose(); } };
}

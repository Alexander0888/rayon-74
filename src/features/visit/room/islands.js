import * as THREE from 'three';
import { Model, plane, randomSource } from '../model.js';
import { fillTropical, loadTropical } from './tropical/display.js';
import { fillBerries } from './baies/display.js';
import { loadBerries } from './baies/materials.js';
import { fillClementines } from './clementines/display.js';
import { lower } from './clementines/layout.js';
import { loadClementines } from './clementines/materials.js';
import { fillCitrus } from './agrumes/display.js';
import { loadCitrus } from './agrumes/materials.js';
import { islandRolls } from '../equipment/layout.js';
import { makeRack } from '../carrot/fixtures.js';
import { crateShell } from '../carrot/crates.js';
import { rackCells } from '../carrot/layout.js';
import { fillOrchard } from './verger/display.js';
import { loadOrchardStock } from './verger/materials.js';
import { cartBaskets } from './tropical/baskets.js';
import { loadOrchardTextures } from '../pear/display.js';
import { orchardMaterials } from '../pear/fruit.js';
import { cabbageEditors } from './choux/display.js';
import { vegetableBaskets } from './tomates/baskets.js';
import { fillTomatoes } from './tomates/display.js';
import { loadTomatoes } from './tomates/materials.js';
import { potatoEnd } from './choux/neighbours.js';
import { batch } from './choux/surfaces.js';
import { room } from './plan.js';

// Group the provisional stock by silhouette and colour. Unidentified products
// intentionally have no SKU, shelf price or link to sales data.
const varieties = {
  sweet: [4, 4, 0xbc6126, 0xe37c2b], onion: [4, 6, 0x9f3260, 0xac6629],
};

const fruitBody = new THREE.SphereGeometry(1, 10, 7);

function label(crate, m, z) {
  const card = crate.child([-0.087, 0.175, z], [-0.38, 0, 0]);
  card.box(m.frame, [0, 0, 0], [0.134, 0.081, 0.009]);
  card.box(m.frame, [0, -0.041, -0.009], [0.023, 0.059, 0.009]);
  card.box(m.cream, [0, 0.021, 0.005], [0.075, 0.005, 0.002]);
  card.box(m.cream, [-0.029, -0.012, 0.005], [0.039, 0.004, 0.002]);
  card.box(m.cream, [0.032, -0.017, 0.005], [0.033, 0.008, 0.002]);
}

function loadedCrate(crate, m, orchard, type, rand) {
  crateShell(crate, orchard);
  const [cols, rows, a, b] = varieties[type];
  const pitch = 0.35 / cols, span = 0.54 / rows;
  const height = Math.min(pitch * 0.55, span * 0.54);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = (i + 0.5 - cols / 2 + 0.13 * (rand() - 0.5)) * pitch;
    const z = (j + 0.5 - rows / 2 + 0.13 * (rand() - 0.5)) * span;
    const y = Math.max(0.105, height + 0.044) + 0.032 * rand();
    const rx = pitch * (0.444 + rand() * 0.092), rz = span * (0.425 + rand() * 0.12);
    const tint = new THREE.Color(a).lerp(new THREE.Color(b), rand()).multiplyScalar(0.78 + rand() * 0.33);
    const rot = [0.04 - rand() * 0.12, (rand() - 0.5) * 0.79, 0.2 - 0.4 * rand()];
    crate.put(fruitBody, m.produce, [x, y, z], [rx, height, rz], rot, tint);
  }
}

function potatoStock(stand, m, orchard, vegetables) {
  const model = new Model();
  const paint = batch(vegetables);
  const rand = randomSource(557 + stand.id.charCodeAt(2));
  const shelf = model.child([0, stand.y, 0], [stand.slope, 0, 0]);
  rackCells(stand.columns).forEach(({ x, z }, index) => {
    const col = index % stand.columns;
    const crate = shelf.child([x, 0.004, z]);
    crateShell(crate, orchard);
    potatoEnd(crate, m, paint, col, index >= stand.columns, rand);
    for (const side of [-1, 1]) {
      paint.slate(crate, plane, 19, [side * 0.12, 0.065, side * 0.294], [0.087, 0.022, 1], [0, side < 0 ? Math.PI : 0, 0]);
    }
    if (index < stand.columns) label(crate, m, -0.258);
    else {
      const foot = model.child([x, 0.17, 0.303], [0.16, 0, 0]);
      const type = col < 3 ? 'sweet' : 'onion';
      foot.box(m.dark, [0, -0.038, 0], [0.375, 0.032, 0.56]);
      loadedCrate(foot, m, orchard, type, rand);
    }
  });
  paint.finish();
  return model.finish(stand.name);
}

export async function createIslands(materials, m, renderer, signal, vegetables) {
  const textures = await loadOrchardTextures(materials, renderer, signal);
  if (!textures) return null;
  const tropical = await loadTropical(materials, renderer, signal);
  if (!tropical) return null;
  const clementines = await loadClementines(materials, renderer, signal);
  if (!clementines) return null;
  const citrus = await loadCitrus(materials, renderer, signal, clementines.flesh.map);
  if (!citrus) return null;
  const fruit = await loadOrchardStock(materials, renderer, signal);
  if (!fruit) return null;
  const tomatoes = await loadTomatoes(materials, renderer, signal);
  if (!tomatoes) return null;
  const berries = await loadBerries(materials, renderer, signal);
  if (!berries) return null;
  const root = new THREE.Group(), fixtures = [];
  root.name = 'Fruits et légumes';
  const orchard = orchardMaterials(materials, textures);
  const wood = materials.textures['carrot-stand-oak'];
  const editors = [];
  for (const [id, [x, z, yaw, columns]] of Object.entries(room.stands)) {
    const stand = { id, name: id, x, z, yaw, columns, w: columns * 0.4 + 0.1, d: 1.25, y: 0.68, slope: 0.35,
      openBase: ['potatoes', 'mandarins'].includes(id), dispensers: islandRolls[id] };
    if (id === 'mandarins') {
      stand.lowerShelf = lower;
      stand.cheek = [0.611, 1.063];
    }
    const { group, proxy, overhangs } = makeRack(materials, wood, stand);
    root.add(group);
    const fixture = { ...stand, node: group, overhangs, height: 1.14 };
    if (['pear-stand', 'greens', 'tropical', 'mandarins', 'citrus', 'vegetables', 'berries'].includes(id)) {
      let display;
      if (id === 'pear-stand') {
        const side = fillOrchard(root, group, stand, proxy, room.bounds, fruit);
        display = side.editors;
        fixture.copyStock = side.copyStock;
      } else if (id === 'citrus') {
        const side = fillCitrus(root, group, stand, proxy, room.bounds, citrus);
        fixture.overhangDistance = side.overhangDistance;
        display = side.editors;
        fixture.copyStock = side.copyStock;
      } else if (id === 'vegetables') {
        const side = fillTomatoes(root, group, stand, proxy, room.bounds, tomatoes);
        display = side.editors;
        fixture.copyStock = side.copyStock;
      } else if (id === 'mandarins' || id === 'berries') {
        const end = id === 'berries'
          ? fillBerries(root, stand, proxy, room.bounds, berries)
          : fillClementines(root, group, stand, proxy, room.bounds, clementines);
        display = end.editors;
        fixture.copyStock = end.copyStock;
      } else if (id === 'tropical') display = fillTropical(root, group, stand, proxy, room.bounds, tropical, orchard);
      else display = cabbageEditors(root, stand, proxy, room.bounds, m, orchard, vegetables);
      editors.push(...display);
      fixture.follow = (pose) => display.forEach((editor) => editor.setStandPose(pose));
      fixture.proxy = proxy;
      fixture.height = id === 'tropical' ? 1.36 : 1.23;
    } else group.add(potatoStock(stand, m, orchard, vegetables));
    fixtures.push(fixture);
  }
  const baskets = vegetableBaskets(m, vegetables, tomatoes);
  baskets.position.set(room.market.x + 5.27, 0, room.veg - 0.801);
  baskets.name = 'gift-baskets';
  root.add(baskets);
  fixtures.push({ id: baskets.name, node: baskets, w: 0.984, d: 0.97, height: 0.994 });
  fixtures.push(...cartBaskets(root, room.cart, tropical));
  return { root, fixtures, editors, hudSources: [],
    dispose() { editors.forEach((editor) => editor.dispose()); } };
}

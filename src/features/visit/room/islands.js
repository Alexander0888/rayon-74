import * as THREE from 'three';
import { fillTropical, loadTropical } from './tropical/display.js';
import { fillBerries } from './baies/display.js';
import { loadBerries } from './baies/materials.js';
import { fillClementines } from './clementines/display.js';
import { lower } from './clementines/layout.js';
import { loadClementines } from './clementines/materials.js';
import { fillCitrus } from './agrumes/display.js';
import { loadCitrus } from './agrumes/materials.js';
import { fillBulbs } from './bulbes/display.js';
import { bottom } from './bulbes/layout.js';
import { loadBulbs } from './bulbes/materials.js';
import { islandRolls } from '../equipment/layout.js';
import { makeRack } from '../carrot/fixtures.js';
import { fillOrchard } from './verger/display.js';
import { loadOrchardStock } from './verger/materials.js';
import { cartBaskets } from './tropical/baskets.js';
import { loadOrchardTextures } from '../pear/display.js';
import { orchardMaterials } from '../pear/fruit.js';
import { cabbageEditors } from './choux/display.js';
import { vegetableBaskets } from './tomates/baskets.js';
import { fillTomatoes } from './tomates/display.js';
import { loadTomatoes } from './tomates/materials.js';
import { room } from './plan.js';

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
  const bulbs = await loadBulbs(materials, renderer, signal);
  if (!bulbs) return null;
  const root = new THREE.Group(), fixtures = [];
  root.name = 'Fruits et légumes';
  const orchard = orchardMaterials(materials, textures);
  const wood = materials.textures['carrot-stand-oak'];
  const editors = [];
  for (const [id, [x, z, yaw, columns]] of Object.entries(room.stands)) {
    const stand = { id, name: id, x, z, yaw, columns, w: columns * 0.4 + 0.1, d: 1.25, y: 0.68, slope: 0.35,
      openBase: ['potatoes', 'mandarins'].includes(id), dispensers: islandRolls[id] };
    if (id === 'mandarins' || id === 'potatoes') {
      stand.lowerShelf = id === 'mandarins' ? lower : bottom;
      stand.pickStructure = id === 'potatoes';
      stand.cheek = [0.611, 1.063];
    }
    const { group, proxy, overhangs } = makeRack(materials, wood, stand);
    root.add(group);
    const fixture = { ...stand, node: group, overhangs, proxy, height: id === 'tropical' ? 1.36 : 1.23 };
    let display;
    if (id === 'tropical') display = fillTropical(root, group, stand, proxy, room.bounds, tropical, orchard);
    else if (id === 'greens') display = cabbageEditors(root, stand, proxy, room.bounds, m, orchard, vegetables);
    else {
      let side;
      if (id === 'pear-stand') side = fillOrchard(root, group, stand, proxy, room.bounds, fruit);
      else if (id === 'vegetables') side = fillTomatoes(root, group, stand, proxy, room.bounds, tomatoes);
      else if (id === 'berries') side = fillBerries(root, stand, proxy, room.bounds, berries);
      else if (id === 'mandarins') side = fillClementines(root, group, stand, proxy, room.bounds, clementines);
      else if (id === 'potatoes') side = fillBulbs(root, group, stand, proxy, room.bounds, bulbs);
      else if (id === 'citrus') side = fillCitrus(root, group, stand, proxy, room.bounds, citrus);
      if (side.overhangs) fixture.overhangs.push(...side.overhangs);
      if (side.overhangDistance) fixture.overhangDistance = side.overhangDistance;
      display = side.editors;
      fixture.copyStock = side.copyStock;
    }
    editors.push(...display);
    fixture.follow = (pose) => display.forEach((editor) => editor.setStandPose(pose));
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

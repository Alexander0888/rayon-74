import * as THREE from 'three';
import { Model } from '../model.js';
import { departmentBounds } from '../departmentLayout.js';
import { loadDisplayTextures } from '../texture.js';
import { makeRack } from '../carrot/fixtures.js';
import { crateSize } from '../carrot/layout.js';
import { createRackCrateEditor, rackCrateHitBox } from '../carrot/rackCrateEditor.js';
import { marketMaterials } from './details.js';
import { makeSaladCrates } from './produce.js';
import { makeMushroomCrates } from './mushrooms.js';
import { mushroomCrateSize, mushroomIds, mushroomSlots, mushroomStand, mushroomTypes,
  saladCrateProduct, saladIds, saladSlots, saladStand, saladTypes } from './layout.js';

const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
// These leaf surfaces are specific to the earlier statistics map.
const legacyLeaves = /^\.\/assets\/(?:trio-living|batavia|salade-pommee|romaine|iceberg)-/;
const freshUrls = Object.fromEntries(Object.entries(urls).filter(([path]) => !legacyLeaves.test(path)));
const saladPickHeight = 0.258;

function mistHeads(m, rack) {
  const model = new Model();
  const alloy = m.paint(0x999d94, 0.41, 0.63);
  const rubber = m.paint(0x2d3029, 0.81);
  for (const x of [-1.23, 0, 1.23]) {
    model.rod(alloy, [x, 0.91, -0.575], [x, 1.21, -0.575], 0.007);
    model.rod(alloy, [x, 1.21, -0.575], [x, 1.21, -0.478], 0.0056);
    model.box(rubber, [x, 1.206, -0.468], [0.025, 0.023, 0.022]);
    model.rod(alloy, [x, 1.201, -0.462], [x, 1.188, -0.454], 0.0054);
  }
  rack.add(model.finish('Buses d’humidification'));
}

export async function createSaladDisplay(m, renderer, signal, { bounds = departmentBounds, mushrooms, primeurs, fillEndives } = {}) {
  const textures = await loadDisplayTextures(m, primeurs ? freshUrls : urls, renderer.capabilities.getMaxAnisotropy(), signal, 'salad-');
  if (!textures) return null;
  const materials = marketMaterials(m, textures);
  materials.primeurs = primeurs;
  const root = new THREE.Group();
  root.name = 'Salades et champignons';
  const wood = m.textures['carrot-stand-oak'];
  const salad = makeRack(m, wood, saladStand);
  // The statistics map kept its roll on the other cheek.
  const fungi = mushrooms ? mushroomStand : { ...mushroomStand, dispensers: { left: 'short' } };
  const mushroom = makeRack(m, wood, fungi);
  mistHeads(m, salad.group);

  const saladModels = makeSaladCrates(m, materials, fillEndives);
  saladModels.forEach((node, index) => {
    const id = saladIds[index];
    const box = rackCrateHitBox(crateSize, saladTypes[index], saladPickHeight);
    node.userData.hudTargets = [{ id, product: saladCrateProduct(id), top: [0, box.max.y + 0.025, 0], box }];
  });

  function registerRack({ stand, rack, slots, types, ids, models, kind, dimensions, floorDimensions, pickHeight, height }) {
    root.add(rack.group, ...models);
    const editor = createRackCrateEditor({
      root, stand, slots, types, models, kind, dimensions, floorDimensions, pickHeight, ids, proxy: rack.proxy, bounds,
    });
    const fixture = { ...stand, node: rack.group, height, proxy: rack.proxy, overhangs: rack.overhangs, follow: editor.setStandPose };
    return { editor, fixture };
  }

  const racks = [
    registerRack({ stand: saladStand, rack: salad, slots: saladSlots, types: saladTypes, ids: saladIds,
      models: saladModels, kind: 'salad-crate', floorDimensions: primeurs?.saladFloor, pickHeight: saladPickHeight, height: 1.23 }),
    registerRack({ stand: fungi, rack: mushroom, slots: mushroomSlots, types: mushrooms?.types ?? mushroomTypes, ids: mushroomIds,
      models: mushrooms ? mushrooms.makeCrates(materials) : makeMushroomCrates(m, materials),
      kind: 'mushroom-crate', dimensions: mushroomCrateSize, pickHeight: mushrooms ? .24 : .205, height: mushrooms ? 1.21 : 1.15 }),
  ];
  return {
    root, editors: racks.map(({ editor }) => editor), fixtures: racks.map(({ fixture }) => fixture),
    dispose() { racks.forEach(({ editor }) => editor.dispose()); },
  };
}

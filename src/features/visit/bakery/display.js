import * as THREE from 'three';
import { departmentBounds } from '../departmentLayout.js';
import { worldOffset } from '../floorGeometry.js';
import { createProductEditor } from '../groceries/editor.js';
import { loadDisplayTextures } from '../texture.js';
import { makeBreadLayout, stockBakeryCounter } from './bread.js';
import { bakeryCounter, bakeryPartitions, breadStand, cakeCounter, counterMatThickness, counterStock, fitsPastrySeat,
  refrigeratedStand, refrigeratedStock, displayShelves } from './layout.js';
import { makePastryTemplates, pastryMaterials, pastrySizes } from './products.js';
import { assembleCase, caseMaterials, makeBakeryPartition, makePastryCase } from './stands.js';

const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });

export async function createBakeryDisplay(m, renderer, signal, {
  bounds = departmentBounds, partitionsVisible = true, full = false, bakeryExtension = 0, coldLine = null,
} = {}) {
  const textures = await loadDisplayTextures(m, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'bakery-');
  if (!textures) return null;
  const root = new THREE.Group();
  root.name = 'Pâtisserie et boulangerie';
  const materials = caseMaterials(m, textures);
  materials.freestandingSigns = partitionsVisible;
  materials.full = full;
  materials.coldLine = coldLine;
  const pastry = pastryMaterials(m, textures);
  const templates = makePastryTemplates(pastry, refrigeratedStock.pieces.concat(counterStock.pieces).map(({ type }) => type));

  function withStock(stand, { slots, pieces }, kind, refrigerated) {
    const { model, proxy } = makePastryCase(m, materials, stand, refrigerated);
    if (!refrigerated) {
      for (const { x, y, z } of slots) {
        model.box(materials.seal, [x, y - counterMatThickness / 2, z], [0.137, counterMatThickness, 0.155]);
      }
      for (const x of [-0.82, -0.49, -0.14, 0.22, 0.58, 0.86]) {
        const card = model.child([x, 0.644, 0.443], [-0.31, 0, 0]);
        card.box(materials.seal, [0, 0, 0], [0.078, 0.048, 0.007]);
        card.box(materials.warmRim, [0, 0.018, 0.004], [0.069, 0.003, 0.001]);
        card.box(pastry.dust, [-0.005, 0.009, 0.004], [0.047, 0.0024, 0.001]);
        card.box(pastry.dust, [0.018, -0.011, 0.004], [0.021, 0.005, 0.001]);
      }
    }
    const node = assembleCase(stand, model, proxy);
    const stock = new THREE.Group();
    stock.name = kind;
    root.add(node, stock);
    const editor = createProductEditor({
      root: stock, initial: stand, proxy, slots, pieces, sizesByType: pastrySizes, templates, bounds,
      kind, allowFloor: true, shelfStep: 15, seatFits: (seat, size, yaw) => fitsPastrySeat(stand, seat, size, yaw),
    });
    return { editor, fixture: { ...stand, node, proxy, follow: editor.setStandPose } };
  }

  const cold = withStock(refrigeratedStand, displayShelves(coldLine), 'chilled-pastry', true);
  const low = withStock(cakeCounter, counterStock, 'counter-pastry', false);
  const hot = { ...bakeryCounter, ...worldOffset(bakeryCounter, bakeryExtension / 2, 0), w: bakeryCounter.w + bakeryExtension };
  const breadRack = { ...breadStand, ...worldOffset(breadStand, bakeryExtension, 0) };
  const warm = makePastryCase(m, materials, hot, false, true);
  stockBakeryCounter(warm.model, materials, pastry, hot);
  const bread = makeBreadLayout(m, materials, pastry, textures, breadRack);
  const counter = assembleCase(hot, warm.model, warm.proxy);
  const basket = assembleCase(breadRack, bread);
  const partitions = partitionsVisible ? bakeryPartitions.map((spec) => makeBakeryPartition(m, spec)) : [];
  root.add(counter, basket, ...partitions.map(({ node }) => node));

  return {
    root, editors: [cold.editor, low.editor],
    fixtures: [cold.fixture, low.fixture, { ...hot, node: counter, proxy: warm.proxy },
      { ...breadRack, node: basket }, ...partitions],
    dispose() { cold.editor.dispose(); low.editor.dispose(); },
  };
}

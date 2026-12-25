import { Model } from '../../model.js';
import { loadDisplayTextures } from '../../texture.js';
import { finishDisplay } from '../champignons/surface.js';
import { wicker } from './wicker.js';
import { bagMaterials } from './materials.js';
import { bundles, packetRadius } from './packing.js';
import { addBundle } from './bundle.js';
import { filets } from './layout.js';

export function makeBagBasket(m) {
  const model = new Model();
  wicker(model, m);
  bundles.forEach(({ x, y, z, orientation }, i) => {
    addBundle(model.child([x, y, z], orientation), m, i % 3, y + packetRadius < filets.rim);
  });
  // Resolve individual fabric folds at the basket, not across the aisle.
  return finishDisplay(model, filets.id, m, false, 2.01);
}

export async function loadBagBasket(stock, renderer, signal) {
  const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
  const maps = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'filets-');
  return maps && makeBagBasket(bagMaterials(stock, maps.bandeau));
}

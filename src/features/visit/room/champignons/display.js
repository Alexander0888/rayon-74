import { loadDisplayTextures } from '../../texture.js';
import { mushroomMaterials } from './surface.js';
import { selection, mushroomCrate } from './crates.js';
import { pumpkinBaskets } from './baskets.js';
import { bagRoll } from './details.js';

const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });

export async function mushroomDisplay(stock, renderer, signal) {
  const textures = await loadDisplayTextures(
    stock,
    urls,
    renderer.capabilities.getMaxAnisotropy(),
    signal,
    'champignons-',
  );
  if (!textures) return null;
  const m = mushroomMaterials(stock, textures);
  return {
    types: selection,
    makeCrates: (materials) => selection.map((_, index) => mushroomCrate(index, m, materials)),
    dispenser: bagRoll(m),
    baskets: pumpkinBaskets(m),
  };
}

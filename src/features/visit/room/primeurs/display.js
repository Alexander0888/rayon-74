import { loadDisplayTextures } from '../../texture.js';
import { primeurStock } from './stock.js';

const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });

export async function loadPrimeurs(stock, renderer, signal) {
  const textures = await loadDisplayTextures(
    stock,
    urls,
    renderer.capabilities.getMaxAnisotropy(),
    signal,
    'primeurs-',
  );
  return textures && primeurStock(stock, textures);
}

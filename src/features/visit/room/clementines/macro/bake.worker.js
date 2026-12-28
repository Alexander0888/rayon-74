import { glands } from './glands.js';
import { skinGrid } from './surface.js';
import { bladeGrid, restingBlade } from './blade.js';

self.onmessage = ({ data: { seed, radii, width, blades } }) => {
  const atlas = glands(seed, width);
  const skin = skinGrid(radii, atlas);
  const leaves = blades.map(spec => {
    const leaf = bladeGrid(spec);
    return { ...leaf, folded: restingBlade(leaf, spec) };
  });
  const tissue = new Uint8Array(64 ** 3 * 4);
  let state = 4897;
  for (let i = 0; i < tissue.length; i++) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    tissue[i] = state >>> 24;
  }
  const meshes = [skin, ...leaves].flatMap(mesh => Object.values(mesh).map(a => a.buffer));
  self.postMessage({ atlas, skin, tissue, leaves }, [atlas.data.buffer, tissue.buffer, ...meshes]);
};

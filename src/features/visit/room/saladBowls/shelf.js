import { createBowlKit } from './packaging.js';
import { variantOf, saladRecipe, saladVariants } from './recipes.js';
import { dressings } from './labels.js';
import { filling } from './filling.js';
import { foodMaterial } from './foodMaterial.js';

export function findSalad(pieces, id) {
  const index = pieces.findIndex((p) => p.id === id);
  return index === -1 ? null : { index, piece: pieces[index], variant: variantOf(pieces[index]) };
}

// Cache only arrangements actually stocked. Both stockMeshes and finish()
// receive the very same Model. Moving a pack changes no recipe data.
export function createSaladShelf(options) {
  const kit = createBowlKit(options);
  const food = foodMaterial();
  const cache = new Map();
  const templates = {},
    sizesByType = {};
  let disposed = false;
  for (const type of Object.keys(saladVariants)) {
    sizesByType[type] = kit.size;
    templates[type] = {
      variant(piece) {
        if (disposed) throw new Error('Salad shelf already disposed');
        if (piece.type !== type) throw new TypeError('Template and salad type differ');
        const key = type + '/' + variantOf(piece);
        if (!cache.has(key)) {
          const recipe = saladRecipe(piece);
          const geometry = filling(recipe);
          const model = kit.create({ ...dressings[type], fill: (group) => group.put(geometry, food, [0, 0, 0]) });
          model.recipe = recipe;
          cache.set(key, { model, geometry });
        }
        return cache.get(key).model;
      },
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const { geometry } of cache.values()) geometry.dispose();
    cache.clear();
    food.dispose();
    kit.dispose();
  }
  return { templates, sizesByType, dispose, empty: kit.create };
}

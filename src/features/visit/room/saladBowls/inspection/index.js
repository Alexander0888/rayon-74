import * as T from 'three';
import { populateFood } from './food.js';
import { foodSurfaces } from './surfaces.js';
import { vessel } from './vessel.js';
import { variantOf } from '../recipes.js';

// Supply the actual B template. Its ink remains owned by the shelf.
// Await, then dispose this instance before releasing that shelf.
export async function createDetailedSalad(
  piece,
  template,
  { signal, quality = true, fresh = false, previousWalnuts = false, yieldTask, populate = populateFood } = {},
) {
  const variant = variantOf(piece);
  if (variant !== template.recipe?.variant || piece.type !== template.recipe.type)
    throw new Error('Recipe mismatch');
  const model = new T.Group(),
    foodRoot = new T.Group();
  model.name = piece.id;
  model.scale.set(...template.size.scale);
  model.add(foodRoot);
  const materials = foodSurfaces(fresh);
  let last = performance.now(),
    disposed = false;
  const checkpoint = async () => {
    signal?.throwIfAborted();
    if (yieldTask && performance.now() - last > 8) {
      await yieldTask();
      signal?.throwIfAborted();
      last = performance.now();
    }
  };
  function dispose() {
    if (disposed) return;
    disposed = true;
    model.removeFromParent();
    const owned = new Set();
    model.traverse((node) => {
      if (!node.isMesh) return;
      owned.add(node.geometry);
      if (
        !Object.values(materials).includes(node.material) &&
        node.material !== materials.wet.water &&
        node.material !== materials.wet.oil
      )
        owned.add(node.material);
    });
    for (const resource of owned) resource.dispose();
    materials.dispose();
    model.clear();
  }
  let walnuts;
  try {
    await checkpoint();
    if (fresh && piece.type === 'rampon' && !previousWalnuts) {
      const { startWalnuts } = await import('./fresh/noix/plate.js');
      signal?.throwIfAborted();
      walnuts = startWalnuts(template.size, signal);
    }
    const pack = vessel(template, model);
    const food = await populate(piece, foodRoot, materials, { quality, fresh, checkpoint });
    await checkpoint();
    if (walnuts) {
      await walnuts.place(food, materials, quality, checkpoint);
      await checkpoint();
    }
    function covered(visible) {
      pack.lid.visible = pack.strip.visible = visible;
      materials.cover.value = visible ? 1 : 0;
    }
    covered(true);
    return { id: piece.id, variant, size: template.size, model, pack, food, materials, covered, dispose };
  } catch (error) {
    dispose();
    throw error;
  } finally {
    walnuts?.close();
  }
}

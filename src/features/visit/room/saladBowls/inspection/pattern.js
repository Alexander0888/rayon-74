import { freshRecipe } from './fresh/recipe.js';
import { walnut as kernel } from './fresh/kernel.js';
import { lardon as rasher } from './fresh/bacon.js';
import { FoodGeometry } from '../foodGeometry.js';
import { halfEgg, cherry, mozzarella } from '../bianca.js';
import { walnut, lardon, rosette } from '../rampon.js';
import { saladBed } from '../leaves.js';
import { contactLight } from '../contact.js';
import { saladRecipe } from '../recipes.js';

const shape = { egg: halfEgg, cherry, mozzarella, walnut, lardon };

// Record patch boundaries BEFORE the normal stock packing. This takes the
// same route as filling(), including the pressure field and all contacts.
class Pattern extends FoodGeometry {
  sections = [];
  start(item) {
    super.start(item);
    this.sections.push({ item, patches: [] });
  }
  patch(cols, rows, sample, options = {}) {
    const start = this.positions.length / 3;
    super.patch(cols, rows, sample, options);
    const wrap = options.wrap !== false;
    this.sections.at(-1).patches.push({ start, cols, rows, wrap, stride: cols + (wrap ? 0 : 1) });
  }
}

// Conservative proximity mask in millimetres. Keep the original triangle
// planes around contacts while allowing the rest of the surface to curve.
function pinContacts(g, count) {
  const occupied = new Int16Array(112 * 112 * 32);
  const pins = new Uint8Array(g.positions.length / 3);
  const cells = new Uint32Array(pins.length);
  const p = g.positions;
  for (let id = 0; id < count; id++) {
    const first = g.spans[id].start,
      end = g.spans[id + 1].start;
    let low = Infinity;
    for (let i = first; i < end; i++) low = Math.min(low, p[i * 3 + 1]);
    for (let i = first; i < end; i++) {
      const key =
        56 +
        Math.floor(p[i * 3] * 0.58) +
        112 * (56 + Math.floor(p[i * 3 + 2] * 0.58) + 112 * Math.floor(p[i * 3 + 1] * 0.58));
      cells[i] = key;
      occupied[key] = occupied[key] && occupied[key] !== id + 1 ? -1 : id + 1;
      if (p[i * 3 + 1] < low + 0.85) pins[i] = 1;
    }
  }
  for (let id = 0; id < count; id++) {
    const first = g.spans[id].start,
      end = g.spans[id + 1].start;
    for (let i = first; i < end; i++) {
      for (let dy = -1; dy <= 1 && !pins[i]; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          const k = cells[i] + 112 * (dz + dy * 112);
          for (let s = k - 1; s <= k + 1; s++) if (occupied[s] && occupied[s] !== id + 1) pins[i] = 1;
        }
    }
  }
  return pins;
}

export function capturePattern(piece, fresh = false) {
  const recipe = fresh ? freshRecipe(piece) : saladRecipe(piece),
    g = new Pattern();
  for (const item of recipe.items) {
    g.start(item);
    if (fresh && item.kind === 'walnut') kernel(g, item);
    else if (fresh && item.kind === 'lardon') rasher(g, item);
    else shape[item.kind](g, item);
  }
  saladBed(g, recipe, recipe.type === 'rampon' ? rosette : undefined);
  contactLight(g);
  const pins = pinContacts(g, recipe.items.length);
  const sections = g.sections.map(({ item, patches }, i) => ({
    item,
    patches,
    index: i,
    key: piece.id + '/' + item.kind + '/' + i,
  }));
  const field = sections.splice(recipe.items.length, 1)[0];
  // Patch 0 is the shelf-only disk. Each subsequent patch is an actual
  // supporting fold beneath a specific ingredient in the original order.
  const seats = recipe.items.map((item, i) => (item.support >= 0 ? null : i)).filter((i) => i !== null);
  const supports = field.patches.slice(1).map((p, i) => ({
    index: seats[i],
    key: piece.id + '/leaf-seat/' + seats[i],
    patches: [p],
    item: { ...field.item, kind: 'fold', seed: recipe.items[seats[i]].seed },
  }));
  return { recipe, sections, supports, pins, positions: g.positions, colors: g.colors, detail: g.detail };
}

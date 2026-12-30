import { servings } from './servings.js';
import { saladRecipe } from '../recipes.js';

// Poses are in the same frame as the approved serving.
export function freshRecipe(piece) {
  const recipe = saladRecipe(piece);
  if (piece.type === 'bianca') return recipe;
  const angle = [0, -1.31, 2.18][recipe.variant];
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const items = recipe.items.slice(0, 2);
  for (const [kind, rows] of Object.entries(servings[recipe.variant])) {
    for (const [x, y, z, w, h, l, tilt, yaw, roll, seed, support] of rows) {
      items.push({
        kind,
        position: [0.001 * (c * x + s * z), 0.001 * y, 0.001 * (c * z - s * x)],
        rotation: [tilt, yaw + angle, roll],
        size: [w * 0.001, h * 0.001, l * 0.001],
        seed,
        support,
        ...(kind === 'walnut' ? { fragment: w < 17 } : {}),
      });
    }
  }
  return { ...recipe, items };
}

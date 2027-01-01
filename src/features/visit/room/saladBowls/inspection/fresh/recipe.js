import { servings } from './servings.js';
import { saladRecipe } from '../../recipes.js';
import { Surface } from '../grid.js';

// The inspection is opt-in. Retain the real egg poses and the same field
// of rosettes. The two new toppings have different shapes and need their
// own contacts. Only the recipe's existing Y rotation is applied here.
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

// Preserve the exact sampled surfaces used to fit the stack. Keep both
// cut ends and every rib on the underside, including in mobile quality.
export function dressedPiece(pattern, part) {
  const surface = new Surface();
  const { positions, colors, detail } = pattern;
  for (const patch of part.patches) {
    const { cols, rows, start, stride } = patch;
    surface.grid(
      cols,
      rows,
      true,
      (p, u, v, i, j) => {
        const t = start + j * stride + i;
        for (let k = 0; k < 3; k++) {
          p[k] = positions[3 * t + k];
          p[k + 3] = colors[3 * t + k];
        }
        for (let k = 0; k < 4; k++) p[k + 6] = detail[t * 4 + k];
        p[10] = u;
        p[11] = v;
        p[12] = 1;
        p[13] = p[4];
      },
      part.item.kind !== 'lardon',
    );
  }
  return { surface };
}

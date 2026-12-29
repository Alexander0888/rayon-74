import { FoodGeometry } from './foodGeometry.js';
import { contactLight } from './contact.js';
import { saladBed } from './leaves.js';
import { halfEgg, cherry, mozzarella } from './bianca.js';
import { rosette, walnut, lardon } from './rampon.js';

const shapes = { egg: halfEgg, cherry, mozzarella, walnut, lardon };

export function filling(recipe) {
  const g = new FoodGeometry();
  for (const item of recipe.items) {
    g.start(item);
    shapes[item.kind](g, item);
  }
  saladBed(g, recipe, recipe.type === 'rampon' ? rosette : undefined);
  contactLight(g);
  return g.finish(recipe.type + ' · ' + recipe.variant);
}

import { combiOven } from './kitchen/oven.js';
import { rotisserie } from './kitchen/rotisserie.js';
import { juicer } from './kitchen/juicer.js';
import { pressTable } from './kitchen/pressTable.js';
import { dishwasher, serviceFridge } from './kitchen/dishwasher.js';

export { canopy } from './kitchen/hood.js';

export function cooking(model, m, spec, plan) {
  switch (spec.id) {
    case 'emporter-presse-agrumes':
      return juicer(model, m.kitchen, spec);
    case 'emporter-plancha':
      return pressTable(model, m.kitchen, spec);
    case 'emporter-four':
      return combiOven(model, m.kitchen, spec);
    case 'emporter-rotissoire':
      return rotisserie(model, m.kitchen, spec);
    case 'emporter-meuble-bas':
      return serviceFridge(model, m.kitchen, spec, plan.top);
    case 'emporter-hobart':
      return dishwasher(model, m.kitchen, spec);
    default:
      throw new Error('Unknown cooking module ' + spec.id);
  }
}

import { combiOven } from './kitchen/oven.js';
import { rotisserie } from './kitchen/rotisserie.js';
import { juicer } from './kitchen/juicer.js';
import { pressTable } from './kitchen/pressTable.js';
import { cupboard } from './worktops.js';

export { canopy } from './kitchen/hood.js';

export function cooking(model,m,spec) {
  const {w,d,height}=spec;
  switch (spec.id) {
    case 'emporter-presse-agrumes': return juicer(model,m.kitchen,spec);
    case 'emporter-plancha': return pressTable(model,m.kitchen,spec);
    case 'emporter-four': return combiOven(model,m.kitchen,spec);
    case 'emporter-rotissoire': return rotisserie(model,m.kitchen,spec);
    case 'emporter-meuble-bas':
      cupboard(model, m, w, d, height, 1, 0);
      model.box(m.steel, [0,height - .023,0], [w,.046,d]);
      break;
    case 'emporter-hobart':
      cupboard(model, m, w, d, .82, 1);
      model.box(m.steel, [0,1.25,-.045], [w,.94,d - .09]);
      model.box(m.frame, [0,1.617,d / 2 - .088], [.28,.096,.02]);
      model.rod(m.satin, [-w / 2,.936,d / 2 - .02], [w / 2,.936,d / 2 - .02], .02);
      for (const side of [-1,1]) model.rod(m.steel, [side * (w / 2 - .022),.936,d / 2 - .02],
        [side * (w / 2 - .022),1.52,-.24], .018);
      break;
    default:
      throw new Error('Unknown cooking module ' + spec.id);
  }
}

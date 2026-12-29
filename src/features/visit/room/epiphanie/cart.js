import { chassis } from '../../cart.js';
import { Model } from '../../model.js';
import { deck as deckHeight, floorY } from '../exotics/layout.js';
import { finishDisplay } from '../champignons/surface.js';
import { shadeStock } from './light.js';
import { bakeryMaterials } from './materials.js';
import { breadBaskets, pineDisplay, spareCrate } from './supports.js';
import { galettes } from './galette.js';
import { bottles } from './prosecco.js';
import { fillBread } from './bread.js';

export function bakeryCart(hardware, stock, size, light) {
  const m = { ...hardware, ...bakeryMaterials(stock) };
  // Local copies only. Sharing these shaders with the exotic cart would
  // project the shadows of our bread and bottles onto its deck.
  for (const key of ['oak', 'pine']) {
    const { map, bumpMap, bumpScale, roughness } = hardware[key];
    m[key] = stock.material({ map, bumpMap, bumpScale, roughness });
  }
  for (const key of ['oak', 'pine', 'kraft', 'sack', 'crust', 'weave']) shadeStock(m[key], light);
  return assembleCart(m, size);
}

export function assembleCart(m, size) {
  const base = new Model();
  // The original cart is narrower. Undo the deck's scaling on the wheels
  // and fit their round tread to the tile just as on the exotic cart.
  const tire = (.398 - floorY) / .396;
  chassis(base.child([0, 0, 0], undefined, size), m, [tire / size[0], tire / size[1], 1 / size[2]]);
  spareCrate(base.child([0, floorY, 0]), m);
  const deck = base.child([0, deckHeight, 0]);
  pineDisplay(deck, m);
  bottles(deck, m, -.624, .213, -.246, false);
  bottles(deck, m, -.324, .406, -.254, true);
  galettes(deck, m);
  fillBread(breadBaskets(deck, m), m);
  return finishDisplay(base, 'gift-cart', m, false, { distance: 3.86 });
}

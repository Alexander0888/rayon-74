import { exitMaterials, brand } from './materials.js';
import { coffee } from './coffee.js';
import { travelators } from './ramps.js';
import { retail } from './fnac.js';
import { bakeryEnd } from './bakery.js';
import { giftCorner } from './gifts.js';
import { displayAtDistance } from './distance.js';

export function placeExit({ corner, place: register, overhead, room }, m) {
  function place(id, model, pose, w, d, h, options) {
    return register(id, displayAtDistance(model, m, id, options?.fixed), pose, w, d, h, options);
  }
  m.brand = brand(m);
  place('nespresso', coffee(m), room.exit.coffee, 1.035, .597, 2.362);
  travelators(m, place, overhead, room.exit, room.ceiling);
  retail(m, { corner, place, overhead, room });
  bakeryEnd(m, place, room.exit);
  giftCorner(m, place, overhead, room);
}

export async function buildExit(section, stock, materials, renderer, signal) {
  const m = await exitMaterials(stock, materials, renderer, signal);
  if (!m) return false;
  placeExit(section, m);
  m.finish();
  return true;
}

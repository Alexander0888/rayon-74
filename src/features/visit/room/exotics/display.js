import * as THREE from 'three';
import { Model } from '../../model.js';
import { finishDisplay } from '../champignons/surface.js';
import { atlasBatch } from '../fourM/surface.js';
import { bowls, deck } from './layout.js';
import { cartFrame, wireBaskets } from './hardware.js';
import { edgePacks } from './packaging.js';
import { fillBowls } from './fruit.js';

// December only. The November tour retains its original baskets and HUD.
// Floor baskets are independent fixtures supplied by the tropical stand.
export function exoticCart(hardware, fruit) {
  const m = { ...hardware, ...fruit };
  const print = atlasBatch();
  const goods = new Model();
  const model = goods.child([0, -deck, 0]);
  cartFrame(model, m);
  wireBaskets(model, m, print);
  edgePacks(model, m, print);
  fillBowls(goods, m, print);
  print.finish();

  const cart = new THREE.Group();
  cart.name = 'Charrette de fruits exotiques';
  const stock = finishDisplay(goods, 'Fruits de la charrette', {}, false, { distance: 2.55 });
  stock.position.y = deck;
  cart.add(stock);
  const { x, y, z } = bowls.find(({ type }) => type === 'yellow');
  cart.userData.hudTargets = [{
    id: 'yellowDragon', labelYaw: 0, top: [x, y + 0.23, z],
    hit: [x, y + 0.112, z], radii: [0.16, 0.111, 0.16],
  }];
  return cart;
}

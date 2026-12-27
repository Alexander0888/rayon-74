import { wheelShop } from './tooling.js';
import { wheelRim } from './rim.js';
import { wheelHub } from './hub.js';
import { wheelRig } from './motion.js';

export function wheelModel(source,materials,front) {
  const shop = wheelShop(source);
  const bars = wheelRim(shop,source,materials);
  wheelHub(shop,bars,materials,front);
  return wheelRig(shop.finish());
}

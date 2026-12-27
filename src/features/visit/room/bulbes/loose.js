import * as THREE from 'three';
import { babyPotato, specimen, tint } from './produce.js';
import { covered } from '../champignons/surface.js';
import { decode, looseSkins, packets } from './recipe.js';
import { isLooseOnion, onion, onionTint } from './onions.js';
import harvest from './harvest.json' with { type: 'json' };

const newPotato = new THREE.Color(0xffa528);

export function fillPile(model, m, id, random, tile = packets[id]?.[0], hidden = false) {
  const tray = id.startsWith('tray');
  const fruit = tray ? babyPotato : hidden ? covered(specimen(tile)) : specimen(tile);
  for (const pose of harvest[id]) {
    const { center, rotation, scale } = decode(pose);
    const colour = tint(tile, random);
    if (tray) colour.lerp(newPotato, 0.32);
    model.put(fruit, m.flesh, center.toArray(), scale.toArray(), rotation, colour);
  }
}

export function looseCrate(model, m, spec, random) {
  if (!isLooseOnion(spec.type)) return fillPile(model, m, spec.id, random, looseSkins[spec.type]);
  harvest[spec.id].forEach((pose, i) => {
    const { center, rotation, scale } = decode(pose);
    model.put(onion(spec.type, i), m.flesh, center.toArray(), scale.toArray(), rotation,
      onionTint(spec.type === 'oignonRouge', random));
  });
}

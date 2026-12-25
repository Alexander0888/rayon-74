import { specimen, tint } from './produce.js';
import { covered } from '../champignons/surface.js';
import { decode, looseSkins, packets } from './recipe.js';
import harvest from './harvest.json' with { type: 'json' };

export function fillPile(model, m, id, random, tile = packets[id]?.[0], hidden = false) {
  const fruit = hidden ? covered(specimen(tile)) : specimen(tile);
  for (const pose of harvest[id]) {
    const { center, rotation, scale } = decode(pose);
    model.put(fruit, m.flesh, center.toArray(), scale.toArray(), rotation, tint(tile, random));
  }
}

export function looseCrate(model, m, spec, random) {
  fillPile(model, m, spec.id, random, looseSkins[spec.type]);
}

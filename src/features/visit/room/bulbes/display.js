import { Model, randomSource } from '../../model.js';
import { createRackCrateEditor } from '../../carrot/rackCrateEditor.js';
import { finishDisplay } from '../champignons/surface.js';
import { crateSize } from '../../carrot/layout.js';
import { halfSize, positions } from './layout.js';
import { rackDistance, rackOverhangs } from '../openRack.js';
import { chassis, crate, floorDepth, railLabels } from './rack.js';
import { looseSkins } from './recipe.js';
import { looseCrate } from './loose.js';
import { fillPacks, paperTypes } from './packs.js';
import { fillNets } from './nets.js';
import { isLooseOnion } from './onions.js';

export function makeBulbCrate(spec, m) {
  if (isLooseOnion(spec.type)) m = { ...m, ...m.onions };
  const model = new Model(), random = randomSource(12407 + 897 * positions.indexOf(spec));
  const rear = crate(model, m, spec, random);
  if (spec.type in looseSkins) looseCrate(model, m, spec, random);
  else if (paperTypes.includes(spec.type)) fillPacks(model, m, spec.type, random);
  else fillNets(model, m, spec, random);
  const group = finishDisplay(model, spec.productId, m, true, { distance: 1.25, hysteresis: 0 });
  if (rear) group.userData.rearExtent = rear;
  return group;
}

export function fillBulbs(root, group, stand, proxy, bounds, m) {
  chassis(group, stand, m);
  const crates = positions.map((spec) => makeBulbCrate(spec, m));
  root.add(...crates);
  const editors = ['bulb-crate', 'bulb-half-crate', 'bulb-lower-crate'].map((kind) => {
    const half = kind === 'bulb-half-crate', foot = kind === 'bulb-lower-crate';
    const deck = foot ? stand.lowerShelf : stand;
    const slots = positions.filter((p) => p.half === half && p.foot === foot);
    const models = slots.map((p) => crates[positions.indexOf(p)]);
    // Offset along the normal of each deck to touch the 4.5 mm runners.
    const lift = 0.0045;
    return createRackCrateEditor({
      root, proxy, models, bounds, kind,
      stand: { ...stand, slope: deck.slope, y: deck.y + lift / Math.cos(deck.slope) },
      slots: slots.map((p) => ({ ...p, z: p.z + lift * Math.tan(deck.slope) })),
      dimensions: half ? halfSize : crateSize,
      floorDimensions: { width: crateSize.width, depth: floorDepth(half) },
      pickSurfaces: 'opaque', overhangDistance: rackDistance,
      onArrange: foot ? railLabels(group, stand, m, slots) : undefined,
      types: slots.map((p) => p.type), ids: slots.map((p) => p.productId),
    });
  });

  // A saved copy of the original fixture has no per-crate records. Restore
  // the initial local transforms even if the user has rearranged the source.
  const inverse = group.matrixWorld.clone().invert();
  const home = crates.map((node) => inverse.clone().multiply(node.matrixWorld));
  const labels = group.children.filter((n) => n.name.startsWith('Prix du bas •')).map((n) => [n.name, n.position.x]);
  function copyStock(copy) {
    for (const [key, x] of labels) {
      const label = copy.getObjectByName(key);
      label.visible = true;
      label.position.x = x;
    }
    crates.forEach((node, i) => {
      const clone = node.clone();
      home[i].decompose(clone.position, clone.quaternion, clone.scale);
      clone.name = copy.name + '-' + node.name;
      copy.add(clone);
    });
  }
  return { editors, copyStock, overhangs: rackOverhangs(stand, 2.4), overhangDistance: rackDistance };
}

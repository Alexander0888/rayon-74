import * as THREE from 'three';
import { createRackCrateEditor } from '../../carrot/rackCrateEditor.js';
import { bays, halves, halfSize } from './layout.js';

// Old December JSON can put a full crate in 1:1, move golden-1 onto the
// floor, or duplicate it. In that case the two BIO crates travel as one
// full footprint until reset. Never silently move an old neighbour.
export function orchardEditors(root, stand, proxy, bounds, models) {
  // Bring the feet exactly onto the two steel rails along the bed normal.
  const lift = 0.0045;
  const deck = { ...stand, y: stand.y + lift / Math.cos(stand.slope) };
  const small = new THREE.Group();
  root.add(small, ...models.slice(2));
  small.add(...models.slice(0, 2));

  function rack(parent, slots, items, half = false) {
    return createRackCrateEditor({
      root: parent, stand: deck, models: items, proxy, bounds,
      slots: slots.map((p) => ({ ...p, z: p.z + lift * Math.tan(stand.slope) })),
      kind: half ? 'pear-half-crate' : 'pear-crate',
      dimensions: half ? halfSize : undefined, pickHeight: 0.237,
      types: slots.map((p) => p.type), ids: slots.map((p) => p.productId),
    });
  }
  const split = rack(small, halves, models.slice(0, 2), true);
  const full = rack(root, bays.slice(1), models.slice(2));
  let active = full, previous, pair;

  function oldRack() {
    pair = new THREE.Group();
    pair.name = bays[0].productId;
    halves.forEach(({ z }, i) => {
      const crate = models[i].clone();
      crate.name = 'BIO ' + (i + 1);
      crate.position.set(0, 0, z - bays[0].z);
      crate.rotation.set(0, 0, 0);
      pair.add(crate);
    });
    root.add(pair);
    return rack(root, bays, [pair, ...models.slice(2)]);
  }

  const whole = {
    kind: full.kind, standId: stand.id, rackModels: full.rackModels,
    get ids() { return active.ids; },
    load(record, copies = {}) {
      const id = bays[0].productId;
      const legacy = Object.hasOwn(record, id) || Object.values(copies).includes(id) ||
        bays.some((bay) => record[bay.productId]?.slot === bays[0].id);
      if (legacy && !previous) previous = oldRack();
      const next = legacy ? previous : full;
      if (next !== active) {
        active.highlight();
        active.load({});
        active = next;
        active.setStandPose(deck);
      }
      if (pair) pair.visible = legacy;
      small.visible = !legacy;
      active.load(record, copies);
    },
    setStandPose(pose) {
      Object.assign(deck, pose);
      active.setStandPose(pose);
    },
    dispose() {
      full.dispose();
      previous?.dispose();
    },
  };
  for (const key of ['pick', 'destination', 'preview', 'highlight', 'commit', 'copyDestination',
    'itemById', 'record', 'step', 'rotate', 'floorCrates']) {
    whole[key] = (...args) => active[key](...args);
  }
  // Undo and redo restore selections by ID without picking the object again.
  const { pick, itemById } = split;
  split.pick = (...args) => small.visible ? pick(...args) : null;
  split.itemById = (id) => small.visible ? itemById(id) : null;
  return [whole, split];
}

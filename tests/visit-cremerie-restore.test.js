import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { defaultDecemberLayout } from '../src/features/visit/layoutStorage.js';
import { overlapsFootprint } from '../src/features/visit/floorGeometry.js';
import { crateSize } from '../src/features/visit/carrot/layout.js';
import { loadCrateCopies } from '../src/features/visit/carrot/arrangement.js';
import { room } from '../src/features/visit/room/plan.js';
import { dairy } from '../src/features/visit/room/cremerie/layout.js';
import { restoreDairyLayout } from '../src/features/visit/room/cremerie/restore.js';

const wine = { x: -2.497, z: 1.372, yaw: Math.PI / 2 };
const crate = { x: -4.5, z: 1.298, yaw: Math.PI };
const footprint = (id, pose) => ({ ...pose, id, w: crateSize.width, d: crateSize.depth });

function scene(layout, obstacles = []) {
  const root = new THREE.Group();
  function fixture(id, x, z, w, d, options = {}) {
    const node = new THREE.Group();
    node.position.set(x, 0, z);
    root.add(node);
    return { id, node, w, d, height: 1.6, ...options };
  }
  const specs = [
    fixture(dairy.id, dairy.x, dairy.z, dairy.width, dairy.depth, { fixed: true, height: dairy.height }),
    fixture('noel-wine', -2.546, 4.024, .732, .456),
    fixture('noel-gifts', -1.867, 7.344, .647, 1.15),
    fixture('herb-stand', 4.497, 9.165, 1.344, 1.35),
    fixture('stand', -4, 5, 1, 1, { overhangs: [{ x: 0, z: -.6, w: .18, d: .18, base: .8, height: .95 }] }),
    ...obstacles.map(({ x, z, w, d }, i) => fixture('wall-' + i, x, z, w, d, { fixed: true })),
  ];
  const editor = createFixtureEditor(root, specs, room.bounds, layout.fixtures, layout.copies);
  const restore = input => {
    editor.apply(input.fixtures, input.copies);
    const floor = Object.entries(input.crates).filter(([, pose]) => !pose.slot).map(([id, pose]) => footprint(id, pose));
    return restoreDairyLayout(input, editor, floor);
  };
  return { editor, restore };
}

test('old dairy placements move with their copies, retaining yaw, slots and the original file', () => {
  const legacy = {
    ...defaultDecemberLayout(),
    fixtures: { 'noel-wine': wine, 'copy-gifts': { x: -6, z: 1.58, yaw: 0 } },
    crates: { 'copy-carrot': crate, 'red-14': { slot: '2:12', yaw: 0 } },
    copies: { 'copy-carrot': 'carrot-loose-a', 'copy-gifts': 'noel-gifts' },
  };
  const original = structuredClone(legacy);
  const { restore } = scene(legacy);
  const fixed = restore(legacy);
  assert.deepEqual(legacy, original);
  assert.deepEqual(fixed.copies, legacy.copies);
  assert.deepEqual(fixed.crates['red-14'], legacy.crates['red-14']);
  for (const [field, id] of [['fixtures','noel-wine'], ['fixtures','copy-gifts'], ['crates','copy-carrot']]) {
    const before = legacy[field][id], after = fixed[field][id];
    assert.equal(after.x, before.x);
    assert.equal(after.yaw, before.yaw);
    assert.ok(Math.abs(after.z - before.z - .08) < 1e-8);
  }
  assert.equal(restore(fixed), fixed);
});

test('a projecting dispenser alone can collide, while a free position next to the fridge stays put', () => {
  const safe = { ...wine, z: 1.52 };
  const old = { ...defaultDecemberLayout(), fixtures: { stand: { x: -4, z: 1.7, yaw: 0 }, 'noel-wine': safe } };
  const { restore, editor } = scene(old);
  const fixed = restore(old);
  assert.equal(fixed.fixtures['noel-wine'], safe);
  assert.ok(fixed.fixtures.stand.z > old.fixtures.stand.z);
  assert.equal(restore(fixed), fixed);
  const fridge = editor.footprints().find(box => box.id === dairy.id);
  assert.ok(editor.footprints(undefined, true).filter(box => box.id === 'stand').every(box => !overlapsFootprint(box, fridge)));
});

test('a blocked shift keeps the other crate and leaves enough room to reload the copy', () => {
  const other = { ...crate, z: crate.z + .08 + crateSize.depth + .002 };
  const legacy = { ...defaultDecemberLayout(), crates: { 'carrot-loose-a': crate, 'copy-a': other },
    copies: { 'copy-a': 'carrot-loose-a' } };
  const { restore } = scene(legacy);
  const next = restore(legacy);
  assert.equal(next.crates['copy-a'], other);
  const moved = next.crates['carrot-loose-a'];
  assert.notEqual(moved.x, crate.x);
  const copies = loadCrateCopies(next.crates, [{ id: 'copy-a', index: 0 }], [], [moved], room.bounds, crateSize);
  assert.equal(copies.length, 1);
  assert.equal(restore(next), next);
});

test('a crowded dairy aisle cannot produce a partial layout', () => {
  const old = { ...defaultDecemberLayout(), fixtures: { 'noel-wine': wine }, crates: { 'carrot-loose-a': crate } };
  const original = structuredClone(old);
  const { restore } = scene(old, [{ x: -4, z: 4, w: 14, d: 6 }]);
  assert.equal(restore(old), null);
  assert.deepEqual(old, original);
});

test('a rotated stand touching the old front needs at most a rounding allowance', () => {
  const stand = { x: -3, z: 1.920567147554496, yaw: Math.PI / 6 };
  const old = { ...defaultDecemberLayout(), fixtures: { 'herb-stand': stand } };
  const { restore } = scene(old);
  const fixed = restore(old);
  const pose = fixed.fixtures['herb-stand'];
  assert.equal(pose.x, stand.x);
  assert.ok(Math.abs(pose.z - stand.z - .08) < 1e-6);
  assert.equal(pose.yaw, stand.yaw);
  assert.equal(restore(fixed), fixed);
});

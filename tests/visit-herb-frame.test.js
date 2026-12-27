import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { scaleBounds } from '../src/features/visit/equipment/balance.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { herbColumn, herbScale, herbStand, oliveStand } from '../src/features/visit/groceries/layout.js';
import { inRoom } from '../src/features/visit/room/plan.js';

const bounds = { left: -20, right: 20, back: -20, front: 20 };
const stand = { ...herbStand, height: 1.39 };

function editorFor(specs, pose) {
  const fixtures = specs.map((spec) => {
    const node = new THREE.Group();
    const { x, z, yaw = 0 } = pose(spec);
    node.position.set(x, 0, z);
    node.rotation.y = yaw;
    return { ...spec, node };
  });
  return createFixtureEditor(new THREE.Group(), fixtures, bounds, {});
}

test('the tilted herb frame and side screws cannot cross the reserve wall when moving or turning', () => {
  const wall = { id: 'reserve-end', fixed: true, x: 0, z: -3.7, w: 4, d: 0.2, height: 2.5 };
  const editor = editorFor([stand, wall], (s) => s === stand ? { x: 0, z: 0 } : s);
  const move = (z) => editor.destination(new THREE.Ray(
    new THREE.Vector3(-0.743, 3, z), new THREE.Vector3(0, -1, 0),
  ), stand.id, () => false, []);
  // At 1444 × 1000 the drop at (526, 158) clears the wood but embeds the frame by 3.64 mm.
  assert.equal(move(-2.924577), null);
  assert.ok(move(-2.919));
  for (const yaw of [-Math.PI / 2, Math.PI / 2]) {
    editor.commit(stand.id, { x: 0, z: 0, yaw });
    assert.equal(move(-3.6 + stand.w / 2 + 0.0005), null);
    assert.ok(move(-3.6 + stand.w / 2 + 0.002));
    editor.commit(stand.id, move(-2.924577));
    assert.equal(editor.rotate(stand.id, -yaw, []), null);
  }
  editor.dispose();
});

test('the herb frame clears the olives, pillar and scale in both tours', () => {
  for (const pose of [(s) => s, (s) => inRoom(s)]) {
    const editor = editorFor([stand, { ...oliveStand, height: 1.42 },
      { ...herbColumn, w: herbColumn.radius * 2, d: herbColumn.radius * 2 },
      { ...herbScale, ...scaleBounds, height: herbScale.y }], pose);
    assert.ok(editor.rotate(stand.id, 0, []));
    editor.dispose();
  }
});

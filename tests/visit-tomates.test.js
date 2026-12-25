import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { decemberVisit, departmentVisit } from '../src/content/fr.js';
import { makeRack } from '../src/features/visit/carrot/fixtures.js';
import { crateSize } from '../src/features/visit/carrot/layout.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { fillTomatoes } from '../src/features/visit/room/tomates/display.js';
import { bays, halfSize, positions } from '../src/features/visit/room/tomates/layout.js';
import { settled } from '../src/features/visit/room/tomates/loose.js';
import { tomatoMaterials } from '../src/features/visit/room/tomates/materials.js';
import { fruitShape } from '../src/features/visit/room/tomates/produce.js';

const stock = {
  textures: {},
  material: (params) => new THREE.MeshStandardMaterial(params),
  paint: (color) => new THREE.MeshStandardMaterial({ color }),
};
const m = tomatoMaterials(stock, { skins: new THREE.Texture(), print: new THREE.Texture() });
const [x, z, yaw, columns] = room.stands.vegetables;
const stand = { id: 'vegetables', x, z, yaw, columns, w: 3.7, d: 1.25, y: 0.68, slope: 0.35 };
const root = new THREE.Group();
const { group, proxy } = makeRack(stock, null, stand);
root.add(group);
const { editors, copyStock } = fillTomatoes(root, group, stand, proxy, room.bounds, m);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b);
function count(node, name) {
  let n = 0;
  node.traverseVisible((mesh) => { if (mesh.geometry?.name === name) n += mesh.count; });
  return n;
}

test('the nine bays face away from choux and the two crate sizes sit on the rails', () => {
  assert.equal(columns, 9);
  assert.equal(bays.length, columns);
  assert.equal(columns, room.stands.greens[3]);
  near(yaw - room.stands.greens[2], Math.PI);
  assert.deepEqual(editors.map((e) => e.ids.length), [12, 12]);
  assert.equal(new Set(positions.map((p) => p.productId)).size, 24);
  assert.equal(positions[0].type, 'courgette');
  assert.equal(positions.at(-1).type, 'camone');
  const bed = new THREE.Matrix4().makeRotationX(stand.slope).setPosition(0, stand.y, 0);
  const inverse = group.matrixWorld.clone().multiply(bed).invert();
  for (const p of positions) {
    const node = root.getObjectByName(p.productId);
    const point = node.position.clone().applyMatrix4(inverse);
    near(point.x, p.x);
    near(point.z, p.z);
    near(point.y, 0.0285);
    const depth = p.half ? halfSize.depth : crateSize.depth;
    assert.ok(Math.abs(p.x) + crateSize.width / 2 < 1.8);
    assert.ok(Math.abs(p.z) + depth / 2 < 0.6);
    for (const other of positions.filter((q) => q !== p && q.x === p.x)) {
      const spacing = (depth + (other.half ? halfSize.depth : crateSize.depth)) / 2;
      assert.ok(Math.abs(other.z - p.z) > spacing);
    }
    assert.ok(departmentVisit.vegetableTypes[p.type]);
    assert.deepEqual([departmentVisit.crateTypes[p.type], departmentVisit.pearTypes[p.type]], [undefined, undefined]);
  }
});

test('each loose pile fits the inner walls, is grounded and has an individual contact map', () => {
  const map = new Set(), vertex = new THREE.Vector3();
  let piles = 0;
  for (const spec of positions) {
    const node = root.getObjectByName(spec.productId);
    const cells = new Set();
    node.traverseVisible((mesh) => {
      if (mesh.material !== m.flesh) return;
      const bins = mesh.geometry.attributes.binOrigin;
      assert.equal(bins.count, mesh.count);
      cells.add(bins.getX(0) + ':' + bins.getY(0));
    });
    assert.equal(cells.size, 1);
    map.add([...cells][0]);
    let floor = Infinity, peak = 0;
    const loose = settled(spec.id, (position, scale, rotation, stem) => {
      const shape = fruitShape(spec.type.replace(/Bio$/, ''), stem);
      const { position: points } = shape.attributes;
      const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...position), rotation, new THREE.Vector3(...scale));
      for (let i = 0; i < points.count; i++) {
        vertex.fromBufferAttribute(points, i).applyMatrix4(matrix);
        floor = Math.min(floor, vertex.y);
        peak = Math.max(peak, vertex.y);
        assert.ok(Math.abs(vertex.x) < 0.179 && Math.abs(vertex.z) < (spec.half ? 0.133 : 0.277));
      }
    });
    if (loose) {
      piles++;
      assert.ok(Math.abs(floor - 0.0265) < 0.00006, spec.id);
      assert.ok(peak > 0.16 && peak < 0.271);
    }
  }
  assert.equal(piles, 14);
  assert.equal(map.size, 24);
});

test('film, trays and open Datterini baskets retain their contents at both distances', () => {
  const camera = new THREE.PerspectiveCamera();
  for (const distance of [0.41, 8]) {
    for (const p of positions) {
      const node = root.getObjectByName(p.productId);
      camera.position.copy(node.position);
      camera.position.y += distance;
      camera.updateMatrixWorld();
      node.traverse((obj) => { if (obj.isLOD) obj.update(camera); });
      if (p.type === 'courgettePack') assert.equal(count(node, 'courgette-tige'), 24);
      if (p.type === 'auberginePack') assert.equal(count(node, 'aubergine-tige'), 16);
      if (p.type === 'datterini') assert.equal(count(node, 'Anse en carton'), 2);
      if (p.type === 'padron') assert.equal(count(node, 'Écaille d’artichaut'), 38);
      if (p.type === 'trioPack') assert.equal(count(node, 'Film tendu'), 4);
    }
    assert.equal(count(root, 'Barquette kraft'), 50);
    assert.equal(count(root, 'Film tendu'), 55);
  }
});

test('both editors pick, exchange, turn, duplicate and restore only their own crate size', () => {
  for (const [i, editor] of editors.entries()) {
    const other = editors[1 - i], [a, b] = editor.ids;
    for (const id of editor.ids) {
      const node = root.getObjectByName(id);
      const origin = node.localToWorld(new THREE.Vector3(0, 1, 0));
      const direction = new THREE.Vector3(0, -1, 0).applyQuaternion(node.quaternion);
      const ray = new THREE.Ray(origin, direction);
      assert.deepEqual(editor.pick(ray)?.item, editor.itemById(id), id);
      assert.equal(other.pick(ray), null);
      if (id !== b) continue;
      const swap = editor.destination(ray, 0, () => false, []);
      assert.ok(swap.swapping);
      editor.commit(swap.locations);
      editor.commit(editor.rotate(0, 1, []));
      const record = editor.record();
      assert.equal(record[a].slot, positions.find((p) => p.productId === b).id);
      assert.equal(record[a].yaw, Math.PI);
      const saved = parseLayout(JSON.stringify({ ...defaultDecemberLayout(), crates: record }), true);
      editor.load({});
      editor.load(saved.crates);
      assert.deepEqual(editor.record(), record);
      editor.load({});
    }
    editor.load({ 'copy-test': { x: 4, z: 1, yaw: 0 } }, { 'copy-test': a });
    assert.equal(editor.floorCrates().length, 1);
    assert.equal(editor.itemById('copy-test').type, editor.itemById(a).type);
    editor.load({});
    assert.deepEqual(other.record(), {});
    assert.deepEqual(editor.record(), {});
  }
});

test('copies of the old vegetable stand still load as a full display', () => {
  const follow = (pose) => editors.forEach((e) => e.setStandPose(pose));
  const fixture = createFixtureEditor(root, [{ ...stand, node: group, proxy, copyStock, follow, height: 1.23 }], room.bounds, {});
  const copy = { x: 5, z: 4, yaw: 0.7 };
  fixture.apply({ 'copy-vegetables': copy }, { 'copy-vegetables': stand.id });
  const duplicate = fixture.entries.get('copy-vegetables').node;
  assert.equal(count(duplicate, 'Barquette kraft'), 50);
  fixture.commit(stand.id, { x: 2, z: 1, yaw: 0 });
  near(root.getObjectByName(positions[0].productId).position.x, 2 - 1.6);
  assert.deepEqual(fixture.location('copy-vegetables'), copy);
  fixture.apply({});
  fixture.dispose();
});

test('the new walk starts all stay in the aisle, including at alternative tile pitches', () => {
  for (const pitch of [0.58, 0.6, 0.624]) {
    const plan = roomPlan(pitch), views = roomViews(plan);
    const keys = Object.keys(views).filter((id) => ['vegetables', 'gift-baskets'].includes(views[id].fixture) && id !== 'veg');
    assert.equal(keys.length, 17);
    for (const id of keys) {
      assert.ok(decemberVisit.views[id]);
      assert.ok(views[id].followYaw);
      assert.ok(views[id].start.z < plan.stands.vegetables[1] - 0.92);
      assert.ok(views[id].start.z > plan.north + 1.262 + 0.2);
    }
  }
});

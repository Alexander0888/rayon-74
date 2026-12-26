import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { decemberVisit, departmentVisit } from '../src/content/fr.js';
import { makeRack } from '../src/features/visit/carrot/fixtures.js';
import { islandRolls } from '../src/features/visit/equipment/layout.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { fillOrchard } from '../src/features/visit/room/verger/display.js';
import { orchardStock } from '../src/features/visit/room/verger/materials.js';
import { bays, positions } from '../src/features/visit/room/verger/layout.js';
import { wells } from '../src/features/visit/room/verger/cradles.js';
import poses from '../src/features/visit/room/verger/assets/poses.json' with { type: 'json' };

const stock = {
  material: (options) => new THREE.MeshStandardMaterial(options),
  paint: (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }),
  textures: {},
};
const materials = orchardStock(stock, { skins: new THREE.Texture(), print: new THREE.Texture(), contact: new THREE.Texture() });
const [x, z, yaw, columns] = room.stands['pear-stand'];
const stand = { id: 'pear-stand', x, z, yaw, columns, w: 4.9, d: 1.25, y: 0.68, slope: 0.35,
  dispensers: islandRolls['pear-stand'] };
const { group, proxy, overhangs } = makeRack(stock, null, stand);
const root = new THREE.Group();
root.add(group);
const { editors, copyStock } = fillOrchard(root, group, stand, proxy, room.bounds, materials);
const [full, split] = editors;
const node = (id) => root.getObjectByName(id);
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, a + ' vs ' + b);
const camera = new THREE.PerspectiveCamera();

function count(model, prefix) {
  let total = 0;
  model.traverseVisible((mesh) => {
    if (mesh.geometry?.name.startsWith(prefix)) total += mesh.count;
  });
  return total;
}

function select(id) {
  const object = node(id);
  const origin = object.localToWorld(new THREE.Vector3(0, 0.65, 0));
  const down = new THREE.Vector3(0, -1, 0).applyQuaternion(object.quaternion);
  return new THREE.Ray(origin, down);
}

test('December orchard runs from the scale to the cart, with two independent half crates at the scale', () => {
  assert.equal(bays.length, 24);
  assert.deepEqual(positions.map((p) => p.type), [
    'pommeJauneBio', 'galaBio', 'tentation', 'granny', 'pinkLady', 'braeburn', 'jazz', 'galaLocal',
    'conference', 'poireBrune', 'decana', 'williams', 'fred',
    'galaVictor', 'galaPack', 'boskoop', 'goldenLocal', 'braeburn', 'jazz', 'nashi',
    'conference', 'louise', 'abate', 'williams', 'poiresPanier',
  ]);
  assert.equal(full.ids.length, 23);
  assert.equal(split.ids.length, 2);
  assert.equal(new Set(positions.map((p) => p.productId)).size, 25);
  assert.equal(group.children.filter((n) => n.name === 'Distributeur de sacs').length, 1);
  assert.equal(count(root, 'Prix •'), 19);
  const tiles = new Set();
  const bed = new THREE.Matrix4().makeRotationX(stand.slope).setPosition(x, stand.y, z).invert();
  for (const p of positions) {
    const model = node(p.productId);
    const origin = model.position.clone().applyMatrix4(bed);
    near(origin.x, p.x);
    near(origin.z, p.z);
    near(origin.y, 0.0045);
    assert.ok(departmentVisit.pearTypes[p.type]);
    const materialTiles = new Set();
    model.traverse((mesh) => {
      if (!materials.lit.has(mesh.material)) return;
      const attr = mesh.geometry.getAttribute('crateTile');
      assert.equal(attr.meshPerAttribute, mesh.count);
      materialTiles.add(attr.getX(0) + ':' + attr.getY(0));
    });
    assert.equal(materialTiles.size, 1);
    tiles.add([...materialTiles][0]);
  }
  assert.equal(tiles.size, 25);
});

test('the three distances preserve the fruit, paper baskets, film, price clips and Nashi sleeves', () => {
  for (const distance of [0.63, 1.45, 4.5]) {
    for (const p of positions) {
      const model = node(p.productId);
      camera.position.copy(model.position).y += distance;
      camera.updateMatrixWorld();
      model.traverse((n) => { if (n.isLOD) n.update(camera); });
      if (poses[p.id]) assert.equal(count(model, 'Fruit •'), poses[p.id].length, p.type);
    }
    assert.equal(count(root, 'Filet de protection'), poses['2:7'].length);
    assert.equal(count(root, 'Film tendu'), 5);
    assert.equal(count(root, 'Étiquette Gala'), 5);
    assert.equal(count(root, 'Fruit • galaPack'), 5 * poses.galaPack.length);
    assert.equal(count(root, 'Anse en carton'), 10);
    assert.equal(count(root, 'Prix •'), 19);
    assert.equal(count(root, 'Fruit • poireBrune'), wells(true).length);
    assert.ok(count(root, 'Fruit • boskoop') > wells(false).length);
    assert.ok(count(root, 'Cire rouge') > 0);
  }
});

test('a half or full crate can be picked, swapped, turned, copied, saved and reset independently', () => {
  for (const [index, editor] of editors.entries()) {
    for (const id of editor.ids) {
      const ray = select(id);
      assert.deepEqual(editor.pick(ray)?.item, editor.itemById(id), id);
      assert.equal(editors[1 - index].pick(ray), null);
    }
    const [a, b] = editor.ids;
    const swap = editor.destination(select(b), 0, () => false, []);
    assert.ok(swap.swapping);
    editor.commit(swap.locations);
    editor.commit(editor.rotate(0, 1, []));
    const saved = editor.record();
    assert.equal(saved[a].yaw, Math.PI);
    assert.equal(saved[a].slot, positions.find((p) => p.productId === b).id);
    const pose = { x: x + 0.5, z: z + 1.26, yaw: 0 };
    const draft = { ...defaultDecemberLayout(), crates: { ...saved, 'copy-b': pose }, copies: { 'copy-b': b } };
    const imported = parseLayout(JSON.stringify(draft), true);
    editor.load(imported.crates, imported.copies);
    assert.deepEqual(editor.record(), draft.crates);
    assert.equal(editor.floorCrates().length, 1);
    assert.equal(count(node('copy-b'), 'Fruit •'), count(node(b), 'Fruit •'));
    assert.deepEqual(editors[1 - index].record(), {});
    editor.load({});
    assert.equal(node('copy-b'), undefined);
    assert.deepEqual(editor.record(), {});
  }
});

test('pre-split December exports preserve all 24 keys, including an occupied first bay or a floor copy', () => {
  const names = [
    'golden', 'granny', 'blush', 'blush', 'red', 'blush', 'red', 'conference', 'kaiser', 'abate', 'fred', 'decana',
    'red', 'red', 'blush', 'blush', 'red', 'golden', 'red', 'conference', 'louise', 'abate', 'nashi', 'swiss',
  ];
  const ids = names.map((name, i) => name + '-' + (i + 1));
  assert.deepEqual(bays.map((p) => p.productId), ids);
  const crates = Object.fromEntries(ids.map((id, i) => [id, { slot: bays[(i + 1) % 24].id, yaw: i % 2 * Math.PI }]));
  const floor = { x, z: z + 1.33, yaw: 0 };
  const old = { ...defaultDecemberLayout(), crates: { ...crates, 'copy-1': floor }, copies: { 'copy-1': 'golden-1' } };
  const restored = parseLayout(JSON.stringify(old), true);
  for (const e of editors) e.load(restored.crates, restored.copies);
  assert.deepEqual(full.record(), old.crates);
  assert.equal(count(node('golden-1'), 'Fruit •'), poses['1:1:1'].length + poses['1:1:2'].length);
  assert.equal(count(node('copy-1'), 'Fruit •'), count(node('golden-1'), 'Fruit •'));
  assert.equal(split.pick(select('verger-galaBio')), null);
  assert.equal(full.pick(select('golden-1')).item.type, 'bioPair');
  near(node('swiss-24').position.x, x + bays[0].x);
  const moved = { 'golden-1': floor };
  full.load(moved);
  assert.deepEqual(full.record(), moved);
  assert.equal(full.floorCrates().length, 1);
  for (const e of editors) e.load({});
  assert.equal(full.ids.length, 23);
  assert.equal(node('golden-1').visible, false);
  assert.equal(node('copy-1'), undefined);
  assert.equal(split.pick(select('verger-galaBio')).item.type, 'galaBio');
  assert.equal(count(root, 'Prix •'), 19);
});

test('undoing an orchard reset cannot restore a selection on a hidden BIO half', () => {
  const legacy = { 'golden-1': { slot: '2:12', yaw: Math.PI }, 'swiss-24': { slot: '1:1', yaw: 0 } };
  const load = (crates) => editors.forEach((editor) => editor.load(crates));
  load(legacy);
  load({}); // Reset exposes both halves. History restores selection by product ID.
  const ids = ['verger-pommeJauneBio', 'verger-galaBio'];
  const selected = ids.map((id) => split.itemById(id));
  assert.deepEqual(selected.map((item) => item.type), ['pommeJauneBio', 'galaBio']);

  load(legacy); // Undo
  for (const id of ids) assert.equal(split.itemById(id), null);
  assert.equal(full.itemById('golden-1').type, 'bioPair');
  assert.deepEqual(full.record(), legacy);

  load({}); // Redo
  assert.equal(full.itemById('golden-1'), null);
  assert.deepEqual(ids.map((id) => split.itemById(id)), selected);
});

test('the cabinet carries slot stock and a fresh copy, leaving a removed crate on the tiles', () => {
  const fixtures = createFixtureEditor(root, [{ ...stand, node: group, proxy, overhangs, height: 1.23,
    follow: (p) => editors.forEach((editor) => editor.setStandPose(p)), copyStock }], room.bounds, {});
  const floor = { x: x - 1, z: z + 1.4, yaw: 0.218 };
  full.load({ 'red-14': floor });
  const rotated = { x: x - 3, z: z + 3, yaw: Math.PI / 2 };
  const copy = { x: x + 1, z: z + 6, yaw: 0.413 };
  fixtures.apply({ 'pear-stand': rotated, 'copy-rack': copy }, { 'copy-rack': 'pear-stand' });
  near(node('red-14').position.x, floor.x);
  near(node('red-14').position.z, floor.z);
  near(node('verger-galaBio').position.z, rotated.z + 2.2);
  near(node('swiss-24').position.z, rotated.z - 2.2);
  const other = node('copy-rack');
  assert.equal(count(other, 'Film tendu'), 5);
  assert.equal(count(other, 'Prix •'), 19);
  assert.equal(count(other, 'Anse en carton'), 10);
  near(node('copy-rack-red-14').position.x, -1.8);
  for (const e of editors) e.load({});
  fixtures.apply({});
  fixtures.dispose();
});

test('orchard cameras track the fixture and have a separate walking start on the clear side', () => {
  for (const tile of [0.58, 0.60, 0.624]) {
    const plan = roomPlan(tile);
    const views = roomViews(plan);
    const ids = Object.keys(views).filter((key) => views[key].fixture === 'pear-stand' &&
      key !== 'apples' && key !== 'sacsPommes');
    assert.ok(ids.includes('verger') && ids.includes('poiresNashi') && ids.includes('galaEmballees'));
    for (const id of ids) {
      assert.ok(decemberVisit.views[id]);
      assert.equal(views[id].followYaw, true);
      assert.ok(views[id].start.z > plan.appleFace + 0.38);
      assert.ok(views[id].start.z < plan.wine.z - 0.47);
    }
  }
});

test('the Gala display bridges four wrapped trays and clears their printed tickets at all distances', () => {
  const model = node('red-14');
  const matrix = new THREE.Matrix4();
  for (const distance of [0.7, 1.28, 3.7]) {
    camera.position.copy(model.position).y += distance;
    camera.updateMatrixWorld();
    model.traverse((n) => { if (n.isLOD) n.update(camera); });
    const visible = new Map();
    model.traverseVisible((mesh) => {
      if (mesh.isInstancedMesh) visible.set(mesh.geometry.name, mesh);
    });
    const trays = visible.get('Barquette de bois'), tickets = visible.get('Étiquette Gala');
    const film = visible.get('Film tendu'), fruit = visible.get('Fruit • galaPack');
    for (const part of [trays, film, tickets]) assert.equal(part.count, 5);
    assert.ok(film.material.transparent && !film.material.depthWrite);
    const base = (mesh, i) => {
      mesh.getMatrixAt(i, matrix);
      return matrix.elements[13];
    };
    const display = base(trays, 4);
    for (let i = 0; i < 4; i++) {
      const top = base(tickets, i) + tickets.geometry.attributes.position.getY(0);
      near(base(trays, i), 0.0265);
      assert.ok(display >= top && display - top < 0.0001);
    }
    const point = new THREE.Vector3();
    for (let i = 0; i < fruit.count; i++) {
      const trayY = base(trays, Math.floor(i / poses.galaPack.length));
      fruit.getMatrixAt(i, matrix);
      const a = fruit.geometry.attributes.position;
      for (let v = 0; v < a.count; v++) {
        const y = point.fromBufferAttribute(a, v).applyMatrix4(matrix).y - trayY;
        assert.ok(y >= 0.001 && y < 0.1151);
      }
    }
  }
});

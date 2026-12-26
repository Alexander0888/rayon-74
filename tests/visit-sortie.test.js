import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { containsFootprint, overlapsFootprint, worldOffset } from '../src/features/visit/floorGeometry.js';
import { breadStand } from '../src/features/visit/bakery/layout.js';
import { roomFixtures } from '../src/features/visit/room/kit.js';
import { inRoom, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { restoreCoffeeLayout } from '../src/features/visit/room/sortie/coffeeLayout.js';
import { placeExit } from '../src/features/visit/room/sortie/display.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';

// Exercise the production geometry and its editor without a DOM or a WebGL
// renderer. The full room test in Playwright also checks the assembled aisles.
function assemble(tile = .6) {
  const room = roomPlan(tile), corner = new THREE.Group(), overhead = new THREE.Group();
  const { place, fixtures } = roomFixtures(corner);
  const material = (options) => new THREE.MeshStandardMaterial(options);
  const m = Object.fromEntries(['iron', 'frame', 'tile', 'charcoal', 'plain', 'wood', 'oak', 'pack',
    'satin', 'led', 'cool', 'film', 'glass', 'light', 'brass', 'foil', 'steel', 'cream', 'dark']
    .map(key => [key, material()]));
  Object.assign(m, { print: () => material(), letters() {}, decal() {}, material,
    paint: color => material({ color }), atlas: new THREE.Texture() });
  const bread = inRoom({ ...breadStand, ...worldOffset(breadStand, room.bakeryExtension, 0) }, true, room);
  place(breadStand.id, new THREE.Group(), bread, breadStand.w, breadStand.d, breadStand.height);
  placeExit({ corner, place, overhead, room }, m);
  const editor = createFixtureEditor(corner, fixtures, room.bounds, {});
  return { room, corner, overhead, fixtures, editor };
}

test('the oak bevel, bakery return and travelator approach stay clear at each tile pitch', () => {
  for (const pitch of [.58, .6, .624]) {
    const { room, editor } = assemble(pitch);
    const { ramp, oak, rack, coffee } = room.exit;
    const all = editor.footprints(undefined, true);
    for (const [i, a] of all.entries()) {
      assert.ok(containsFootprint(room.bounds, a), pitch + ' ' + a.id);
      for (const b of all.slice(i + 1)) {
        if (a.id !== b.id) assert.ok(!overlapsFootprint(a, b), pitch + ' ' + a.id + ' / ' + b.id);
      }
    }
    const bread = editor.location('bread-stand');
    const first = worldOffset(bread, breadStand.w / 2, breadStand.d / 2);
    const next = worldOffset(rack, -.62, .368);
    assert.ok(Math.hypot(first.x - next.x, first.z - next.z) < .05);
    assert.ok(coffee.x - oak.x > .4);
    assert.ok(!editor.entries.has('coffee-tree'));
    const onOak = (x, z) => x >= oak.x && z >= oak.z - oak.bevel && x + z >= oak.x + oak.z;
    for (const p of all.filter(({ id }) => id.startsWith('fnac-') || id === 'nespresso')) {
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const { x, z } = worldOffset(p, s * p.w / 2, t * p.d / 2);
        assert.ok(onOak(x, z), p.id + ' crosses the sill');
      }
    }
    for (const s of [-1, 1]) {
      const z = ramp.z + s * ramp.halfLane;
      for (const side of [-1, 1]) assert.equal(editor.pathOpen(ramp.x - .74, z + .65 * side), false);
      for (let dx = .74; dx <= 4.32; dx += .035) {
        assert.ok(editor.pathOpen(ramp.x - dx, z), 'blocked lane ' + s);
      }
      assert.equal(editor.pathOpen(ramp.x, z), false);
    }
    for (const [name, { start, eye, fixture }] of Object.entries(roomViews(room))) {
      if (!['sortie', 'tapisRoulants', 'descente', 'librairie', 'entreeFnac', 'coteManor'].includes(name)
        && !editor.entries.has(fixture)) continue;
      assert.ok(editor.pathOpen(start.x, start.z), 'blocked walk start ' + name);
      assert.ok(editor.pathOpen(eye[0], eye[2]), 'blocked camera ' + name);
    }
    editor.dispose();
  }
});

test('fixed walls stop movement, while the six movable displays and their copies retain their stock', () => {
  const { editor, room } = assemble();
  const { ramp } = room.exit;
  const target = new THREE.Ray(new THREE.Vector3(ramp.x, 3, ramp.z), new THREE.Vector3(0, -1, 0));
  const views = Object.values(roomViews(room));
  const saved = defaultDecemberLayout();
  for (const id of ['sortie-tapis', 'sortie-portique-1', 'fnac-enseigne', 'sortie-fond']) {
    assert.equal(editor.itemById(id), null);
    assert.equal(editor.copyDestination(id, []), null);
    assert.equal(editor.rotate(id, .2, []), null);
  }
  const movable = ['nespresso', 'sortie-four', 'sortie-biscuits', 'sortie-tour', 'sortie-cadeaux', 'sortie-tonneau'];
  for (const [i, id] of movable.entries()) {
    assert.equal(editor.itemById(id).id, id);
    assert.ok(editor.rotate(id, 0, []));
    assert.equal(editor.destination(target, id, () => false, []), null);
    const copy = editor.copyDestination(id, []);
    assert.ok(copy);
    saved.fixtures['copy-' + i] = copy;
    saved.copies['copy-' + i] = id;
    assert.ok(views.some(view => view.fixture === id && view.followYaw) || id === 'sortie-tour');
  }
  const layout = parseLayout(JSON.stringify(saved), true);
  editor.apply(layout.fixtures, layout.copies);
  for (const [i, id] of movable.entries()) {
    const original = editor.entries.get(id).node, copy = editor.entries.get('copy-' + i).node;
    assert.notEqual(original, copy);
    const inventory = node => {
      const list = [];
      node.traverse(mesh => { if (mesh.isInstancedMesh) list.push([mesh.geometry.uuid, mesh.count]); });
      return list;
    };
    assert.deepEqual(inventory(copy), inventory(original));
  }
  editor.apply({}, {});
  assert.equal(editor.entries.has('copy-0'), false);
  editor.dispose();
});

test('the reduced bakery mesh keeps the same trays when viewed from across the store', () => {
  const { editor } = assemble();
  const node = editor.entries.get('sortie-four').node;
  const camera = new THREE.PerspectiveCamera();
  node.updateMatrixWorld(true);
  let vertices;
  node.traverseVisible(mesh => {
    if (mesh.geometry?.name === 'Croissant feuilleté') vertices = mesh.geometry.attributes.position;
  });
  assert.ok(vertices);
  function stats(distance) {
    camera.position.copy(node.position).add(new THREE.Vector3(0, 1, distance));
    camera.updateMatrixWorld(true);
    node.traverse(child => { if (child.isLOD) child.update(camera); });
    let count = 0, faces = 0;
    node.traverseVisible(mesh => {
      if (mesh.geometry?.attributes.position !== vertices) return;
      count += mesh.count;
      faces += mesh.count * mesh.geometry.index.count / 3;
    });
    return { count, faces };
  }
  const near = stats(1), far = stats(11);
  assert.equal(near.count, 27);
  assert.equal(far.count, near.count);
  assert.ok(far.faces < near.faces / 3);
  assert.deepEqual(stats(1), near);
  editor.dispose();
});

test('the terminal has two loaded channels and all pastry varieties sit on the sloped trays', () => {
  const { corner, fixtures, editor } = assemble();
  const instances = {};
  for (const { node } of fixtures) {
    node.traverseVisible(mesh => {
      if (!mesh.geometry) return;
      const geo = mesh.geometry;
      for (const attribute of Object.values(geo.attributes)) assert.ok(attribute.array.every(Number.isFinite));
      if (geo.name) instances[geo.name] = mesh;
    });
  }
  const capsule = instances['Capsule de café'];
  assert.equal(capsule.count, 46);
  const matrix = new THREE.Matrix4(), levels = new Map();
  for (let i = 0; i < capsule.count; i++) {
    capsule.getMatrixAt(i, matrix);
    const [x, y] = matrix.elements.slice(12, 14);
    if (!levels.has(y)) levels.set(y, []);
    levels.get(y).push(x);
  }
  assert.equal(levels.size, 2);
  for (const xs of levels.values()) {
    assert.equal(xs.length, 23);
    for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] > .0366);
  }
  for (const [kind, n, row] of [
    ['Croissant feuilleté', 27, 0], ['Escargot aux raisins', 8, 1], ['Petit pain', 30, 1], ['Boule', 50, 2],
  ]) {
    const mesh = instances[kind];
    assert.equal(mesh.count, n);
    assert.ok(corner.getObjectByName('sortie-four').getObjectById(mesh.id));
    assert.ok(Math.abs(mesh.geometry.boundingBox.min.y) < 1e-6);
    for (let i = 0; i < n; i++) {
      mesh.getMatrixAt(i, matrix);
      const [, y, z] = matrix.elements.slice(12, 15);
      const height = (y - .577 - .449 * row) * Math.cos(.105) + (z - .031) * Math.sin(.105);
      assert.ok(Math.abs(height - .008) < 1e-6, kind);
    }
  }
  editor.dispose();
});

test('older Nespresso rotations clear the new shelves without drifting on another import', () => {
  for (const tile of [.58, .60, .624]) {
    const { editor, room } = assemble(tile);
    const coffee = room.exit.coffee;
    for (let i = 0; i < 24; i++) {
      const yaw = coffee.yaw + i * Math.PI / 12;
      const old = { ...coffee, x: room.woodEdge + 1.02, yaw };
      const saved = { ...defaultDecemberLayout(), fixtures: { nespresso: old } };
      editor.apply(saved.fixtures);
      assert.equal(editor.rotate('nespresso', 0, []), null);
      const fixed = restoreCoffeeLayout(saved, editor, []);
      assert.equal(saved.fixtures.nespresso.x, room.woodEdge + 1.02);
      assert.equal(fixed.fixtures.nespresso.yaw, yaw);
      assert.equal(fixed.fixtures.nespresso.z, old.z);
      editor.apply(fixed.fixtures);
      assert.ok(editor.rotate('nespresso', 0, []));
      assert.equal(restoreCoffeeLayout(fixed, editor, []), fixed);
    }
    editor.dispose();
  }
});

test('a legacy Nespresso copy moves beside the original, keeping existing copies and other edits', () => {
  const { editor, room } = assemble();
  const { coffee } = room.exit;
  const copy = { ...coffee, x: 17.811 };
  const keep = { ...coffee, x: 6, z: 5 };
  const saved = { ...defaultDecemberLayout(), copies: { 'copy-1': 'nespresso', 'copy-2': 'nespresso' },
    fixtures: { 'copy-1': copy, 'copy-2': keep, 'gift-cart': { x: 6, z: 12, yaw: 1 } },
    crates: { 'red-14': { slot: '2:12', yaw: 0 } } };
  const snapshot = structuredClone(saved);
  editor.apply(saved.fixtures, saved.copies);
  const fixed = restoreCoffeeLayout(saved, editor, []);
  assert.deepEqual(saved, snapshot);
  assert.deepEqual(fixed.copies, saved.copies);
  assert.deepEqual(fixed.crates, saved.crates);
  assert.deepEqual(fixed.fixtures['copy-2'], keep);
  assert.deepEqual(fixed.fixtures['gift-cart'], saved.fixtures['gift-cart']);
  assert.ok(!Object.hasOwn(fixed.fixtures, 'nespresso'));
  assert.equal(fixed.fixtures['copy-1'].yaw, copy.yaw);
  assert.equal(fixed.fixtures['copy-1'].x, coffee.x);
  editor.apply(fixed.fixtures, fixed.copies);
  for (const id of ['nespresso', 'copy-1', 'copy-2']) assert.ok(editor.rotate(id, 0, []));
  for (const shot of Object.values(roomViews(room)).filter(v => v.fixture === 'nespresso')) {
    assert.ok(editor.pathOpen(shot.eye[0], shot.eye[2]));
    assert.ok(editor.pathOpen(shot.start.x, shot.start.z));
  }
  assert.equal(restoreCoffeeLayout(fixed, editor, []), fixed);
  editor.dispose();
});

test('a valid custom coffee pose stays put and a blocked import never mutates the source', () => {
  const { editor, room } = assemble();
  const saved = { ...defaultDecemberLayout(), fixtures: { nespresso: { ...room.exit.coffee, x: 17.68 } } };
  editor.apply(saved.fixtures);
  assert.equal(restoreCoffeeLayout(saved, editor, []), saved);
  const old = { ...saved, fixtures: { nespresso: { ...room.exit.coffee, x: 18.416 } } };
  editor.apply(old.fixtures);
  const crate = { ...room.exit.coffee, w: .4, d: .4 };
  const fixed = restoreCoffeeLayout(old, editor, [crate]);
  assert.ok(fixed);
  editor.apply(fixed.fixtures);
  assert.ok(editor.rotate('nespresso', 0, [crate]));
  editor.apply(old.fixtures);
  assert.equal(restoreCoffeeLayout(old, editor, [{ ...crate, w: 20, d: 20 }]), null);
  assert.equal(editor.location('nespresso').x, 18.416);
  assert.equal(old.fixtures.nespresso.x, 18.416);
  editor.dispose();
});

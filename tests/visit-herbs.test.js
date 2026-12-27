import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { herbById } from '../src/features/herbs/data/herbs.js';
import { createProductEditor } from '../src/features/visit/groceries/editor.js';
import { herbPieces, herbSlots, herbStand } from '../src/features/visit/groceries/layout.js';
import { herbSizes, makeHerbTemplates } from '../src/features/visit/groceries/herbs.js';
import { pieceTemplate } from '../src/features/visit/groceries/stockMeshes.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { noelHerbs } from '../src/features/visit/room/herbs.js';
import { inRoom, room, roomViews } from '../src/features/visit/room/plan.js';

const december = noelHerbs.map((type, slot) => ({ type, slot, layer: 0, id: 'herb-bunch-' + herbSlots[slot].id }));
const all = [...herbPieces, ...december];
const templates = makeHerbTemplates({ material: (options) => new THREE.MeshStandardMaterial(options) }, new THREE.Texture(), all);

test('Noel reads from the back to the customer, without replacing the old 23 bunches', () => {
  const codes = noelHerbs.map((type) => herbById[type].short);
  assert.equal(codes.length, 48);
  assert.deepEqual(Array.from({ length: 8 }, (_, row) => codes.slice(row * 6, row * 6 + 6).join(' ')), [
    'LAU LAU THY THY TCI BTH', 'MIX ROM EST EST SAU ORI', 'MEN MEN MEN BAS BAS BAS',
    'CIB CIB CIB CIB CIB CIB', 'ANE ANE ANE ANE ANE ANE', 'PPL PPL PPL PPL PPL PPL',
    'PFR PFR PFR PFR PFR PFR', 'COR COR COR COR COR COR',
  ]);
  assert.ok(herbSlots[0].plateZ < herbSlots.at(-1).plateZ && herbSlots[0].x < herbSlots[5].x);
  assert.equal(herbPieces.length, 23);
  assert.ok(herbPieces.some(({ type }) => type === 'cerfeuil'));
  assert.deepEqual(new Set(Object.keys(templates)), new Set(Object.keys(herbById)));
  const views = Object.values(roomViews()).filter(({ fixture }) => fixture === herbStand.id);
  assert.ok(views.length && views.every(({ followYaw, frameWidth }) => followYaw && frameWidth > 0));
});

test('stems reach the cup, foliage fits inside the film and adjacent sleeves stay separate', () => {
  const p = new THREE.Vector3();
  const pitch = herbSlots[6].plateZ - herbSlots[0].plateZ;
  for (const piece of all) {
    const { type } = piece, size = herbSizes[type];
    const parts = [...pieceTemplate(templates, piece).batches.values()];
    assert.equal(parts.length, 2);
    let inner = Infinity, outer = 0, radius = 0, bottom = Infinity, top = 0, wall = Infinity;
    for (const { geometry, entries, material } of parts) {
      const { position } = geometry.attributes;
      if (material.transparent) {
        assert.equal(material.depthWrite, false);
        assert.ok(material.forceSinglePass);
      } else {
        assert.ok(material.map && material.alphaTest > 0);
      }
      for (const [matrix] of entries) {
        for (let j = 0; j < position.count; j++) {
          p.fromBufferAttribute(position, j).applyMatrix4(matrix);
          const r = Math.hypot(p.x, p.z);
          // A common cone separates every leaf triangle from each wrap panel.
          // Allow for the chord across a sector of the 56-sided sleeve.
          if (material.transparent) inner = Math.min(inner, r * Math.cos(Math.PI / 56) - .15 * p.y);
          else {
            bottom = Math.min(bottom, p.y);
            outer = Math.max(outer, r - .15 * p.y);
          }
          if (p.y <= .004) wall = Math.min(wall, .036 + .184 * (p.y + .094) - r);
          top = Math.max(top, p.y);
          radius = Math.max(radius, r);
        }
      }
    }
    assert.ok(Math.abs(bottom + .094) < 1e-6, type);
    assert.ok(wall > 0 && inner > outer, type + ' clearances ' + [wall, inner - outer]);
    assert.ok(top <= size.height && radius * 2 < Math.min(size.depth, size.width, pitch), type);
  }
});

test('each level of detail retains valid indices and a stable variation per original slot', () => {
  for (const [type, template] of Object.entries(templates)) {
    const branches = (slot) => [...template.variant({ slot }).batches.values()].find(({ material }) => material.map);
    const { geometry, entries } = branches(2);
    assert.equal(branches(3).geometry, geometry);
    assert.notDeepEqual(branches(3).entries, entries);
    assert.deepEqual(branches(2).entries, entries);
    const { medium, distant } = geometry.userData;
    const { position, normal, uv, color } = geometry.attributes;
    assert.ok(geometry.index.count > medium.length && medium.length > distant.length, type);
    for (const indices of [geometry.index.array, medium, distant]) {
      assert.ok(indices.length % 3 === 0 && indices.every((i) => i < position.count), type);
    }
    for (const attribute of [position, normal, uv, color]) {
      assert.ok(attribute.count === position.count && attribute.array.every(Number.isFinite), type);
    }
    assert.ok(uv.array.every((n) => n >= 0 && n <= 1), type);
  }
});

function editorFor(pieces) {
  const root = new THREE.Group();
  const editor = createProductEditor({
    root, initial: { ...herbStand, ...inRoom(herbStand) }, proxy: new THREE.Group(),
    slots: herbSlots, pieces, sizesByType: herbSizes, templates, bounds: room.bounds, kind: 'herb-bunch',
  });
  return { root, editor };
}

test('rotation, preview, a swap, import and a stand turn keep the bunch on its socket axis', () => {
  const { root, editor } = editorFor(december);
  const stand = inRoom(herbStand);
  const normal = new THREE.Vector3(0, Math.cos(herbStand.slope), Math.sin(herbStand.slope));
  const axis = new THREE.Vector3(0, 1, 0);
  const first = root.children.find((node) => node.material.map);
  const transforms = new THREE.Matrix4();
  function check(slot, lift = 0) {
    first.getMatrixAt(0, transforms);
    const stem = new THREE.Vector3(0, -.094, 0).applyMatrix4(transforms);
    const cup = herbSlots[slot];
    const seat = new THREE.Vector3(cup.x, cup.y, cup.z).applyAxisAngle(axis, stand.yaw)
      .add(new THREE.Vector3(stand.x, 0, stand.z));
    const up = normal.clone().applyAxisAngle(axis, stand.yaw);
    assert.ok(stem.distanceTo(seat.addScaledVector(up, lift - .094)) < 1e-6);
    assert.ok(axis.clone().transformDirection(transforms).distanceTo(up) < 1e-6);
  }
  check(0);
  assert.equal(editor.copyDestination(0, []), null);
  for (let i = 0; i < 7; i++) {
    editor.commit(editor.rotate(0, 1));
    check(0);
  }
  const cup = herbSlots[36];
  const origin = new THREE.Vector3(stand.x + cup.x, cup.y, stand.z + cup.z).addScaledVector(normal, .4);
  const ray = new THREE.Ray(origin, normal.clone().negate());
  assert.equal(editor.pick(ray).item.type, 'persil-frise');
  const target = editor.destination(ray, 0, () => false, []);
  editor.preview(0, target);
  check(36, .046);
  editor.commit(target.locations);
  const saved = { ...defaultDecemberLayout(), crates: editor.record() };
  assert.equal(saved.crates[december[36].id].slot, '1:1');
  assert.equal(saved.crates[december[0].id].slot, '7:1');
  editor.load({});
  check(0);
  editor.load(parseLayout(JSON.stringify(saved), true).crates);
  check(36);
  Object.assign(stand, { x: 3, z: 5, yaw: .79 });
  editor.setStandPose(stand);
  check(36);
  assert.deepEqual(editor.floorCrates(), []);
  editor.dispose();
});

test('the older tour still allows a copy in a free socket, including its sleeve', () => {
  const { root, editor } = editorFor(herbPieces);
  const copy = editor.copyDestination(0, []);
  assert.ok(copy.slot);
  editor.load({ 'copy-bunch': copy }, { 'copy-bunch': herbPieces[0].id });
  assert.equal(editor.itemById('copy-bunch').type, herbPieces[0].type);
  assert.equal(root.getObjectByName('copy-bunch').children.length, 2);
  editor.load({});
  assert.equal(root.getObjectByName('copy-bunch'), undefined);
  editor.dispose();
});

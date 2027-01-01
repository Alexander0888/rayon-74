import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { decemberVisit, departmentVisit } from '../src/content/fr.js';
import { makeRack } from '../src/features/visit/carrot/fixtures.js';
import { crateSize } from '../src/features/visit/carrot/layout.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { createCollisionSpace } from '../src/features/visit/mobile/collision.js';
import { eyeHeight, walkingRadius } from '../src/features/visit/mobile/motion.js';
import { fixtureVolumes } from '../src/features/visit/mobile/obstacles.js';
import { floorBaskets } from '../src/features/visit/room/epiphanie/layout.js';
import { room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { sectionPose } from '../src/features/visit/room/takeAway/layout.js';
import { caseProfile } from '../src/features/visit/room/takeAway/shelves.js';
import { vegetableBaskets } from '../src/features/visit/room/tomates/baskets.js';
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
      if (p.type === 'auberginePack') {
        assert.equal(count(node, 'Barquette kraft'), 8);
        assert.equal(count(node, 'aubergine-tige'), 24);
      }
      if (p.type === 'datterini') assert.equal(count(node, 'Anse en carton'), 2);
      if (p.type === 'padron') {
        assert.equal(count(node, 'Écaille d’artichaut'), 38);
        assert.equal(count(node, 'Fond d’artichaut'), 2);
        assert.equal(count(node, 'padron-tige'), 23);
      }
      if (p.type === 'trioPack') assert.equal(count(node, 'Film tendu'), 4);
    }
    assert.equal(count(root, 'Barquette kraft'), 50);
    assert.equal(count(root, 'Film tendu'), 55);
  }
});

function instanceBounds(mesh, index) {
  const matrix = new THREE.Matrix4(), box = new THREE.Box3(), point = new THREE.Vector3();
  mesh.getMatrixAt(index, matrix);
  const vertices = mesh.geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    box.expandByPoint(point.fromBufferAttribute(vertices, i).applyMatrix4(matrix));
  }
  return box;
}

test('both levels of the rendered loose crop sit on the liner with no jump between crates', () => {
  let total = 0;
  for (const spec of positions) {
    let expected = 0;
    if (!settled(spec.id, () => expected++)) continue;
    const node = root.getObjectByName(spec.productId);
    const lod = node.children.find((c) => c.isLOD);
    const [high, low] = lod.levels.map(({ object }) => object.children.filter((mesh) => mesh.material === m.flesh));
    assert.equal(high.reduce((n, mesh) => n + mesh.count, 0), expected);
    assert.equal(low.length, high.length);
    if (spec.type === 'rougePoivron') assert.equal(high.length, 3);
    if (spec.type === 'camone') {
      // A change of ripeness must never substitute longer vine stems.
      assert.deepEqual(high.map((mesh) => mesh.geometry.name).sort(), ['camone', 'camone-tige']);
    }
    for (const level of [high, low]) {
      const bounds = new THREE.Box3();
      level.forEach((mesh, i) => {
        assert.equal(mesh.count, high[i].count);
        for (let j = 0; j < mesh.count; j++) {
          const a = new THREE.Matrix4(), b = new THREE.Matrix4();
          mesh.getMatrixAt(j, a);
          high[i].getMatrixAt(j, b);
          const shift = new THREE.Vector3().setFromMatrixPosition(a).sub(new THREE.Vector3().setFromMatrixPosition(b));
          assert.ok(shift.length() < 0.004, spec.id);
          bounds.union(instanceBounds(mesh, j));
        }
      });
      assert.ok(Math.abs(bounds.min.y - 0.0265) < 0.00002, spec.id);
      assert.ok(bounds.min.x > -0.179 && bounds.max.x < 0.179, spec.id);
      const limit = spec.half ? 0.133 : 0.277;
      assert.ok(bounds.min.z > -limit && bounds.max.z < limit, spec.id);
    }
    total += expected;
  }
  assert.equal(total, 675);
});

test('packed vegetables touch the right liner in each layer, including trimmed peppers', () => {
  for (const p of positions.filter((p) => p.type.endsWith('Pack') || p.type === 'poivronsBio')) {
    const node = root.getObjectByName(p.productId);
    const lod = node.children.find((c) => c.isLOD);
    for (const { object } of lod.levels) {
      const duo = p.type === 'poivronsBio';
      const liners = object.children.find((c) => c.geometry.name === (duo ? 'Film tendu' : 'Barquette kraft'));
      const bases = Array.from({ length: liners.count }, (_, i) => {
        const matrix = new THREE.Matrix4();
        liners.getMatrixAt(i, matrix);
        return new THREE.Vector3(0, duo ? 0 : 0.048, 0).applyMatrix4(matrix);
      });
      const counts = bases.map(() => 0);
      for (const mesh of object.children.filter((c) => c.geometry.name.includes('-tige'))) {
        for (let i = 0; i < mesh.count; i++) {
          const box = instanceBounds(mesh, i);
          const center = box.getCenter(new THREE.Vector3());
          const index = bases.findIndex((b) => Math.abs(b.y - box.min.y) < 1e-6 &&
            Math.abs(b.x - center.x) < 0.084 && Math.abs(b.z - center.z) < 0.131);
          assert.ok(index >= 0, p.id);
          counts[index]++;
        }
      }
      assert.ok(counts.every((n) => n === (duo ? 2 : 3)), p.id);
    }
  }
});

test('the earlier tomato-end basket model fits its original footprint', () => {
  const reed = stock.paint(0xc19d73), wicker = stock.paint(0xffeecc);
  const baskets = vegetableBaskets({ wicker, reed }, { contact() {} }, m);
  const footprints = [];
  for (const mesh of baskets.children) {
    for (let i = 0; i < mesh.count; i++) {
      const box = instanceBounds(mesh, i);
      assert.ok(box.min.x >= -0.492 && box.max.x <= 0.492);
      assert.ok(box.min.z >= -0.485 && box.max.z <= 0.485);
      assert.ok(box.min.y >= 0 && box.max.y < 0.994);
      if (mesh.material === wicker) {
        near(box.min.y, 0);
        assert.ok(!footprints.some((other) => other.intersectsBox(box)));
        footprints.push(box);
      }
    }
  }
  assert.equal(footprints.length, 4);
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
    const island = plan.takeAway;
    const aisle = createCollisionSpace(plan.bounds, plan.ceiling, [
      ...island.cases.flatMap(spec => fixtureVolumes(spec, sectionPose(island, spec))),
      ...floorBaskets.map(({ id, radius, height }) => ({ ...plan.baskets[id], radius, height })),
      ...plan.pillars.map(([, x, z, radius = plan.pillarRadius]) => ({ x, z, radius, height: plan.ceiling })),
    ]);
    const keys = Object.keys(views).filter(id => id !== 'veg' &&
      (views[id].fixture === 'vegetables' || Object.hasOwn(plan.baskets, views[id].fixture)));
    assert.equal(keys.length, 21);
    for (const id of keys) {
      assert.ok(decemberVisit.views[id]);
      assert.ok(views[id].followYaw);
      const { x, z } = views[id].start;
      if (Object.hasOwn(plan.baskets, views[id].fixture)) {
        assert.ok(x > plan.mushrooms.x + .94 && x < plan.citrus - .69);
        // The origin is on the front seam. The rail projects into the aisle.
        assert.ok(z > plan.stands.greens[1] + .45 && z + walkingRadius < island.origin.z - caseProfile.bumper);
        assert.ok(aisle.clear(new THREE.Vector3(x, eyeHeight, z), true), id + ' at pitch ' + pitch);
      } else {
        assert.ok(z < plan.stands.vegetables[1] - .92);
        assert.ok(z > plan.north + 1.262 + .2);
      }
    }
  }
});

test('portrait overviews keep all four corners of the sloping display in frame', () => {
  const views = roomViews();
  const rack = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
  const bed = new THREE.Matrix4().makeRotationX(stand.slope).setPosition(0, stand.y, 0);
  for (const id of ['depuisTomates', 'legumesDuSoleil', 'depuisCourgettes']) {
    const { eye, target, frameWidth } = views[id];
    const camera = new THREE.PerspectiveCamera();
    camera.position.fromArray(eye);
    const aim = new THREE.Vector3(...target);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    const halfWidth = frameWidth / (2 * camera.position.distanceTo(aim));
    for (const dx of [-1.794, 1.794]) for (const dz of [-0.592, 0.592]) {
      const rim = new THREE.Vector3(dx, 0.162, dz).applyMatrix4(bed).applyMatrix4(rack);
      rim.applyMatrix4(camera.matrixWorldInverse);
      assert.ok(Math.abs(rim.x) < -rim.z * halfWidth * 0.96, id);
    }
  }
});

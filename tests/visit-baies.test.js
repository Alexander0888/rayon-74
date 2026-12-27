import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { decemberVisit, departmentVisit } from '../src/content/fr.js';
import { makeRack } from '../src/features/visit/carrot/fixtures.js';
import { islandRolls } from '../src/features/visit/equipment/layout.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { randomSource } from '../src/features/visit/model.js';
import { fillBerries } from '../src/features/visit/room/baies/display.js';
import { positions } from '../src/features/visit/room/baies/layout.js';
import { berryMaterials } from '../src/features/visit/room/baies/materials.js';
import { padHeight, trayFloor, trayLayout, traySizes } from '../src/features/visit/room/baies/packing.js';
import { room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';

const stock = {
  material: (options) => new THREE.MeshStandardMaterial(options),
  paint: (color) => new THREE.MeshStandardMaterial({ color }),
  textures: {},
};
const m = berryMaterials(stock, { skins: new THREE.Texture(), print: new THREE.Texture() });
const [x, z, yaw, columns] = room.stands.berries;
const stand = { id: 'berries', x, z, yaw, columns, w: 3.7, d: 1.25, y: 0.68, slope: 0.35, dispensers: islandRolls.berries };
const root = new THREE.Group();
const { group, proxy, overhangs } = makeRack(stock, null, stand);
root.add(group);
const { editors, copyStock } = fillBerries(root, stand, proxy, room.bounds, m);
const nodes = positions.map((p) => root.getObjectByName(p.productId));

function count(node, name) {
  let number = 0;
  node.traverseVisible((n) => { if (n.geometry?.name === name) number += n.count; });
  return number;
}

function setDetail(distance) {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(x, stand.y, z + distance);
  for (const node of nodes) {
    camera.position.copy(node.position);
    camera.position.y += distance;
    camera.updateMatrixWorld();
    node.traverse((n) => { if (n.isLOD) n.update(camera); });
  }
}

test('nine berry bays run from the scale to the quinces, with two independent half crates behind the cherries', () => {
  assert.deepEqual(positions.map((p) => p.type), [
    'blueberryPremium', 'strawberry', 'blackberry', 'currant', 'aledo', 'redGrapes', 'whiteGrapes',
    'persimmon', 'kakiPack', 'kakiPack',
    'blueberry', 'raspberry', 'cherry', 'napoleon', 'duoGrapes', 'fig', 'persimmon', 'kakiPack', 'quince',
  ]);
  assert.deepEqual(editors.map((editor) => editor.ids.length), [17, 2]);
  assert.equal(new Set(positions.map((p) => p.id)).size, 19);
  assert.equal(new Set(positions.map((p) => p.productId)).size, 19);
  assert.equal(positions.filter((p) => p.sign).length, 15);
  assert.equal(group.children.filter((n) => n.name === 'Distributeur de sacs').length, 1);
  for (const [i, p] of positions.entries()) {
    assert.ok(departmentVisit.crateTypes[p.type]);
    const node = nodes[i];
    assert.ok(Math.abs(node.position.y - (stand.y + 0.0045 - Math.sin(stand.slope) * p.z)) < 1e-6);
    assert.ok(Math.abs(node.position.x - x - p.x) < 1e-6);
    const depth = p.half ? 0.3 : 0.6;
    assert.ok(Math.abs(p.z) + depth / 2 <= 0.60001);
    for (const other of positions.slice(0, i)) {
      if (p.x === other.x) assert.ok(Math.abs(p.z - other.z) >= (depth + (other.half ? 0.3 : 0.6)) / 2 - 1e-6);
    }
  }
});

test('both viewing distances retain all 116 containers, stalks, calyxes and loose fruit', () => {
  const totals = [];
  for (const d of [0, 8]) {
    setDetail(d);
    const tally = {};
    let triangles = 0;
    for (const [i, node] of nodes.entries()) {
      const { type } = positions[i];
      node.traverseVisible((mesh) => {
        if (!mesh.isInstancedMesh) return;
        const g = mesh.geometry;
        triangles += mesh.count * (g.index?.count ?? g.attributes.position.count) / 3;
        if (g.name) tally[g.name] = (tally[g.name] ?? 0) + mesh.count;
        assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
        if (mesh.material === m.flesh) assert.equal(g.attributes.binOrigin.count, mesh.count);
      });
      if (traySizes[type]) {
        const { columns, rows, cup } = traySizes[type];
        assert.equal(count(node, cup ? 'Pot en kraft' : 'Barquette transparente'), columns * rows);
      }
      if (type === 'kakiPack') {
        assert.equal(count(node, 'Kaki'), 24);
        assert.equal(count(node, 'Alvéoles pour quatre kakis'), 6);
      }
      if (['persimmon', 'kakiPack'].includes(type)) assert.equal(count(node, 'Kaki'), count(node, 'Calice du kaki'));
      if (['aledo', 'napoleon'].includes(type)) assert.ok(count(node, 'Rafle') > 50);
      if (type === 'duoGrapes') {
        assert.ok(count(node, 'Grain rouge') > 100);
        assert.ok(count(node, 'Grain blanc') > 100);
      }
    }
    assert.equal(tally['Pot en kraft'], 30);
    assert.equal(tally['Couvercle de pot'], 30);
    assert.equal(tally['Barquette transparente'], 86);
    assert.equal(tally['Fraise'], 150);
    assert.ok(tally['Cerise'] > 450 && tally['Myrtille'] > 1000);
    assert.equal(tally['Queue de figue'], tally['Figue verte'] + tally['Figue violette']);
    assert.equal(tally['Coing'], tally['Œil du coing']);
    totals.push({ triangles, tally });
  }
  assert.deepEqual(totals[1].tally, totals[0].tally);
  assert.ok(totals[1].triangles < totals[0].triangles * 0.2);
  assert.ok(stock.textures['baies-contact'].image.data.some((value) => value > 125));
  setDetail(0);
});

// Inspect vertices in the actual rotated package, including stems, crowns
// and leaves. The 0.2 mm contact tolerance is for the pre-settled trays.
test('the contents clear the rims and recessed lids and rest within their own crate', () => {
  const matrix = new THREE.Matrix4(), local = new THREE.Matrix4(), vertex = new THREE.Vector3();
  for (const d of [0, 8]) {
    setDetail(d);
    for (const [i, spec] of positions.entries()) {
      const { type } = spec;
      const size = traySizes[type];
      const trays = size && trayLayout(spec, randomSource(spec.seed));
      const floor = padHeight(type) ?? 0.0265;
      const closest = (x, z) => {
        const distance = (p) => (p.x - x) ** 2 + (p.z - z) ** 2;
        return trays.reduce((a, b) => distance(a) < distance(b) ? a : b);
      };
      let least = Infinity, wall = -Infinity, roof = -Infinity;
      nodes[i].traverseVisible((mesh) => {
        if (mesh.material !== m.flesh) return;
        const attr = mesh.geometry.attributes.position;
        for (let k = 0; k < mesh.count; k++) {
          mesh.getMatrixAt(k, matrix);
          if (size) {
            const p = closest(matrix.elements[12], matrix.elements[14]);
            local.makeRotationY(p.yaw).setPosition(p.x, p.y, p.z).invert().multiply(matrix);
          } else local.copy(matrix);
          for (let j = 0; j < attr.count; j++) {
            const v = vertex.fromBufferAttribute(attr, j).applyMatrix4(local);
            if (!size) {
              least = Math.min(least, v.y - floor);
              const rim = v.y < 0.131;
              wall = Math.max(wall, Math.abs(v.x) - (rim ? 0.18 : 0.194), Math.abs(v.z) - (rim ? 0.278 : 0.292));
              continue;
            }
            const { width, depth, height, cup } = size;
            least = Math.min(least, v.y - (cup ? height - 0.051 : trayFloor));
            if (cup) {
              const radius = Math.hypot(v.x, v.z);
              const inside = width * (0.421 + 0.04 * (v.y / height - 0.018) / 0.96);
              wall = Math.max(wall, radius - inside);
              roof = Math.max(roof, v.y - height + (radius / width > 0.312 ? 0.0028 : 0));
            } else {
              const h = (v.y - trayFloor) / (height - trayFloor);
              const u = Math.abs(v.x) / width, w = Math.abs(v.z) / depth;
              const taper = Math.min(0.939, 0.88 + h * 0.097, 1.079 - h * 0.19);
              const corner = Math.hypot(Math.max(0, u - 0.39 * taper), Math.max(0, w - 0.39 * taper));
              wall = Math.max(wall, (corner - 0.11 * taper) * Math.min(width, depth));
              roof = Math.max(roof, v.y - height + (Math.max(u, w) > 0.376 ? height * 0.029 : 0));
            }
          }
        }
      });
      assert.ok(least >= -0.0002 && least < 0.0006, type + ' floor ' + least);
      assert.ok(wall <= 0, type + ' wall ' + wall);
      assert.ok(roof < 0, type + ' lid ' + roof);
    }
  }
  setDetail(0);
});

test('full and half crates swap, rotate, reload and copy independently', () => {
  for (const [index, editor] of editors.entries()) {
    const [a, b] = editor.ids;
    const spec = positions.find((s) => s.productId === b);
    const centre = root.getObjectByName(b).localToWorld(new THREE.Vector3(0, 0.06, 0));
    const ray = new THREE.Ray(centre.add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3(0, -1, 0));
    assert.deepEqual(editor.pick(ray)?.item, editor.itemById(b));
    assert.equal(editors[1 - index].pick(ray), null);
    const swap = editor.destination(ray, 0, () => false, []);
    assert.equal(swap.swapping, true);
    editor.commit(swap.locations);
    editor.commit(editor.rotate(0, 1, []));
    const record = editor.record();
    assert.deepEqual(record[a], { slot: spec.id, yaw: Math.PI });
    assert.deepEqual(editors[1 - index].record(), {});
    const saved = parseLayout(JSON.stringify({ ...defaultDecemberLayout(), crates: record }), true);
    editor.load({});
    assert.deepEqual(editor.record(), {});
    editor.load(saved.crates);
    assert.deepEqual(editor.record(), record);
    const copy = { x: 1, z: 2, yaw: -Math.PI / 2 };
    editor.load({ 'copy-box': copy }, { 'copy-box': a });
    const node = root.getObjectByName('copy-box');
    assert.equal(count(node, index ? 'Barquette transparente' : 'Pot en kraft'), index ? 6 : 15);
    assert.equal(editor.floorCrates().length, 1);
    editor.load({});
    assert.equal(root.getObjectByName('copy-box'), undefined);
    assert.equal(editor.floorCrates().length, 0);
  }
});

test('tilted signs clear the wall on drops, turns, swaps and reloaded copies', (t) => {
  t.after(() => editors.forEach(editor => editor.load({})));
  const wall = { x: 0.5, z: -0.09, w: 1, d: 0.18 };
  const ray = (z) => new THREE.Ray(new THREE.Vector3(0.5, 2, z), new THREE.Vector3(0, -1, 0));
  for (const [editor, close, turn] of [[editors[0], 0.300, 0.337], [editors[1], 0.154, 0.195]]) {
    const id = editor.ids[0];
    const drop = (z) => editor.destination(ray(z), 0, () => false, [wall]);
    const floor = (z) => ({ x: 0.5, z, yaw: 0 });
    // A shelf-to-floor drop defaults to PI: the sign faces away from this wall.
    assert.ok(drop(close));
    editor.load({ [id]: floor(turn) });
    assert.equal(drop(close), null);
    assert.equal(editor.rotate(0, -1, [wall]), null);
    assert.deepEqual(editor.record()[id], floor(turn));
    editor.commit(drop(turn + 0.05).locations);
    assert.ok(editor.rotate(0, -1, [wall]));

    // The closest copy position fits the plastic, but not the tilted sign.
    editor.load({ [id]: floor(1.5) });
    const first = editor.copyDestination(0, []);
    const obstacle = { x: first.x, z: first.z - close - 0.01, w: 0.38, d: 0.02 };
    const copy = editor.copyDestination(0, [obstacle]);
    assert.ok(copy);
    assert.notDeepEqual(copy, first);
    editor.load({ ...editor.record(), 'copy-test': copy }, { 'copy-test': id });
    const [source, duplicate] = editor.floorCrates();
    assert.equal(duplicate.d, source.d);
    assert.ok(duplicate.z - duplicate.d / 2 < copy.z - close);
    const index = editor.ids.indexOf('copy-test');
    assert.equal(editor.destination(ray(close), index, () => false, [wall]), null);
    editor.load({});
  }
  const full = editors[0];
  const plain = 'baies-kakiPack-1:9';
  for (const z of [0.30, 0.35]) {
    full.load({ [plain]: { x: 0.5, z, yaw: 0 } });
    assert.equal(full.floorCrates()[0].d, 0.584);
    assert.equal(Boolean(full.destination(ray(z), 0, () => false, [wall])), z === 0.35);
  }
});

test('the quince clears the price clip at both levels of detail', () => {
  const node = nodes[positions.findIndex(p => p.type === 'quince')];
  const matrix = new THREE.Matrix4(), triangle = new THREE.Triangle();
  for (const distance of [0, 8]) {
    setDetail(distance);
    const clip = new THREE.Box3();
    let fruit;
    node.traverseVisible(mesh => {
      if (mesh.geometry?.name === 'Coing') fruit = mesh;
      if (mesh.material !== m.lip) return;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        if (Math.abs(matrix.elements[13] - 0.13) < 1e-6) {
          clip.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(1, 1, 1)).applyMatrix4(matrix);
        }
      }
    });
    assert.ok(!clip.isEmpty() && fruit);
    clip.expandByScalar(0.0002);
    const { index, attributes: { position } } = fruit.geometry;
    const point = (v, i) => v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
    for (let i = 0; i < fruit.count; i++) {
      fruit.getMatrixAt(i, matrix);
      for (let j = 0; j < (index?.count ?? position.count); j += 3) {
        point(triangle.a, j);
        point(triangle.b, j + 1);
        point(triangle.c, j + 2);
        assert.equal(clip.intersectsTriangle(triangle), false);
      }
    }
  }
  setDetail(0);
});

test('older copies of the entire stand stay stocked and never move the original crates', () => {
  const follow = (pose) => editors.forEach((editor) => editor.setStandPose(pose));
  const fixture = createFixtureEditor(root,
    [{ ...stand, node: group, proxy, overhangs, follow, copyStock, height: 1.23 }], room.bounds, {});
  const [full, half] = editors;
  const id = full.ids[0];
  full.load({ [id]: { x: 5, z: 1 } });
  fixture.apply({ 'copy-display': { x: 2, z: 4, yaw: 0.31 } }, { 'copy-display': 'berries' });
  const copy = fixture.entries.get('copy-display').node;
  assert.equal(count(copy, 'Pot en kraft'), 30);
  assert.equal(count(copy, 'Barquette transparente'), 86);
  assert.equal(copy.children.filter((n) => n.name === 'Distributeur de sacs').length, 1);
  fixture.commit('berries', { x: 3, z: 4, yaw: Math.PI });
  assert.equal(nodes[0].position.x, 5);
  assert.equal(nodes[0].position.z, 1);
  assert.ok(Math.abs(root.getObjectByName(half.ids[0]).position.x - 3.8) < 1e-6);
  assert.equal(copy.position.x, 2);
  full.load({});
  fixture.apply({});
  fixture.dispose();
});

test('berry views follow the counter and start a walk in the aisle at all supported floor scales', () => {
  for (const tile of [0.58, 0.6, 0.624]) {
    const plan = roomPlan(tile);
    const views = Object.entries(roomViews(plan)).filter(([, shot]) => shot.fixture === 'berries');
    assert.equal(views.length, 18);
    for (const [id, view] of views) {
      assert.ok(decemberVisit.views[id]);
      assert.ok(view.followYaw && view.frameWidth > 0);
      assert.ok(view.start.z > plan.stands.berries[1] + 0.8);
      assert.ok(view.start.z < plan.stands.tropical[1] - 0.8);
    }
  }
});

test('every small fruit has a lower contact, with no overlap of the packing spheres', () => {
  const matrix = new THREE.Matrix4(), radius = new THREE.Vector3();
  const check = new Set(['Myrtille', 'Mûre', 'Raisinet', 'Framboise', 'Grain rouge', 'Grain rosé', 'Grain blanc', 'Cerise']);
  for (const [i, { type }] of positions.entries()) {
    const tray = traySizes[type];
    const floor = tray?.cup ? tray.base + tray.height - 0.051 : padHeight(type);
    const items = [];
    nodes[i].traverseVisible((mesh) => {
      if (!check.has(mesh.geometry?.name)) return;
      for (let j = 0; j < mesh.count; j++) {
        mesh.getMatrixAt(j, matrix);
        const point = new THREE.Vector3().setFromMatrixPosition(matrix);
        point.r = radius.setFromMatrixColumn(matrix, 0).length();
        items.push(point);
      }
    });
    for (const p of items) {
      let gap = p.y - p.r - floor;
      for (const q of items) {
        if (p === q || q.y > p.y || Math.abs(p.x - q.x) > p.r + q.r || Math.abs(p.z - q.z) > p.r + q.r) continue;
        gap = Math.min(gap, p.distanceTo(q) - p.r - q.r);
      }
      assert.ok(Math.abs(gap) < 1e-6, type + ' contact ' + gap);
    }
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { containsFootprint, coversFloor, overlapsFootprint, worldOffset } from '../src/features/visit/floorGeometry.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { createProductEditor } from '../src/features/visit/groceries/editor.js';
import { oliveSizes } from '../src/features/visit/groceries/olives.js';
import { Model } from '../src/features/visit/model.js';
import { cartSize } from '../src/features/visit/room/exotics/layout.js';
import { room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { basketStack } from '../src/features/visit/room/sushizen/baskets.js';
import { coldStock, drinks } from '../src/features/visit/room/sushizen/cooler.js';
import { assembleCorner } from '../src/features/visit/room/sushizen/display.js';
import { sushiViews } from '../src/features/visit/room/sushizen/layout.js';
import { packages } from '../src/features/visit/room/sushizen/packages.js';
import { fitsSeat, giftStock, juiceStock, sizes } from '../src/features/visit/room/sushizen/stock.js';
import { pieceTemplate } from '../src/features/visit/groceries/stockMeshes.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + ' ≠ ' + b);
const alwaysClear = () => false;
const mat = new Proxy({ letters() {} }, {
  get: (map, key) => map[key] ??= new THREE.MeshStandardMaterial({ name: key, depthWrite: key !== 'contact' }),
});

function corner() {
  const part = assembleCorner(mat, room);
  const fixtures = createFixtureEditor(part.root, part.fixtures, room.bounds, {});
  part.root.updateMatrixWorld(true);
  return { ...part, manager: fixtures };
}

function merch({ slots, pieces }) {
  return pieces.map(({ id, type, slot }) => {
    const size = sizes[type];
    assert.ok(fitsSeat(slots[slot], size, 0), id);
    return { ...slots[slot], id, type, w: size.width, d: size.depth, radius: size.footprintRadius, height: size.height };
  });
}

test('corner 33: two stacks, four tables and a turned juice stand clear the kiosk, fruit, cart and walking starts', () => {
  for (const pitch of [.58, .60, .624]) {
    const p = roomPlan(pitch);
    const { cooler, baskets, fascia, partition } = p.sushiFixtures;
    const props = [p.juice, p.wine, cooler, ...baskets, fascia, partition];
    const [px, pz] = p.stands['pear-stand'];
    const others = [
      { id: 'sushizen', ...p.sushi, x: p.sushi.x + .236, w: 3.47, d: 3.848 },
      { id: 'pear-stand', x: px, z: pz, yaw: 0, w: 4.90, d: 1.25 },
      { id: 'charrette', ...p.cart, ...cartSize },
    ];
    const obstacles = [...props, ...others];
    for (const a of props) {
      assert.ok(containsFootprint(p.bounds, a));
      for (const b of obstacles) if (b !== a) assert.ok(!overlapsFootprint(a, b), a.id + ' / ' + b.id);
    }
    near(p.wine.z - p.wine.d / 2 - (pz + .625), 3.08 * pitch);
    const open = (x, z) => obstacles.every(box => !coversFloor(box, x, z, .135));
    for (let x = p.citrus - .55; x < p.fruitEnd + 1.4; x += .04) assert.ok(open(x, p.appleFace + 1.48 * pitch));
    for (let z = p.appleFace + 1.48 * pitch; z < cooler.z + 1.16; z += .04) assert.ok(open(cooler.x - 1.22, z));
    const angles = roomViews(p);
    for (const key of Object.keys(sushiViews(p, () => ({})))) {
      const { start, eye } = angles[key];
      assert.ok(open(start.x, start.z), key + ' walk');
      assert.ok(open(eye[0], eye[2]), key + ' free');
    }
  }
});

test('all stands touch the tile, including both baskets, and remain within the editor footprint', () => {
  const { fixtures } = corner();
  for (const { id, node, w, d, height } of fixtures) {
    node.position.set(0, 0, 0);
    node.rotation.set(0, 0, 0);
    const { min, max } = new THREE.Box3().setFromObject(node);
    near(min.y, -.005);
    assert.ok(max.y <= height + .00001, id);
    assert.ok(Math.max(max.x, -min.x) <= w / 2 + .00001, id);
    assert.ok(Math.max(max.z, -min.z) <= d / 2 + .00001, id);
  }
  for (const tall of [true, false]) {
    const { count, step, taper, h } = basketStack(tall);
    assert.equal(count, tall ? 9 : 12);
    assert.ok(step * taper / h > .004); // clearance of one nested body
    assert.ok(step > .032 + .007);
  }
});

// Measure the actual rendered planks and legs, including each rotated wing.
// A product's footprint must straddle the support, even over a slat gap.
function structure(node) {
  const boxes = [];
  node.position.set(0, 0, 0);
  node.rotation.set(0, 0, 0);
  node.updateMatrixWorld(true);
  node.traverse(child => {
    if (!child.isInstancedMesh || child.material === mat.contact) return;
    const g = child.geometry;
    g.computeBoundingBox();
    const size = g.boundingBox.getSize(new THREE.Vector3());
    for (let i = 0; i < child.count; i++) {
      const matrix = new THREE.Matrix4();
      child.getMatrixAt(i, matrix);
      matrix.premultiply(child.matrixWorld);
      const b = g.boundingBox.clone().applyMatrix4(matrix);
      const { x, z } = b.getCenter(new THREE.Vector3());
      const [xx, xy, xz, , , , , , zx, zy, zz] = matrix.elements;
      const shape = Math.abs(xy) + Math.abs(zy) > .00001
        ? { w: b.max.x - b.min.x, d: b.max.z - b.min.z, yaw: 0 }
        : { w: size.x * Math.hypot(xx, xz), d: size.z * Math.hypot(zx, zz), yaw: Math.atan2(-xz, xx) };
      boxes.push({ ...shape, x, z, top: b.max.y, base: b.min.y });
    }
  });
  return boxes;
}

test('155 editable units and 720 drinks have actual supports and clear neighbouring stock, rails and lights', () => {
  const { fixtures } = corner();
  const { cooler } = room.sushiFixtures;
  const items = coldStock(cooler.w).map((item, i) => ({ ...item, ...drinks[item.kind], id: 'cold-' + i }));
  const sets = [[room.juice, merch(juiceStock)], [room.wine, merch(giftStock)], [cooler, items]];
  assert.deepEqual(sets.map(([, stock]) => stock.length), [57, 98, 720]);
  for (const [stand, stock] of sets) {
    const node = fixtures.find(f => f.id === stand.id).node;
    if (stand === cooler) {
      for (const layer of [...node.children]) if (layer.isLOD || layer.name.startsWith('Boissons •')) layer.removeFromParent();
    }
    const solid = structure(node);
    const used = [];
    for (const item of stock) {
      const { id, radius, w, d, y, height } = item;
      assert.ok(y + height <= stand.height, id);
      const under = solid.filter(s => Math.abs(s.top - y) < .00001);
      const samples = radius ? Array.from({ length: 20 }, (_, i) =>
        [Math.sin(i * Math.PI / 10) * radius * .8, Math.cos(i * Math.PI / 10) * radius * .8])
        : [-.46, 0, .46].flatMap(a => [-.46, 0, .46].map(b => [w * a, d * b]));
      const supported = samples.filter(([u, v]) => {
        const pt = worldOffset(item, u, v);
        return under.some(s => coversFloor(s, pt.x, pt.z, 0));
      });
      assert.ok(supported.length >= samples.length * .8, id + ' support');
      for (const s of solid) {
        if (y < s.top - .00001 && y + height > s.base + .00001) assert.ok(!overlapsFootprint(item, s), id + ' / rack');
      }
      for (const other of used) {
        if (y < other.y + other.height && y + height > other.y) assert.ok(!overlapsFootprint(item, other), id + ' / ' + other.id);
      }
      used.push(item);
    }
  }
});

test('print, glass, closures and boxes stay within the declared stock dimensions', () => {
  // The 5 L mark is visible on the flaps. Allow 2 mm per cardboard wall.
  const box = sizes.davalBox;
  assert.ok((box.width - .004) * (box.depth - .004) * (box.height - .004) >= .005);
  const templates = packages(mat);
  for (const { pieces } of [juiceStock, giftStock]) for (const piece of pieces) {
    const item = pieceTemplate(templates, piece).finish(piece.id);
    const { width, height, depth } = sizes[piece.type];
    for (const part of item.children.filter(c => c.material === mat.contact)) part.removeFromParent();
    const { min, max } = new THREE.Box3().setFromObject(item);
    near(min.y, 0);
    assert.ok(max.y <= height + .00025, piece.id + ' top');
    // Measure the rotated bottle itself, not the corners of its axis-aligned bounds.
    for (const part of item.children) {
      const pos = part.geometry.attributes.position, p = new THREE.Vector3(), transform = new THREE.Matrix4();
      for (let i = 0; i < part.count; i++) {
        part.getMatrixAt(i, transform);
        for (let j = 0; j < pos.count; j++) {
          p.fromBufferAttribute(pos, j).applyMatrix4(transform);
          assert.ok(Math.abs(p.x) < width / 2 + .00001 && Math.abs(p.z) < depth / 2 + .00001, piece.id);
        }
      }
    }
  }
});

function rayAt(stand, point, y, distance = .62) {
  const { x, z } = worldOffset(stand, point.x, point.z);
  const from = worldOffset(stand, point.x, point.z + distance);
  const origin = new THREE.Vector3(from.x, y, from.z);
  return new THREE.Ray(origin, new THREE.Vector3(x, y, z).sub(origin).normalize());
}

function onFloor(stand, x, z) {
  const target = worldOffset(stand, x, z);
  return new THREE.Ray(new THREE.Vector3(target.x, 1.7, target.z), new THREE.Vector3(0, -1, 0));
}

test('only a round package has a circular footprint; individual olive radii do not shrink a tray', () => {
  const initial = { id: 'rack', x: 0, z: 0, yaw: 0 };
  const obstacle = { x: 1.06, z: 1, w: .02, d: .12, yaw: 0 };
  for (const [type, size, fits] of [['black', oliveSizes.black, false], ['davalPear', sizes.davalPear, true]]) {
    const editor = createProductEditor({
      initial, root: new THREE.Group(), proxy: new THREE.Group(), kind: 'product', allowFloor: true, bounds: room.bounds,
      slots: [{ id: 'seat', x: 0, y: .8, z: 0, slope: 0, halfWidth: .08, halfDepth: .08 }],
      pieces: [{ id: 'item', type, slot: 0, layer: 0 }], templates: { [type]: new Model() }, sizesByType: { [type]: size },
    });
    const ray = onFloor(initial, 1, 1);
    assert.equal(Boolean(editor.destination(ray, 0, alwaysClear, [obstacle])), fits);
    editor.commit(editor.destination(ray, 0, alwaysClear, []).locations);
    const [foot] = editor.floorCrates();
    assert.equal(foot.radius, type === 'black' ? undefined : size.width / 2);
    assert.equal(foot.w, size.width);
    editor.dispose();
  }
});

test('juice bottles exchange places across the angled wings, retain the label direction and reload from JSON', () => {
  const { manager, editors: [juice] } = corner();
  const index = name => juice.ids.indexOf(name);
  const a = index('daval-abricot-1-5'), b = index('daval-pomme-1-2');
  const [top, wing] = [a, b].map(i => juiceStock.slots[i]);
  const ray = rayAt(room.juice, wing, wing.y + .135);
  assert.equal(juice.pick(ray).item.id, b);
  const turn = juice.rotate(a, 1, []);
  assert.ok(turn);
  juice.commit(turn);
  const swap = juice.destination(ray, a, alwaysClear, manager.floorObstacles());
  assert.ok(swap);
  juice.preview(a, swap);
  juice.highlight(a, swap, true);
  juice.commit(swap.locations);
  const record = juice.record();
  assert.equal(record[juice.ids[a]].slot, wing.id);
  assert.equal(record[juice.ids[b]].slot, top.id);
  near(record[juice.ids[a]].yaw, Math.PI / 12);
  const layout = parseLayout(JSON.stringify({ ...defaultDecemberLayout(), crates: record }), true);
  assert.ok(layout);
  juice.load({});
  assert.equal(juice.pick(ray).item.id, b);
  juice.load(layout.crates);
  assert.equal(juice.pick(ray).item.id, a);
  assert.equal(juice.pick(rayAt(room.juice, top, top.y + .135)).item.id, b);
  const box = juiceStock.slots[index('daval-carton-d-1-2')];
  assert.equal(juice.destination(rayAt(room.juice, box, box.y + .13), a, alwaysClear, []), null);
});

test('bottles and chocolate boxes use the actual shapes, swap compatible formats and reject blocked targets', () => {
  const { editors: [, editor] } = corner();
  for (const [from, to, step] of [['sushi-parini-1-2', 'sushi-moscato-1-2', 15],
    ['sushi-or-1-2', 'sushi-lait-1-2', 180], ['sushi-rose-1-1', 'sushi-rose-1-2', 90]]) {
    const a = editor.ids.indexOf(from), b = editor.ids.indexOf(to);
    const seat = giftStock.slots[b];
    const ray = rayAt(room.wine, seat, seat.y + .114);
    assert.equal(editor.step(a), step);
    assert.equal(editor.pick(ray).item.id, b);
    assert.equal(editor.destination(ray, a, () => true, []), null);
    const swap = editor.destination(ray, a, alwaysClear, []);
    assert.ok(swap);
    editor.commit(swap.locations);
    editor.commit(editor.rotate(a, 1, []));
    assert.equal(editor.pick(ray).item.id, a);
    near(editor.record()[from].yaw, step * Math.PI / 180);
    assert.equal(editor.record()[to].slot, giftStock.slots[a].id);
  }
  const neck = giftStock.slots[editor.ids.indexOf('sushi-moscato-1-1')];
  const between = rayAt(room.wine, { x: neck.x + .032, z: neck.z }, neck.y + .267);
  assert.notEqual(editor.pick(between)?.item.id, editor.ids.indexOf('sushi-moscato-1-1'));
  const milk = giftStock.slots[editor.ids.indexOf('sushi-lait-1-1')];
  const invalid = editor.destination(rayAt(room.wine, milk, milk.y + .11), editor.ids.indexOf('sushi-parini-1-1'), alwaysClear, []);
  assert.equal(invalid, null);
});

test('Sushizen rejects incompatible saved seats without replacing the current display', () => {
  const { editors: [juice, gifts] } = corner();
  const moet = 'sushi-moet-reserve-1-1', leon = 'sushi-leon-reserve-0-1-1';
  const red = 'sushi-lait-1-2', gold = 'sushi-or-1-2';
  const at = (id, yaw = 0) => ({ slot: id + '-slot', yaw });
  const valid = { [red]: at(gold, Math.PI), [gold]: at(red) };
  gifts.load(valid);
  const floor = { x: room.wine.x, z: room.wine.z - 1, yaw: 0 };
  for (const [record, copies] of [
    [{ [moet]: at(leon), [leon]: at(moet) }],
    // A single claim must not silently displace the larger case into a bottle slot.
    [{ 'sushi-moscato-1-1': at(moet) }],
    [{ [red]: at(red, Math.PI / 2) }],
    [{ [leon]: floor, 'copy-case': at(leon) }, { 'copy-case': moet }],
  ]) {
    assert.equal(gifts.load(record, copies), false);
    assert.deepEqual(gifts.record(), valid);
    assert.equal(gifts.itemById('copy-case'), null);
  }
  const apple = 'daval-pomme-1-1', carton = 'daval-carton-d-1-2';
  assert.equal(juice.load({ [carton]: at(apple), [apple]: at(carton) }), false);
  assert.deepEqual(juice.record(), {});
});

test('a floor bottle stays behind when the rack turns; a duplicate can fill its vacant seat without cloning the whole stock', () => {
  const { editors: [editor], manager, root } = corner();
  const i = editor.ids.indexOf('daval-pomme-1-1'), seat = juiceStock.slots[i];
  const blocked = manager.floorObstacles();
  const move = editor.destination(onFloor(room.juice, .22, .92), i, alwaysClear, blocked);
  assert.ok(move);
  editor.commit(move.locations);
  const floor = editor.floorCrates(true);
  assert.equal(floor.length, 1);
  near(floor[0].height, sizes.davalApple.height);
  const j = editor.ids.indexOf('daval-pomme-1-2');
  const copied = editor.copyDestination(j, blocked);
  assert.equal(copied.slot, seat.id);
  const record = { ...editor.record(), 'copy-juice': copied };
  editor.load(record, { 'copy-juice': editor.ids[j] });
  const copy = editor.itemById('copy-juice');
  const next = { x: 8.01, z: 16.24, yaw: 1.87 };
  manager.preview(room.juice.id, next);
  assert.equal(editor.pick(rayAt(next, seat, seat.y + .15)).item.id, copy.id);
  assert.deepEqual(editor.floorCrates(true), floor);
  manager.commit(room.juice.id, next);
  assert.equal(editor.pick(rayAt(floor[0], { x: 0, z: 0 }, .14, .14)).item.id, i);
  const standCopy = manager.copyDestination(room.juice.id, floor);
  assert.ok(standCopy);
  manager.apply({ [room.juice.id]: next, 'copy-stand': standCopy }, { 'copy-stand': room.juice.id });
  assert.equal(manager.entries.get('copy-stand').follow, undefined);
  assert.equal(manager.entries.get('copy-stand').proxy.parent.name, 'copy-stand');
  assert.ok(root.getObjectByName('copy-juice'));
  editor.load({});
  assert.equal(root.getObjectByName('copy-juice'), undefined);
  assert.deepEqual(editor.floorCrates(), []);
  assert.deepEqual(editor.record(), {});
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { giftCart } from '../src/features/visit/room/choux/giftCart.js';
import { room, roomViews } from '../src/features/visit/room/plan.js';

const id = 'gift-cart';
const materials = (names) => Object.fromEntries(names.split(' ').map((key) => [key, new THREE.MeshStandardMaterial()]));
const m = materials('pine oak iron brass frame glass');
const goods = { ...materials('goods label brass brine lid cardon cardonPaper'), contact() {} };
const cart = giftCart(m, goods, room.gift.size).finish(id);
const mesh = (material) => cart.children.find((child) => child.material === material);
const near = (a, b) => Math.abs(a - b) < 1e-6;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function matrices(mesh) {
  return Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    return matrix;
  });
}

function vertices(mesh) {
  const attribute = mesh.geometry.attributes.position;
  return Array.from({ length: attribute.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(attribute, i));
}

test('cardoon jars fit the slatted risers and each upper foot rests on four lids', () => {
  const glass = mesh(goods.brine), lid = mesh(goods.lid), paper = mesh(goods.cardonPaper);
  const jars = matrices(glass).map((matrix) => new THREE.Vector3().setFromMatrixPosition(matrix));
  assert.equal(jars.length, 49);
  for (const part of [lid, paper]) assert.deepEqual(part.instanceMatrix.array, glass.instanceMatrix.array);

  const bottom = Math.min(...vertices(glass).map((p) => p.y));
  const top = Math.max(...vertices(lid).map((p) => p.y));
  const radius = (points) => Math.max(...points.map((p) => Math.hypot(p.x, p.z)));
  const foot = radius(vertices(glass).filter((p) => near(p.y, bottom)));
  const rim = radius(vertices(lid).filter((p) => near(p.y, top)));
  const diameter = 2 * radius([glass, lid, paper].flatMap(vertices));
  assert.ok(near(top - bottom, 0.137));
  assert.ok(diameter >= 0.10 && diameter < 0.103);

  const pine = mesh(m.pine);
  const slats = matrices(pine).map((matrix) =>
    new THREE.Box3().setFromBufferAttribute(pine.geometry.attributes.position).applyMatrix4(matrix)
  ).filter((box) => box.max.x - box.min.x > 0.3 && near(box.max.y - box.min.y, 0.012));
  assert.equal(slats.length, 18);
  const tiers = [1.111, 1.248, 1.333, 1.470];
  assert.deepEqual(tiers.map((y) => jars.filter((p) => near(p.y + bottom, y)).length), [18, 8, 15, 8]);
  for (const [i, jar] of jars.entries()) {
    const y = jar.y + bottom;
    assert.ok(jar.y + top <= 1.61);
    for (const other of jars.slice(i + 1)) {
      if (Math.abs(jar.y - other.y) < top - bottom - 1e-6) assert.ok(distance(jar, other) > diameter);
    }
    if (near(y, tiers[0]) || near(y, tiers[2])) {
      // The middle row spans a seam. Check the foot on both sides of it.
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
        const x = jar.x + dx * foot / Math.SQRT2, z = jar.z + dz * foot / Math.SQRT2;
        assert.ok(slats.some(({ min, max }) => near(max.y, y) && min.x < x && x < max.x && min.z < z && z < max.z));
      }
    } else {
      const below = jars.filter((p) => near(p.y + top, y) && distance(p, jar) < foot + rim);
      assert.equal(below.length, 4);
      assert.equal(new Set(below.map((p) => Math.sign(p.x - jar.x) + ':' + Math.sign(p.z - jar.z))).size, 4);
    }
  }
});

test('the cut stems and rear stalk stay inside the pressed glass in every jar', () => {
  const glass = mesh(goods.brine);
  const jars = matrices(glass);
  const parts = cart.children.filter((child) => child.material === goods.cardon);
  assert.equal(parts.length, 2);
  // Use the narrowest radius at each height, including the chord between
  // adjacent vertices. This bound holds for any rotation of the stems.
  const rings = new Map();
  for (const p of vertices(glass)) {
    const r = Math.hypot(p.x, p.z);
    if (r > 0.04) rings.set(p.y, Math.min(rings.get(p.y) ?? Infinity, r));
  }
  const profile = [...rings].sort(([a], [b]) => a - b);
  const chord = Math.cos(Math.PI / glass.geometry.parameters.segments);
  for (const part of parts) {
    assert.equal(part.count, jars.length);
    const points = vertices(part);
    matrices(part).forEach((matrix, i) => {
      const local = jars[i].clone().invert().multiply(matrix);
      assert.ok(new THREE.Vector3().setFromMatrixPosition(local).length() < 1e-6);
      for (const point of points) {
        const { x, y, z } = point.clone().applyMatrix4(local);
        assert.ok(y > 0.002 && y < 0.125);
        const k = profile.findIndex(([height]) => height >= y);
        const [lo, r0] = profile[k - 1], [hi, r1] = profile[k];
        const radius = r0 + (r1 - r0) * (y - lo) / (hi - lo);
        assert.ok(Math.hypot(x, z) < radius * chord);
      }
    });
  }
});

test('moving, turning, copying and resetting the gift cart keeps both jar views and stock attached', () => {
  const node = cart.clone(), initial = room.gift;
  node.position.set(initial.x, 0, initial.z);
  node.rotation.y = initial.yaw;
  const spec = { id, node, w: 2.144 * initial.size[0], d: 1.126 * initial.size[2], height: 1.61 };
  const fixtures = createFixtureEditor(new THREE.Group(), [spec], room.bounds, {});
  const camera = new THREE.PerspectiveCamera(), orbit = new OrbitControls(camera);
  const navigation = createCameraNavigation({ camera, orbit, bounds: room.bounds, fixtures,
    showDepartment: true, views: roomViews(), canWalk: fixtures.pathOpen });
  navigation.resize(390, 844);
  function closeUps() {
    return ['bocalCardons', 'dosCardons'].flatMap((name) => {
      navigation.setPose('free', name, 390);
      return [node.worldToLocal(camera.position.clone()), node.worldToLocal(orbit.target.clone())];
    });
  }
  const before = closeUps();
  const ray = new THREE.Ray(new THREE.Vector3(initial.x, 2, initial.z), new THREE.Vector3(0, -1, 0));
  assert.equal(fixtures.pick(ray).item.id, id);
  const moved = { x: 3, z: 5, yaw: initial.yaw };
  fixtures.commit(id, moved);
  const turned = fixtures.rotate(id, Math.PI / 2, []);
  assert.ok(turned);
  fixtures.commit(id, turned);
  assert.ok(fixtures.pathOpen(initial.x, initial.z));
  closeUps().forEach((point, i) => assert.ok(point.distanceTo(before[i]) < 1e-6));
  const copy = fixtures.copyDestination(id, []);
  assert.ok(copy);
  fixtures.apply({ [id]: turned, 'copy-1': copy }, { 'copy-1': id });
  for (const key of [id, 'copy-1']) {
    const { x, z, yaw } = fixtures.location(key);
    const item = fixtures.entries.get(key).node;
    assert.equal(fixtures.pathOpen(x, z), false);
    assert.ok(near(item.position.x, x) && near(item.position.z, z) && near(item.rotation.y, yaw));
    for (const material of [goods.brine, goods.lid, goods.cardonPaper]) {
      assert.equal(item.children.find((child) => child.material === material).count, 49);
    }
  }
  fixtures.apply({});
  assert.equal(fixtures.entries.size, 1);
  assert.equal(fixtures.pathOpen(initial.x, initial.z), false);
  assert.ok(fixtures.pathOpen(moved.x, moved.z));
  fixtures.dispose();
});

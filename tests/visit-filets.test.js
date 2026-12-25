import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { islandScales, scaleSize } from '../src/features/visit/equipment/layout.js';
import { localOffset, overlapsFootprint, worldOffset } from '../src/features/visit/floorGeometry.js';
import { defaultDecemberLayout, defaultVisitLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { bagMaterials } from '../src/features/visit/room/filets/materials.js';
import { basketPose, filets } from '../src/features/visit/room/filets/layout.js';
import { makeBagBasket } from '../src/features/visit/room/filets/display.js';
import { bundles, packetRadius } from '../src/features/visit/room/filets/packing.js';

const pose = { x: 4, z: 5, yaw: 0.52 };
const retired = ['local-sign', 'fruit-sign', 'tropical-sign', 'sushi-offer'];

test('only the December layout retires floor posters and their copies, preserving moved baskets and stock', () => {
  const plan = defaultDecemberLayout();
  const kept = { 'berry-basket': pose, 'copy-5': pose };
  Object.assign(plan.fixtures, kept);
  plan.copies['copy-5'] = 'berry-basket';
  plan.crates['tropical-hass-2:1:1'] = { slot: 'tropical:3:2:1', yaw: 0 };
  retired.forEach((id, i) => {
    plan.fixtures[id] = pose;
    plan.fixtures['copy-' + i] = pose;
    plan.copies['copy-' + i] = id;
  });
  const loaded = parseLayout(JSON.stringify(plan), true);
  assert.deepEqual(loaded.fixtures, kept);
  assert.deepEqual(loaded.copies, { 'copy-5': 'berry-basket' });
  assert.deepEqual(loaded.crates, plan.crates);
  assert.deepEqual(parseLayout(JSON.stringify(loaded), true), loaded);
  const old = {
    ...defaultVisitLayout(),
    fixtures: { 'local-sign': pose, 'copy-2': pose },
    copies: { 'copy-2': 'local-sign' },
  };
  const classic = parseLayout(JSON.stringify(old));
  assert.deepEqual(classic.fixtures, old.fixtures);
  assert.deepEqual(classic.copies, old.copies);
});

test('the net basket sits to the right of the blueberry scale and clears the wooden cheek', () => {
  for (const pitch of [0.58, 0.6, 0.624]) {
    const plan = roomPlan(pitch);
    const station = islandScales(plan)['berry-scale'];
    const placement = basketPose(plan);
    const box = { ...placement, radius: filets.radius };
    const local = localOffset(station, placement.x, placement.z);
    assert.ok(local.x > 0.39 && local.x < 0.47);
    assert.ok(local.z > 0 && local.z < 0.15);
    assert.ok(!overlapsFootprint(box, { ...station, ...scaleSize }));
    const [x, z, yaw, count] = plan.stands.berries;
    assert.ok(!overlapsFootprint(box, { x, z, yaw, w: count * 0.4 + 0.1, d: 1.25 }));
    const shots = Object.values(roomViews(plan)).filter((v) => v.fixture === filets.id);
    assert.equal(shots.length, 5);
    for (const shot of shots) {
      assert.ok(shot.followYaw);
      assert.ok(Math.hypot(shot.start.x - placement.x, shot.start.z - placement.z) > 0.55);
      assert.ok(shot.frameWidth > 0);
    }
  }
});

const stock = {
  material: (opts) => new THREE.MeshStandardMaterial(opts),
  paint: (color) => new THREE.MeshStandardMaterial({ color }),
};
const m = bagMaterials(stock, new THREE.Texture());
const build = () => makeBagBasket(m);
test('rolled nets, sleeves, cords and toggles stay together at both viewing distances', () => {
  const node = build(),
    camera = new THREE.PerspectiveCamera();
  node.updateMatrixWorld(true);
  const level = node.children.find((n) => n.isLOD);
  assert.equal(bundles.length, 16);
  const instances = [m.net, m.sleeve, m.cord, m.lock];
  const point = new THREE.Vector3(),
    transform = new THREE.Matrix4();
  const costs = [];
  for (const distance of [1, 9]) {
    camera.position.set(0, 1, distance);
    camera.updateMatrixWorld();
    level.update(camera);
    const counts = instances.map(() => new Set());
    let braid = 0,
      foot = 1,
      top = 0,
      triangles = 0;
    node.traverseVisible((mesh) => {
      if (!mesh.isInstancedMesh) return;
      const geometry = mesh.geometry,
        position = geometry.attributes.position;
      if (mesh.material.vertexColors) assert.equal(geometry.attributes.color.count, position.count);
      for (const a of Object.values(geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
      triangles += ((geometry.index?.count ?? position.count) / 3) * mesh.count;
      if (geometry.name === 'Rebord croisé') braid += mesh.count;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, transform);
        const kind = instances.indexOf(mesh.material);
        if (kind >= 0) {
          const index = bundles.findIndex(
            (b) =>
              Math.abs(b.x - transform.elements[12]) +
                Math.abs(b.y - transform.elements[13]) +
                Math.abs(b.z - transform.elements[14]) <
              1e-6,
          );
          assert.ok(index >= 0 && !counts[kind].has(index));
          counts[kind].add(index);
        }
        for (let j = 0; j < position.count; j++) {
          point.fromBufferAttribute(position, j).applyMatrix4(transform);
          foot = Math.min(foot, point.y);
          top = Math.max(top, point.y);
          if (mesh.material !== m.footprint) assert.ok(Math.hypot(point.x, point.z) < filets.radius + 0.002);
          if (kind >= 0 && point.y < filets.rim) assert.ok(Math.hypot(point.x, point.z) < 0.17);
        }
      }
    });
    assert.ok(Math.abs(foot) < 1e-6);
    assert.ok(top < filets.height && top > filets.rim + 0.065);
    assert.equal(braid, 4);
    assert.deepEqual(
      counts.map((set) => set.size),
      [16, 16, 16, 16],
    );
    costs.push(triangles);
  }
  assert.ok(costs[1] < costs[0] * 0.3);
});

test('every packet has support under its length, with no crossing of the roll axes', () => {
  const samples = bundles.map((b) =>
    Array.from({ length: 41 }, (_, i) => {
      const d = 0.058 * (i / 20 - 1);
      return new THREE.Vector3(b.x + b.dx * d, b.y + b.dy * d, b.z + b.dz * d);
    }),
  );
  for (const [i, sample] of samples.entries()) {
    const bottom = Math.min(...sample.map((p) => p.y)) - packetRadius;
    let gap = bottom - filets.straw;
    for (const other of samples.slice(0, i))
      for (const a of sample) for (const b of other) gap = Math.min(gap, a.distanceTo(b) - 2 * packetRadius);
    assert.ok(gap > -0.001 && gap < 0.001, 'packet ' + i + ' gap ' + gap);
  }
});

test('moving or duplicating the basket carries the contents and releases its original floor space', () => {
  const node = build(),
    p = basketPose(room);
  node.position.set(p.x, 0, p.z);
  node.rotation.y = p.yaw;
  const editor = createFixtureEditor(
    new THREE.Group(),
    [{ node, ...filets, w: 2 * filets.radius, d: 2 * filets.radius }],
    room.bounds,
    {},
  );
  const centre = worldOffset(p, 0, 0);
  assert.equal(editor.pathOpen(centre.x, centre.z), false);
  const plain = editor.itemById(filets.id);
  const down = new THREE.Ray(new THREE.Vector3(p.x, 1, p.z), new THREE.Vector3(0, -1, 0));
  assert.deepEqual(editor.pick(down).item, plain);
  const moved = { x: 7, z: 9, yaw: Math.PI / 4 };
  editor.commit(filets.id, moved);
  assert.equal(editor.pathOpen(centre.x, centre.z), true);
  const duplicate = editor.copyDestination(filets.id, []);
  assert.ok(duplicate);
  editor.apply({ [filets.id]: moved, 'copy-p': duplicate }, { 'copy-p': filets.id });
  for (const [id, pose] of [
    [filets.id, moved],
    ['copy-p', duplicate],
  ]) {
    const obj = editor.entries.get(id).node;
    assert.equal(editor.pathOpen(pose.x, pose.z), false);
    let count = 0;
    obj.traverseVisible((child) => {
      if (child.material === m.sleeve) count += child.count;
    });
    assert.equal(count, 16);
    assert.ok(obj.position.distanceTo(new THREE.Vector3(pose.x, 0, pose.z)) < 1e-6);
  }
  editor.apply({});
  assert.equal(editor.entries.size, 1);
  assert.equal(editor.pathOpen(centre.x, centre.z), false);
  editor.dispose();
});

test('a named view shows the same net detail after approaching or backing away', () => {
  const basket = build();
  const camera = new THREE.PerspectiveCamera();
  const lod = basket.children.find((o) => o.isLOD);
  const detailAt = (xyz) => {
    camera.position.fromArray(xyz);
    camera.updateMatrixWorld();
    lod.update(camera);
    return lod.getCurrentLevel();
  };
  for (const pitch of [0.58, 0.6, 0.624]) {
    const plan = roomPlan(pitch);
    const { x, z } = basketPose(plan);
    basket.position.set(x, 0, z);
    basket.updateMatrixWorld(true);
    for (const [name, view] of Object.entries(roomViews(plan))) {
      detailAt([x, 0.7, z]);
      const approach = detailAt(view.eye);
      detailAt([x, 6, z]);
      assert.equal(detailAt(view.eye), approach, name);
      if (view.fixture === filets.id) assert.equal(approach, 0, name);
      if (name === 'balanceBaies') assert.equal(approach, 1);
    }
  }
});

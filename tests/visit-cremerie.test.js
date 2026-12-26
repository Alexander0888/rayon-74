import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { containsFootprint, overlapsFootprint } from '../src/features/visit/floorGeometry.js';
import { roomFixtures } from '../src/features/visit/room/kit.js';
import { room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { placeDairy } from '../src/features/visit/room/cremerie/cabinet.js';
import { back, bayWidth, bayX, dairy, levels, run } from '../src/features/visit/room/cremerie/layout.js';
import { dairyLanes } from '../src/features/visit/room/cremerie/stock.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.000001, a + ' ≠ ' + b);
const lanes = dairyLanes();

function build() {
  const root = new THREE.Group(), overhead = new THREE.Group();
  const { fixtures, place } = roomFixtures(root);
  const paint = () => new THREE.MeshStandardMaterial();
  const names = 'black anodized frame guard aluminium cool vents display pane satin steel chrome handle ticket pack back clear shelfMetal printDairy sign';
  const materials = Object.fromEntries(names.split(' ').map((key) => [key, paint()]));
  placeDairy({ ...materials, tags: [paint(), paint(), paint()], contact() {} }, place, overhead, room.ceiling);
  root.updateMatrixWorld(true);
  return { root, overhead, fixtures, materials };
}

test('the 18 doors stay left of the stockroom without moving the fish counter or blocking the aisle', () => {
  const { root, overhead, fixtures, materials } = build();
  const [unit] = fixtures;
  assert.deepEqual(fixtures.map((f) => f.id), ['cremerie']);
  assert.equal(unit.fixed, true);
  assert.equal(overhead.children.length, 1);
  near(run, 6.25 * room.tile);
  near(unit.node.position.x + unit.w / 2, -2.22);
  near(-room.doorway - (unit.node.position.x + unit.w / 2), 0.72);
  const panes = unit.node.children.find((mesh) => mesh.material === materials.pane);
  assert.equal(panes.count, 18 + 2); // door leaves and two transparent ends
  const bounds = new THREE.Box3().setFromObject(root);
  near(bounds.min.y, -0.005);
  near(bounds.max.y, unit.height);
  for (const axis of ['x', 'z']) {
    const radius = (axis === 'x' ? unit.w : unit.d) / 2;
    assert.ok(bounds.min[axis] >= dairy[axis] - radius);
    assert.ok(bounds.max[axis] <= dairy[axis] + radius);
  }
  for (const tile of [0.58, 0.60, 0.624]) {
    const plan = roomPlan(tile);
    near(plan.fishWall, -14 * tile);
    const footprint = { ...dairy, w: unit.w, d: unit.d };
    assert.ok(containsFootprint(plan.bounds, footprint));
    assert.ok(!overlapsFootprint(footprint, { x: plan.fishWall + 0.74, z: plan.north + 0.22, w: 1.27, d: 8.5 }));
    assert.ok(dairy.x - unit.w / 2 - plan.bounds.left > 1);
  }
  const move = { x: 3, z: 4, yaw: 1 };
  const editor = createFixtureEditor(root, fixtures, room.bounds, { cremerie: move, 'copy-1': move }, { 'copy-1': 'cremerie' });
  assert.equal(editor.entries.size, 1);
  assert.equal(editor.itemById(unit.id), null);
  assert.equal(editor.rotate(unit.id, 1, []), null);
  assert.equal(editor.copyDestination(unit.id, []), null);
  assert.deepEqual(editor.location(unit.id), { x: dairy.x, z: dairy.z, yaw: 0 });
  for (let x = dairy.x - unit.w / 2 + 0.01; x < -2.22; x += 0.05) {
    assert.equal(editor.pathOpen(x, 1.08), false);
    assert.equal(editor.pathOpen(x, 1.29), true);
  }
  for (const spot of Object.values(roomViews()).filter((v) => v.fixture === unit.id)) {
    assert.ok(editor.pathOpen(spot.start.x, spot.start.z));
    assert.ok(spot.frameWidth > 0);
  }
  editor.dispose();
});

test('all 63 shelves are faced to the lip, with clearance below the next shelf and between lanes', () => {
  assert.equal(lanes.length, 841);
  assert.equal(lanes.reduce((count, l) => count + l.layers, 0), 1516);
  assert.equal(new Set(lanes.map((l) => l.cell)).size, 309);
  for (let bay = 0; bay < 9; bay++) {
    for (const [tier, { y, front }] of levels.entries()) {
      const row = lanes.filter((lane) => lane.bay === bay && lane.tier === tier);
      assert.ok(row.length >= 6);
      let edge = bayX(bay) - bayWidth / 2 + 0.028;
      for (const l of row) {
        assert.ok(l.cell >= 0 && l.cell < 312 && l.length >= 3);
        near(l.x - l.w / 2 - edge, 0.004);
        near(l.y, y + (l.tray == null ? 0 : 0.002));
        near(l.z + l.d / 2, front - 0.016);
        assert.ok(l.y + l.layers * l.h <= (levels[tier - 1]?.y ?? 2.03) - 0.050);
        assert.ok(l.pitch > l.d);
        assert.ok(l.z - (l.length - 1) * l.pitch - l.d / 2 > back + 0.005);
        edge = l.x + l.w / 2;
      }
      near(edge, bayX(bay) + bayWidth / 2 - 0.032);
    }
  }
});

test('every solid keeps its printed face, footprint and supporting surface at both detail levels', () => {
  const { root, materials } = build();
  const camera = new THREE.PerspectiveCamera(), matrix = new THREE.Matrix4();
  const costs = [];
  const key = (x, y, z) => [x, y, z].map((v) => v.toFixed(4)).join('/');
  for (const far of [false, true]) {
    const expected = new Map();
    for (const lane of lanes) {
      for (let i = 0; i < lane.length; i++) for (let j = 0; j < lane.layers; j++) {
        expected.set(key(lane.x, lane.y + lane.h * j, lane.z - lane.pitch * i), lane);
      }
    }
    assert.equal(expected.size, 9981);
    let cost = 0;
    root.traverse((node) => {
      if (!node.isLOD) return;
      node.getWorldPosition(camera.position);
      camera.position.z += far ? 9 : 1;
      camera.updateMatrixWorld();
      node.update(camera);
    });
    root.traverseVisible((mesh) => {
      if (!mesh.isInstancedMesh) return;
      const { geometry, material, count } = mesh;
      for (const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
      if (material !== materials.printDairy || geometry.type === 'PlaneGeometry') return;
      const { cell } = geometry.attributes;
      assert.equal(cell.count, count);
      geometry.computeBoundingBox();
      cost += geometry.index.count / 3 * count;
      for (let i = 0; i < count; i++) {
        mesh.getMatrixAt(i, matrix);
        matrix.premultiply(mesh.matrixWorld);
        const [x, y, z] = new THREE.Vector3().setFromMatrixPosition(matrix).toArray();
        const id = key(x - dairy.x, y, z - dairy.z);
        const lane = expected.get(id);
        assert.ok(lane, id);
        assert.equal(cell.getX(i), lane.cell);
        const { min, max } = geometry.boundingBox.clone().applyMatrix4(matrix);
        near(min.y, y);
        near(max.y, y + lane.h);
        near(min.z, z - lane.d / 2);
        near(max.z, z + lane.d / 2);
        near(min.x, x - lane.w / 2);
        near(max.x, x + lane.w / 2);
        expected.delete(id);
      }
    });
    assert.equal(expected.size, 0);
    costs.push(cost);
  }
  assert.ok(costs[1] < costs[0]);
});

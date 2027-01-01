import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { cakeCounter, caseEnds, refrigeratedStand } from '../src/features/visit/bakery/layout.js';
import { carrotStand, rackCells } from '../src/features/visit/carrot/layout.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { halfExtents, worldOffset } from '../src/features/visit/floorGeometry.js';
import { roomPlan, inRoom, room, roomViews } from '../src/features/visit/room/plan.js';
import { decemberVisit } from '../src/content/fr.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);

test('the threshold stays the origin and changing the tile only adjusts measured runs', () => {
  for (const tile of [0.58, 0.60, 0.624]) {
    const plan = roomPlan(tile);
    near(plan.pivot, 0.91 * tile);
    near(plan.face, 7.8 * tile);
    near(plan.north - carrotStand.w / 2 - plan.face, 4.2 * tile);
    near(plan.gridOrigin.x - plan.pivot, -0.14 * tile);
    near(plan.turn, plan.pivot + plan.chilledWidth + plan.pizzaWidth + refrigeratedStand.w);
    near(plan.citrusEnd - plan.citrus, 6.17);
    assert.equal(plan.stands.citrus[3], 12);
    assert.equal(plan.stands.berries[3], 9);
    near(plan.stands.tropical[1] - plan.stands.berries[1] - 1.25, 2.5 * tile);
    near(plan.stands.potatoes[1] - plan.north - carrotStand.w, 2.8 * tile);
    near(plan.stands['pear-stand'][3] * 0.4 + 0.1, 4.9);
    assert.equal(rackCells(plan.stands['pear-stand'][3]).length, 24);
    near(plan.fruitEnd - plan.citrus, 4.90);
    near(plan.pastry.z + refrigeratedStand.d / 2, plan.face);
    const corner = halfExtents(plan.juice, plan.juice.yaw);
    near(plan.wine.z - plan.wine.d / 2 - plan.appleFace, 3.08 * tile);
    assert.ok(plan.sushiFixtures.cooler.z - plan.drinksWidth / 2 > plan.juice.z + corner.z);
    assert.ok(plan.juice.x + corner.x < plan.wine.x - plan.wine.w / 2);
    near(plan.stands.citrus[2], Math.PI);
    near(plan.stands.berries[2], 0);
    near(plan.stands.mandarins[2], Math.PI / 2);
    near(plan.stands.potatoes[2], -Math.PI / 2);
  }
});

test('the pastry mitre meets along its full length in the new reference frame', () => {
  for (const z of [-0.53, 0, 0.53]) {
    const a = worldOffset(inRoom(refrigeratedStand, true), caseEnds(refrigeratedStand, z)[1], z);
    const b = worldOffset(inRoom(cakeCounter, true), caseEnds(cakeCounter, z)[0], z);
    near(a.x, b.x);
    near(a.z, b.z);
  }
});

test('structural parts block the camera but cannot be picked, moved or duplicated via import', () => {
  const node = new THREE.Group();
  const spec = { id: 'door', node, w: 1.3, d: 0.09, height: 2.14, fixed: true };
  const pose = { x: 0.9, z: 0.62, yaw: 1 };
  const fixtures = createFixtureEditor(new THREE.Group(), [spec], room.bounds,
    { door: pose, 'copy-1': pose }, { 'copy-1': 'door' });
  assert.equal(fixtures.itemById('door'), null);
  assert.equal(fixtures.entries.size, 1);
  assert.equal(fixtures.location('door').z, 0);
  assert.equal(fixtures.pathOpen(0, 0), false);
  assert.equal(fixtures.pathOpen(0, 0.3), true);
  const ray = new THREE.Ray(new THREE.Vector3(0, 1.5, 2), new THREE.Vector3(0, 0, -1));
  const hit = fixtures.pick(ray);
  assert.equal(hit.item, null);
  near(hit.distance, 2 - spec.d / 2);
  assert.equal(fixtures.rotate('door', 1, []), null);
  assert.equal(fixtures.copyDestination('door', []), null);
  fixtures.dispose();
});

test('all named room views frame their target and the plan fits on phone and desktop', () => {
  const camera = new THREE.PerspectiveCamera();
  const orbit = new OrbitControls(camera);
  const views = roomViews();
  assert.equal(Object.keys(views).length, 388);
  assert.deepEqual(Object.keys(views), Object.keys(decemberVisit.views));
  const navigation = createCameraNavigation({ camera, orbit, views, showDepartment: true, bounds: room.bounds,
    fixtures: { location: () => null }, canWalk: () => true });
  for (const w of [390, 1440]) {
    navigation.resize(w, 900);
    for (const [key, view] of Object.entries(views)) {
      navigation.setPose('free', key, w);
      assert.ok(camera.position.distanceTo(new THREE.Vector3(...view.eye)) < 1e-6);
      near(orbit.target.distanceTo(new THREE.Vector3(...view.target)), 0);
      navigation.setPose('walk', key, w);
      assert.equal(camera.position.y, 1.57);
      near(camera.position.x, view.start.x);
      near(camera.position.z, view.start.z);
    }
    navigation.setPose('top', 'aisle', w);
    camera.updateMatrixWorld();
    for (const x of [room.bounds.left, room.bounds.right]) for (const z of [room.bounds.front, room.bounds.back]) {
      const corner = new THREE.Vector3(x, 0, z).project(camera);
      assert.ok(Math.abs(corner.x) < 1 && Math.abs(corner.y) < 1);
    }
  }
});

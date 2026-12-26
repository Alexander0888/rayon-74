import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';
import { roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { button, gate, gateMotion } from '../src/features/visit/room/reserve/layout.js';

test('only contact with the wall control starts a single two-second opening', () => {
  let height = 0, press = 0;
  const motion = gateMotion((y) => { height = y; }, (fraction) => { press = fraction; });
  motion.bump({ z: 0.4 }, button.x, 0.3, 0); // just walking past
  motion.bump({ z: 0.3 }, -0.75, 0.05, 0); // pressing against the curtain
  motion.bump({ z: -0.1 }, button.x, -0.15, 0);
  motion.bump({ z: 0.18 }, button.x, 0.22, 0); // backing away
  assert.equal(motion.update(3000), false);
  assert.equal(height, 0);
  assert.equal(motion.isOpen(), false);

  motion.bump({ z: 0.25 }, button.x, 0.23, 3000);
  motion.update(3180);
  assert.equal(press, 1);
  motion.bump({ z: 0.25 }, button.x, 0.23, 3700);
  assert.equal(motion.update(4000), true);
  assert.equal(height, gate.height / 2);
  assert.ok(press < 1e-8);
  assert.equal(motion.update(4999), true);
  assert.equal(motion.isOpen(), false);
  assert.equal(motion.update(5000), false);
  assert.equal(height, gate.height);
  assert.equal(motion.isOpen(), true);
  motion.bump({ z: 0.25 }, button.x, 0.23, 7000);
  assert.equal(motion.update(7200), false);
  assert.equal(height, gate.height);
});

test('the button viewpoint leads into the control at different frame rates and floor pitches', () => {
  for (const pitch of [0.58, 0.60, 0.624]) for (const dt of [1 / 60, 1 / 15, 0.225]) {
    const plan = roomPlan(pitch);
    const camera = new THREE.PerspectiveCamera();
    const orbit = new OrbitControls(camera);
    const motion = gateMotion(() => {}, () => {});
    const nav = createCameraNavigation({
      camera, orbit, bounds: plan.bounds, views: roomViews(plan), showDepartment: true,
      canWalk(x, z, moving = true) {
        if (moving) motion.bump(camera.position, x, z, 0);
        return z > button.z + 0.135;
      },
    });
    nav.setPose('walk', 'boutonReserve', 390);
    assert.equal(motion.update(100), false);
    for (let i = 0; i * dt < 1; i++) nav.walk(1, 0, 0, dt);
    assert.equal(motion.update(100), true);
  }
});

test('a display across the threshold leaves the walking camera in the shop aisle', () => {
  const plan = roomPlan(0.60);
  const views = roomViews(plan);
  const camera = new THREE.PerspectiveCamera();
  const orbit = new OrbitControls(camera);
  const nav = createCameraNavigation({
    camera, orbit, bounds: plan.bounds, views, showDepartment: true,
    fixtures: { location: () => null },
    // The olive stand covers the threshold. The recess on its right is a dead end.
    canWalk: (x, z) => Math.abs(x + 0.75326) >= 1.16 + 0.135 || Math.abs(z - 0.9261) >= 0.645 + 0.135,
  });
  for (const spot of ['fromDoor', 'boutonReserve', 'reserveEtJus']) {
    nav.setPose('walk', spot, 1440);
    assert.equal(camera.position.z, views.door.start.z);
    assert.equal(camera.position.x, views.door.start.x);
  }
  nav.setPose('walk', 'fromDoor', 390);
  for (let i = 0; i < 60; i++) nav.walk(1, 0, 0, 1 / 60);
  assert.ok(camera.position.z > 3);
});

test('a second obstruction at the entrance moves the walk start farther into the aisle', () => {
  const plan = roomPlan(0.60);
  const views = roomViews(plan);
  const camera = new THREE.PerspectiveCamera();
  const nav = createCameraNavigation({
    camera, orbit: new OrbitControls(camera), bounds: plan.bounds, views, showDepartment: true,
    fixtures: { location: () => null },
    canWalk: (x, z) => z >= 3,
  });
  nav.setPose('walk', 'fromDoor', 1440);
  assert.equal(camera.position.z, views.cremerieReserve.start.z);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { departmentBounds, walkFromCart } from '../src/features/visit/departmentLayout.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';

function departmentCamera(fixtures, canWalk) {
  const camera = new PerspectiveCamera();
  const orbit = new OrbitControls(camera);
  const navigation = createCameraNavigation({ camera, orbit, bounds: departmentBounds, showDepartment: true, fixtures, canWalk });
  return { camera, orbit, navigation };
}

test('the free camera follows a relocated and rotated salad stand on desktop and phone', () => {
  const initial = { x: 1, z: 3, yaw: 0.4 };
  let pose = initial;
  const fixtures = { entries: new Map([['salad-stand', { initial }]]), location: () => pose };
  const { camera, orbit, navigation } = departmentCamera(fixtures);
  const up = new Vector3(0, 1, 0);

  for (const width of [390, 1440]) {
    pose = initial;
    navigation.resize(width, 900);
    navigation.setPose('free', 'salads', width);
    const target = orbit.target.clone().sub(new Vector3(initial.x, 0, initial.z));
    const direction = camera.position.clone().sub(orbit.target);

    pose = { x: -3, z: 4, yaw: initial.yaw + Math.PI / 2 };
    navigation.setPose('free', 'salads', width);
    const expectedTarget = target.applyAxisAngle(up, Math.PI / 2).add(new Vector3(pose.x, 0, pose.z));
    const expectedPosition = direction.applyAxisAngle(up, Math.PI / 2).add(expectedTarget);
    assert.ok(orbit.target.distanceTo(expectedTarget) < 1e-8);
    assert.ok(camera.position.distanceTo(expectedPosition) < 1e-8);
  }
});

test('walking finds an open entrance and can slide along an obstacle', () => {
  const canWalk = (x, z) => x >= walkFromCart.x + 0.3 && z >= walkFromCart.z;
  const { camera, navigation } = departmentCamera({ location: () => null }, canWalk);
  navigation.setPose('walk', 'cart', 640);
  assert.ok(Math.abs(camera.position.x - (walkFromCart.x + 0.35)) < 1e-8);
  assert.equal(camera.position.z, walkFromCart.z);
  const entered = camera.position.clone();
  navigation.walk(1, 1, 0, 0.25);
  assert.ok(camera.position.x > entered.x);
  assert.equal(camera.position.z, entered.z);
  assert.equal(camera.position.y, entered.y);
});

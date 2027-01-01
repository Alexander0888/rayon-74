import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { decemberVisit } from '../src/content/fr.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';
import { room, roomViews } from '../src/features/visit/room/plan.js';
import { createMobileCamera, sightline } from '../src/features/visit/mobile/camera.js';
import { createCollisionSpace } from '../src/features/visit/mobile/collision.js';
import { findEntry, landing, landingAim } from '../src/features/visit/mobile/landing.js';
import { analog, createMotion, eyeHeight, flightHeight } from '../src/features/visit/mobile/motion.js';
import { fixtureObstacles, overheadObstacles } from '../src/features/visit/mobile/obstacles.js';
import { defaults, readSettings, saveSettings } from '../src/features/visit/mobile/settings.js';
import { hasTouchNavigation, linkedMode } from '../src/features/visit/mobile/views.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, a + ' ≠ ' + b);
const bounds = { left: -6, right: 6, back: -6, front: 6 };
const yes = () => true;
const vec = (x, y, z) => new Vector3(x, y, z);
const box = { x: 0, z: 0, w: 3, d: 1.2, height: 1.2 };
const space = (...parts) => createCollisionSpace(bounds, 3.34, parts);

test('only touch devices are eligible, including iPadOS with a trackpad and coarse WebKit', () => {
  assert.ok(!hasTouchNavigation({ userAgent: 'Macintosh', maxTouchPoints: 0 }, false));
  assert.ok(!hasTouchNavigation({ userAgent: 'Windows', maxTouchPoints: 10 }, false));
  assert.ok(hasTouchNavigation({ userAgent: 'Macintosh', maxTouchPoints: 5 }, false));
  assert.ok(hasTouchNavigation({ maxTouchPoints: 0 }, true));
  assert.ok(hasTouchNavigation({ userAgent: 'Android', maxTouchPoints: 1 }, false));
});

test('zone links use Vol and all other links keep the authored lens', () => {
  const keys = Object.keys(decemberVisit.views);
  assert.equal(keys.filter(k => linkedMode(k) === 'fly').length, 94);
  for (const key of ['aisle', 'bakery', 'clementines', 'cart', 'door', 'ilotEmporter', 'facadeEmporter', 'entreeAtelier']) assert.equal(linkedMode(key), 'fly');
  for (const key of ['boutonReserve', 'ecranBalance', 'rouesCharrette', 'exotiquesDessus',
    'saladesEmporter', 'fondAtelier', 'depuisAtelier', 'sortieAtelier', 'newCamera']) {
    assert.equal(linkedMode(key), 'free');
  }
});

test('the movement stick has a circular dead zone, quadratic response and a common diagonal limit', () => {
  near(analog(.05, .05).length(), 0);
  near(analog(0, -.08).length(), 0);
  for (const r of [.25, .5, .75, 1]) {
    const span = .08 + .92 * r;
    const diagonal = analog(.6 * span, -.8 * span);
    near(diagonal.length(), r * r);
    near(diagonal.x, .6 * r * r);
    near(diagonal.y, -.8 * r * r);
  }
  near(analog(1, -1).length(), 1);
});

function controls(extra) {
  return { x: 0, y: 0, pan: 0, tilt: 0, up: false, down: false, ...extra };
}

test('individual linear braking integrates to the same distance at 24, 60 and 120 Hz', () => {
  for (const fps of [24, 60, 120]) {
    for (const walk of [true, false]) {
      const motion = createMotion();
      const initial = motion.integrate(walk, controls({ y: -1, pan: 1, up: true }), defaults(), 1);
      near(initial.forward, walk ? 1.4 : 3);
      near(initial.up, walk ? 0 : 1);
      near(initial.yaw, -100 * Math.PI / 180);
      let moved = 0, raised = 0, turned = 0;
      for (let i = 0; i < Math.ceil(.31 * fps); i++) {
        const { forward, up, yaw } = motion.integrate(walk, controls(), defaults(), 1 / fps);
        moved += forward;
        raised += up;
        turned += yaw;
      }
      near(moved, walk ? .07 : .45);
      near(raised, walk ? 0 : .10);
      near(turned, -4 * Math.PI / 180);
      assert.equal(motion.active, false);
    }
  }
});

test('opposing altitude keys, cancellation and reduced motion stop without trailing velocity', () => {
  const motion = createMotion();
  const advance = (value, reduce = false) => motion.integrate(false, controls(value), defaults(), .02, reduce);
  advance({ up: 1, x: 1 });
  const step = advance({ up: 1, down: 1 });
  assert.equal(step.up, 0);
  assert.ok(step.right > 0);
  motion.reset('move');
  assert.ok(!motion.active);
  advance({ pan: 1, down: 1 });
  advance({}, true);
  assert.ok(!motion.active);
});

test('a swept camera never tunnels through a thin wall, slips along its tangent and stops at corners', () => {
  const hall = space({ ...box, w: 8, d: .02, height: 3 }, { ...box, x: 2, w: .02, d: 8, height: 3 });
  const p = vec(0, 2, 1);
  assert.ok(!hall.path(p, vec(0, 2, -5)));
  hall.move(p, vec(1, 0, -5));
  near(p.x, 1, .0001);
  near(p.z, .11, .0001);
  hall.move(p, vec(3, 0, -2));
  near(p.x, 1.89, .0001);
  near(p.z, .11, .0001);
  assert.ok(hall.clear(p));
  hall.move(p, vec(0, 0, .5));
  near(p.z, .61, .0001);
});

test('oblique wall, round column, walk clearance and flight above a bin', () => {
  const hall = space({ ...box, yaw: Math.PI / 4 }, { x: 3, z: 0, radius: .25, height: 3.34 });
  const p = vec(1, 1, 1);
  hall.move(p, vec(-2, 0, -1));
  near((p.x + p.z) / Math.SQRT2, .7, .0001);
  near(p.x - p.z, -1, .0001);
  hall.move(p.set(3, 1, 1), vec(0, 0, -2));
  near(p.z, .35, .0001);
  assert.ok(hall.clear(vec(0, 1.57, 0)));
  assert.ok(!hall.clear(vec(0, 1.57, 0), true));
  hall.move(p.set(0, 2.10, 0), vec(0, -4, 0));
  near(p.y, 1.30, .0001);
  hall.move(p.set(-2, .6, 4), vec(0, -3, 0));
  near(p.y, .10, .0001);
  hall.move(p, vec(0, 5, 0));
  near(p.y, 3.24, .0001);
  hall.move(p, vec(-10, 0, 0));
  near(p.x, -5.90, .0001);
});

test('pilot input eases into a surface without slowing the parallel component', () => {
  const hall = space(box);
  const p = vec(.5, 1, .75);
  hall.move(p, vec(.01, 0, -.02), false, true);
  near(p.x, .51);
  assert.ok(p.z > .73 && p.z < .75);
  for (let count = 0; count < 45; count++) hall.move(p, vec(0, 0, -.02), false, true);
  near(p.z, .7, .0001);
  assert.ok(hall.clear(p));
  hall.move(p, vec(0, 0, .04), false, true);
  near(p.z, .74, .0001);
});

test('rotating a fixture rotates its dispenser, and the changing door height affects the same space', () => {
  const proxy = { position: { y: 1 }, scale: { y: 2 } };
  const entries = new Map([
    ['stand', { ...box, overhangs: [{ x: .1, z: .92, w: .22, d: .25, height: 1.4, base: 1.2 }] }],
    ['reserve', { w: 1, d: .05, height: 2, proxy, isOpen: () => !proxy.scale.y }],
    ['mat', { ...box, height: 3, floorCover: true }],
  ]);
  const poses = { stand: { x: 2, z: 0, yaw: Math.PI / 2 }, reserve: { x: -1, z: 0, yaw: 0 } };
  const hall = space(...fixtureObstacles({ entries, location: key => poses[key] }));
  assert.ok(hall.clear(vec(2.92, .5, -.1)));
  assert.ok(!hall.clear(vec(2.92, 1.3, -.1)));
  assert.ok(!hall.clear(vec(-1, 1, 0)));
  proxy.position.y = 1.7;
  proxy.scale.y = .6;
  assert.ok(hall.clear(vec(-1, 1, 0)));
  assert.ok(!hall.clear(vec(-1, 1.7, 0)));
  proxy.scale.y = 0;
  assert.ok(hall.clear(vec(-1, 1.7, 0)));
});

test('suspended items block separately, leaving a gap below and between two instances', () => {
  const group = new Group();
  group.position.x = 1;
  const lights = new InstancedMesh(new BoxGeometry(1, .2, .1), new MeshBasicMaterial(), 2);
  lights.setMatrixAt(0, new Matrix4().makeTranslation(-1, 2.5, -1));
  lights.setMatrixAt(1, new Matrix4().makeTranslation(-1, 2.5, 1));
  group.add(lights);
  const hall = space(...overheadObstacles(group, { bounds, ceiling: 3.34 }));
  assert.ok(hall.clear(vec(0, 2.5, 0)));
  assert.ok(hall.clear(vec(0, 2.1, 1)));
  assert.equal(hall.clear(vec(0, 2.5, -1)), false);
  assert.equal(hall.clear(vec(0, 2.5, 1)), false);
  lights.dispose();
  lights.geometry.dispose();
  lights.material.dispose();
});

test('automatic landing chooses a clear aisle, validates all legs and cannot teleport across a wall', () => {
  const isolated = { ...box, z: 1, w: 4, d: .12, height: 3.34 };
  const hall = space(box, isolated);
  const loc = vec(.1, 2.1, .32);
  const end = landing(hall, loc, vec(.2, 1.2, 0), 3.34, yes);
  assert.ok(end && end.length >= 2);
  assert.equal(end.at(-1).y, 1.57);
  assert.ok(hall.clear(end.at(-1), true));
  for (let i = 1; i < end.length; i++) assert.ok(hall.path(end[i-1], end[i]));
  assert.ok(end.at(-1).z < 1);
  assert.ok(findEntry(hall, loc.clone().setY(1.57), loc, true, yes).distanceTo(loc) < .76);
  const blocked = space({ ...isolated, w: 20 });
  assert.equal(landing(blocked, loc, vec(0, 0, 0), 3.34, (_x,z) => z > 1), null);
  const under = landing(hall, vec(1.8, .38, -.33), vec(0, 1, .1), room.ceiling, yes);
  assert.deepEqual(under.at(-1).toArray(), [1.8, eyeHeight, -.33]);
});

test('focus ray uses the nearest opaque visible surface, with a fallback on the same ray', () => {
  const scene = new Scene(), camera = new PerspectiveCamera();
  const cube = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  cube.position.z = -2;
  const rear = cube.clone();
  rear.position.z = -4;
  scene.add(rear, cube);
  scene.updateMatrixWorld();
  near(sightline(camera, scene).z, -1.5);
  cube.visible = false;
  near(sightline(camera, scene).z, -3.5);
  rear.material.depthWrite = false;
  near(sightline(camera, scene).z, -3);
  cube.geometry.dispose();
  cube.material.dispose();
});

test('a shallow view over apples keeps the nearest aisle and the display under the camera', () => {
  const hall = space(box, { ...box, z: -1.2 });
  const from = vec(0, 2.1, .36);
  const price = vec(-.15, .94, .04);
  assert.equal(landingAim(hall, from, price), price);
  const target = landingAim(hall, from, vec(0, 0, -4));
  assert.ok(target.z > -.6 && target.z < .36);
  const end = landing(hall, from, target, 3.34, yes).at(-1);
  assert.ok(end.z >= .735 && end.z < .82);
});

test('landing looks past an obstructed aisle to keep the selected product visible', () => {
  const divider = { x: 0, z: .52, d: .04, w: 3, base: 1.21, height: 1.79 };
  const hall = space(box, divider);
  const from = vec(0, 2.2, .25);
  const target = vec(0, 1.03, 0);
  const closest = vec(0, 1.57, .8);
  assert.ok(hall.clear(closest, true));
  assert.ok(!hall.visible(closest, target));
  const route = landing(hall, from, target, 3.34, yes);
  assert.ok(route.at(-1).z < 0);
  assert.ok(hall.visible(route.at(-1), target));
});

function harness(reduce = false) {
  const camera = new PerspectiveCamera(), orbit = new OrbitControls(camera);
  const scene = new Scene(), views = roomViews();
  let mode, time = 0, steps = 0, warnings = 0;
  const fixtures = { location: () => null };
  const navigation = createCameraNavigation({ camera, orbit, bounds: room.bounds, fixtures, showDepartment: true,
    views, canWalk: yes });
  navigation.resize(844, 390);
  let parts = [];
  const controller = createMobileCamera({
    camera, orbit, scene, room, views, navigation, canStart: yes, onStep: () => steps++,
    modeChanged: next => { mode = next; }, blocked: () => warnings++, redraw() {},
    reducedMotion: () => reduce, now: () => time, makeSpace: () => createCollisionSpace(room.bounds, room.ceiling, parts),
  });
  return { camera, orbit, controller, views,
    get mode() { return mode; }, get steps() { return steps; }, get warnings() { return warnings; },
    obstacles(next) { parts = next; controller.layoutChanged(); },
    frame: dt => controller.tick(time += dt),
    pose: () => [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov],
    resize(w, h) { navigation.resize(w,h); controller.resize(); },
  };
}

test('every named link opens in the correct mode at the authored target or at flight height', () => {
  const t = harness();
  for (const [key, view] of Object.entries(t.views)) {
    t.controller.goTo(key, true);
    assert.equal(t.mode, linkedMode(key), key);
    const goal = vec(...view.target);
    if (t.mode === 'fly') near(t.camera.position.y, flightHeight);
    else {
      near(t.camera.position.distanceTo(vec(...view.eye)), 0);
      near(t.orbit.target.distanceTo(goal), 0);
    }
    const aim = goal.sub(t.camera.position).normalize();
    near(aim.dot(t.camera.getWorldDirection(new Vector3())), 1);
  }
  assert.equal(t.steps, 0);
  assert.equal(t.warnings, 0);
});

test('walking and flying follow the yaw, ignore the pitch, preserve independent input and go idle', () => {
  const t = harness(true), { controller, camera } = t;
  controller.goTo('aisle');
  const takeStep = walking => {
    controller.swipe(260, 500);
    const heading = camera.getWorldDirection(new Vector3()).setY(0).normalize();
    const origin = camera.position.clone();
    controller.input('move', 0, -.54);
    t.frame(200);
    const distance = camera.position.clone().sub(origin);
    near(distance.y, 0);
    near(distance.length(), walking ? .07 : .15);
    near(heading.dot(distance.normalize()), 1);
    controller.input('look', 1, 0);
    t.frame(100);
    controller.input('look', 0, 0, true);
    assert.ok(t.frame(100));
    controller.input('move', 0, 0);
    assert.equal(t.frame(100), false);
  };
  takeStep(false);
  controller.input('up', true);
  t.frame(100);
  controller.stop();
  near(camera.position.y, 2.2);
  assert.equal(t.frame(100), false);
  assert.equal(t.steps, 0);
  controller.view('walk');
  takeStep(true);
  near(camera.position.y, eyeHeight);
  assert.ok(t.steps > 0);
});

test('zooming in free view and switching to the map keep the exact return point until a location changes', () => {
  const t = harness(true);
  const { controller, camera } = t;
  controller.goTo('aisle');
  controller.swipe(120, -420);
  controller.input('down', 1);
  // End below the regular orbit floor, just above the pilot braking zone.
  for (let i = 0; i < 10; i++) t.frame(180);
  controller.stop();
  const saved = t.pose();
  near(saved[1], .30);
  controller.view('free');
  t.pose().forEach((v,i) => near(v, saved[i]));
  camera.position.lerp(t.orbit.target, .5);
  t.orbit.update();
  controller.view('top');
  controller.view('fly');
  t.pose().forEach((v,i) => near(v, saved[i]));
  controller.view('walk');
  near(camera.position.y, eyeHeight);
  const before = t.pose();
  t.resize(390, 844);
  assert.deepEqual(t.pose().slice(0,7), before.slice(0,7));
  controller.view('free');
  controller.goTo('bakery');
  assert.equal(t.mode, 'free');
  controller.view('walk');
  const bakery = t.views.bakery.start;
  near(camera.position.distanceTo(vec(bakery.x, eyeHeight, bakery.z)), 0);
  controller.goTo('apples');
  assert.equal(t.mode, 'walk');
  controller.goTo('ecranBalance');
  assert.equal(t.mode, 'free');
  controller.goTo('aisle', true);
  assert.equal(t.mode, 'fly');
});

test('the lens interpolates during landing, manual steering cancels it, and low clearance limits takeoff', () => {
  const t = harness();
  const { controller, camera } = t;
  controller.goTo('aisle');
  const { x, z } = camera.position, originalFov = camera.fov;
  controller.view('walk');
  assert.ok(t.frame(200));
  assert.ok(camera.position.y < flightHeight && camera.position.y > eyeHeight);
  assert.ok(camera.fov < originalFov && camera.fov > 60);
  controller.swipe(5,0);
  const stopped = t.pose();
  t.frame(200);
  assert.equal(t.mode, 'fly');
  assert.deepEqual(t.pose(), stopped);
  controller.view('walk');
  for (let i = 0; i < 5; i++) t.frame(150);
  assert.equal(t.mode, 'walk');
  assert.equal(t.steps, 0);
  near(camera.position.y, 1.57);
  t.obstacles([{ x,z, w: 1, d: 1, base: 1.98, height: 2.2 }]);
  controller.view('fly');
  for (let i = 0; i < 5; i++) t.frame(150);
  near(camera.position.y, 1.88, .0001);
  assert.equal(t.mode,'fly');
});

test('a moved stand invalidates a bookmark and a completely blocked landing stays in Vol', () => {
  const t = harness(true);
  t.controller.goTo('aisle');
  const { x,z } = t.camera.position;
  t.controller.view('free');
  t.obstacles([{x,z,w:1,d:1,height:2.6}]);
  t.controller.view('fly');
  assert.ok(t.camera.position.distanceTo(vec(x,2.1,z)) > .5);
  t.obstacles([{x,z,w:20,d:20,height:1.4}]);
  t.controller.view('walk');
  assert.equal(t.warnings, 1);
  assert.equal(t.mode, 'fly');
  assert.equal(t.steps, 0);
});

test('mobile preferences do not overwrite the room and tolerate unavailable or invalid storage', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const map = new Map([['rayon74.visit-layout.december-2026','untouched']]);
  const store = {
    getItem: key => map.get(key), setItem: (key, value) => map.set(key,value), removeItem: key => map.delete(key),
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: store });
  try {
    const options = { ...defaults(), inset: -6, speed: 1.45 };
    saveSettings(options);
    assert.deepEqual(readSettings(), options);
    saveSettings({ ...options, speed: 500, opacity: 'high' });
    assert.deepEqual(readSettings(), { ...defaults(), inset:-6 });
    saveSettings();
    assert.equal(map.size, 1);
    assert.equal(map.get('rayon74.visit-layout.december-2026'), 'untouched');
    Object.defineProperty(globalThis,'localStorage',{ get(){throw new Error('denied');} });
    assert.deepEqual(readSettings(),defaults());
    saveSettings(options);
  } finally {
    if (descriptor) Object.defineProperty(globalThis,'localStorage',descriptor);
    else delete globalThis.localStorage;
  }
});

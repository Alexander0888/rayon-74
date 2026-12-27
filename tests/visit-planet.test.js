import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { goldenBatches, createRig } from '../src/features/visit/room/verger/galaxy/batches.js';
import { specialIndex } from '../src/features/visit/room/verger/galaxy/orbits.js';
import { orchardStock } from '../src/features/visit/room/verger/materials.js';
import { orchardCrate } from '../src/features/visit/room/verger/display.js';
import { bays } from '../src/features/visit/room/verger/layout.js';
import { bladeGeometry } from '../src/features/visit/room/verger/galaxy/signature.js';
import { flightDuration } from '../src/features/visit/room/verger/galaxy/landmarks.js';
import { approach, cameraTrack, flightPath, surface } from '../src/features/visit/room/verger/planet/route.js';
import { peelGeometry, stalkGeometry } from '../src/features/visit/room/verger/planet/terrain.js';

const vector = () => new THREE.Vector3();

function golden() {
  const stock = orchardStock({
    material: opts => new THREE.MeshStandardMaterial(opts),
    paint: (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }),
  }, { skins: new THREE.Texture(), print: new THREE.Texture(), contact: new THREE.Texture() });
  const model = orchardCrate(bays.find(b => b.type === 'goldenLocal'), stock);
  model.traverse(node => {
    if (node.isLOD) node.levels.forEach(({ object }, i) => { object.visible = i === 0; });
  });
  return createRig(model, new THREE.Quaternion(), goldenBatches(model));
}

// Exact point-to-triangle distance. Nested boxes skip the back of the
// fruit and untouched rows without approximating the walls as spheres.
function distances(mesh) {
  const indices = mesh.index.array, xyz = mesh.attributes.position;
  const triangle = new THREE.Triangle(), q = vector();
  function node(start, end) {
    const bounds = new THREE.Box3();
    if (end - start > 24) {
      const mid = start + Math.floor((end - start) / 6) * 3;
      const left = node(start, mid), right = node(mid, end);
      bounds.copy(left.bounds).union(right.bounds);
      return { bounds, left, right };
    }
    for (let i = start; i < end; i++) bounds.expandByPoint(q.fromBufferAttribute(xyz, indices[i]));
    return { bounds, start, end };
  }
  const root = node(0, indices.length);
  function visit(box, p, best) {
    if (box.bounds.distanceToPoint(p) >= best) return best;
    if (box.left) {
      const a = box.left, b = box.right;
      const first = a.bounds.distanceToPoint(p) < b.bounds.distanceToPoint(p);
      return visit(first ? b : a, p, visit(first ? a : b, p, best));
    }
    for (let i = box.start; i < box.end; i += 3) {
      triangle.setFromAttributeAndIndices(xyz, indices[i], indices[i + 1], indices[i + 2]);
      best = Math.min(best, triangle.closestPointToPoint(p, q).distanceTo(p));
    }
    return best;
  }
  // With a finite bound, stop once closer triangles are ruled out.
  return (p, bound = Infinity) => visit(root, p, bound);
}

test('the approach preserves off-axis projection, scale and orientation from either side', () => {
  const view = new THREE.PerspectiveCamera(55, 2, .023, 90);
  view.position.set(0, 1.24, .17);
  view.rotation.set(-.1, .33, .025);
  view.zoom = 1.27;
  view.setViewOffset(1480, 740, -87, 29, 1480, 740);
  view.updateMatrixWorld();
  const flight = flightPath(new THREE.Vector3(40, 44.2, 40));
  for (const yaw of [-2.93, 0, 1.74, 3.07]) {
    const frame = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.42, yaw, -.27));
    frame.setPosition(-.22, 1.27, -1.56);
    const eye = new THREE.PerspectiveCamera();
    flight(eye, 3.02, 2);
    const destination = eye.clone();
    approach(view, frame, eye, 2, 0);
    eye.updateMatrixWorld();
    for (const point of [vector(), new THREE.Vector3(4.4, 45, 1), new THREE.Vector3(-10, 14, 33)]) {
      const original = point.clone().multiplyScalar(.001).applyMatrix4(frame).project(view);
      assert.ok(point.clone().project(eye).distanceTo(original) < 1e-9);
    }
    flight(eye, 3.02, 2);
    approach(view, frame, eye, 2, .999999);
    assert.ok(eye.position.distanceTo(destination.position) < .001);
    assert.ok(eye.quaternion.angleTo(destination.quaternion) < .00001);
  }
});

test('flight clears the real peel, ellipsoidal drop, curved stalk and swaying leaf', t => {
  const rig = golden();
  const fruit = rig.fruit[specialIndex], size = fruit.size.clone().multiplyScalar(1000);
  rig.write({ position: vector(), orientation: new THREE.Quaternion() }, 1, 4.88);
  const [leaf, dew] = rig.ornaments.children;
  const eye = new THREE.PerspectiveCamera();
  const skinMesh = peelGeometry(size);
  const skin = distances(skinMesh), stalk = distances(stalkGeometry(fruit.stem));
  const chart = skinMesh.attributes.peel;
  let highest = 0;
  for (let i = 0; i < chart.count; i++) {
    highest = Math.max(highest, Math.abs(chart.getZ(i)));
    if (i % 133 === 0) {
      const p = surface(chart.getX(i), chart.getY(i), size);
      assert.ok(p.distanceTo(vector().fromBufferAttribute(skinMesh.attributes.position, i)) <= .1001);
    }
  }
  assert.ok(highest > .08 && highest <= .10001);
  const blade = distances(bladeGeometry(512, 44).scale(1000, 1000, 1000));
  const previous = vector(), local = vector(), delta = vector();
  const rotations = [];
  for (let i = 0; i < 128; i++) {
    const s = 4.88 + i * 3.1;
    const e = new THREE.Euler(.08 * Math.sin(s * 1.5), .15 * Math.sin(s * .87), .075 * Math.sin(s));
    rotations.push(new THREE.Quaternion().setFromEuler(e).invert());
  }
  const leafBase = leaf.position.clone().multiplyScalar(1000);
  const center = dew.position.clone().multiplyScalar(1000);
  const scale = dew.scale.clone().multiplyScalar(1000), inverse = dew.quaternion.clone().invert();
  const smallest = Math.min(...scale.toArray());
  assert.ok(Math.max(...scale.toArray()) * 2 < 3.4);
  assert.ok(Math.abs(center.distanceTo(surface(0, 0, size)) - .29) < .0001);
  const minima = {};
  const frame = new THREE.Matrix4().makeRotationY(2.73);
  frame.setPosition(-.23, .19, -1.42);
  const view = new THREE.PerspectiveCamera(48, 2.6, .023, 90);
  const route = cameraTrack(size, view, frame);
  for (let i = 0; i <= flightDuration * 200; i++) {
    const time = i / 200;
    route(eye, time, 2.6);
    const pos = eye.position;
    // Account for all four corners of the near plane and a full sample
    // of motion, not only the camera centre at the sampling instant.
    const radius = eye.near * Math.hypot(1, Math.tan(eye.fov * Math.PI / 360) * Math.hypot(1, 2.6));
    const step = i ? previous.distanceTo(pos) : 0;
    previous.copy(pos);
    function check(name, distance) {
      if (!minima[name] || minima[name].mm > distance) minima[name] = { mm: distance, time };
      assert.ok(distance > radius + step, name + ' at ' + time);
    }
    check('peel', skin(pos));
    check('stem', stalk(pos));
    // A conservative lower bound on the true distance to the ellipsoid.
    const norm = delta.subVectors(pos, center).applyQuaternion(inverse).divide(scale).length();
    check('drop', (norm - 1) * smallest);
    delta.subVectors(pos, leafBase);
    // A previously measured minimum is also a valid upper search
    // bound. Always include the current near plane and forward step.
    for (const q of rotations) {
      const bound = Math.max(minima.leaf?.mm ?? Infinity, radius + step + .001);
      check('leaf', blade(local.copy(delta).applyQuaternion(q), bound));
    }
  }
  assert.ok(minima.drop.mm > .25);
  assert.ok(minima.peel.mm > .012 && minima.peel.mm < .033);
  t.diagnostic(JSON.stringify(minima));
  rig.dispose();
});

test('the leaf margin is rounded and both levels follow the same fold', () => {
  const orbit = bladeGeometry().attributes.position;
  const macro = bladeGeometry(512, 44).attributes.position;
  const vertex = (i, side) => vector().fromBufferAttribute(macro, i * 45 + side);
  for (const side of [0, 44]) {
    for (let i = 52; i < 461; i++) {
      const prev = vertex(i - 1, side), next = vertex(i + 1, side);
      assert.ok(prev.lerp(next, .5).distanceTo(vertex(i, side)) < .000006);
    }
    const sameEdge = vector().fromBufferAttribute(orbit, 31 * 17 + (side ? 16 : 0));
    assert.ok(sameEdge.distanceTo(vertex(256, side)) < 1e-8);
  }
});

test('shallow approach and slow survey are continuous, including rear-view entry and return', () => {
  assert.equal(flightDuration, 34);
  const size = new THREE.Vector3(40, 44.2, 40);
  const eye = new THREE.PerspectiveCamera(), view = new THREE.PerspectiveCamera(49, 2, .023, 90);
  const previous = new THREE.Quaternion();
  const velocity = vector(), direction = vector(), pos = vector();
  const path = flightPath(size);
  let distance = 0;
  for (let i = 180; i <= 882; i++) {
    const time = i / 60;
    path(eye, time, 2);
    velocity.subVectors(eye.position, pos);
    // Angular rates in degrees per second. Bound camera steering and
    // the actual flight direction separately, including the pull-up.
    if (i > 180) {
      const rate = THREE.MathUtils.radToDeg(previous.angleTo(eye.quaternion)) * 60;
      assert.ok(rate < (time < 9 ? 32 : 22));
      if (i > 181) assert.ok(THREE.MathUtils.radToDeg(direction.angleTo(velocity)) * 60 < 65);
    }
    if (time > 9) distance += velocity.length();
    previous.copy(eye.quaternion);
    pos.copy(eye.position);
    direction.copy(velocity);
  }
  assert.ok(distance > 1.5 && distance < 2);
  for (let i = 0; i < 24; i++) {
    const frame = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.43, i * Math.PI / 12, -.49));
    frame.setPosition(-.39, .2, -1.18);
    const track = cameraTrack(size, view, frame);
    for (const start of [0, 30.95]) {
      for (let j = 0; j <= 183; j++) {
        track(eye, start + j / 60, 2);
        if (j) assert.ok(previous.angleTo(eye.quaternion) < THREE.MathUtils.degToRad(4));
        previous.copy(eye.quaternion);
      }
    }
  }
});

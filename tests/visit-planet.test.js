import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { goldenBatches, createRig } from '../src/features/visit/room/verger/galaxy/batches.js';
import { specialIndex } from '../src/features/visit/room/verger/galaxy/orbits.js';
import { orchardStock } from '../src/features/visit/room/verger/materials.js';
import { orchardCrate } from '../src/features/visit/room/verger/display.js';
import { bays } from '../src/features/visit/room/verger/layout.js';
import { approach, flightPath } from '../src/features/visit/room/verger/planet/route.js';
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
  return p => visit(root, p, Infinity);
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
    flight(eye, 1.85, 2);
    const destination = eye.clone();
    approach(view, frame, eye, 2, 0);
    eye.updateMatrixWorld();
    for (const point of [vector(), new THREE.Vector3(4.4, 45, 1), new THREE.Vector3(-10, 14, 33)]) {
      const original = point.clone().multiplyScalar(.001).applyMatrix4(frame).project(view);
      assert.ok(point.clone().project(eye).distanceTo(original) < 1e-9);
    }
    flight(eye, 1.85, 2);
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
  const route = flightPath(size), eye = new THREE.PerspectiveCamera();
  const skin = distances(peelGeometry(size)), stalk = distances(stalkGeometry(fruit.stem));
  const blade = distances(leaf.geometry.clone().scale(1000, 1000, 1000));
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
  const minima = {};
  const frame = new THREE.Matrix4().makeRotationY(2.73);
  frame.setPosition(-.23, .19, -1.42);
  const view = new THREE.PerspectiveCamera(48, 2.6, .023, 90);
  for (let i = 0; i <= 3400; i++) {
    const time = i / 200;
    route(eye, time, 2.6);
    eye.near = .035;
    const amount = time < 1.85 ? THREE.MathUtils.smootherstep(time, .06, 1.85)
      : 1 - THREE.MathUtils.smootherstep(time, 16.16, 17);
    if (amount < 1) approach(view, frame, eye, 2.6, amount);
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
    for (const q of rotations) check('leaf', blade(local.copy(delta).applyQuaternion(q)));
  }
  assert.ok(minima.drop.mm > 2);
  t.diagnostic(JSON.stringify(minima));
  rig.dispose();
});

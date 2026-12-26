import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { rackCratePose } from '../src/features/visit/carrot/layout.js';
import { snapshotSize } from '../src/features/visit/focus/backdrop.js';
import { defaults } from '../src/features/visit/focus/focusMode.js';
import { createSubject } from '../src/features/visit/focus/subject.js';
import { decemberFocusObjects } from '../src/features/visit/room/focusObjects.js';
import { room, roomViews } from '../src/features/visit/room/plan.js';
import { orchardCrate } from '../src/features/visit/room/verger/display.js';
import { bays } from '../src/features/visit/room/verger/layout.js';
import { orchardStock } from '../src/features/visit/room/verger/materials.js';

function setup() {
  const spec = bays.find((p) => p.type === 'goldenLocal');
  const materials = orchardStock({
    material: (options) => new THREE.MeshStandardMaterial(options),
    paint: (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }),
  }, { skins: new THREE.Texture(), print: new THREE.Texture(), contact: new THREE.Texture() });
  const root = new THREE.Group(), source = orchardCrate(spec, materials);
  const [x, z, yaw] = room.stands['pear-stand'];
  const pose = rackCratePose({ x, z, yaw, y: .68, slope: .35 }, bays, { slot: spec.index }, .0045);
  source.position.set(pose.x, pose.y, pose.z);
  source.rotation.set(pose.slope, pose.yaw, 0, 'YXZ');
  root.add(source);
  root.updateMatrixWorld();
  const { eye, target: aim, fov } = roomViews().pommesJaunesEtVertes;
  const camera = new THREE.PerspectiveCamera(fov, 2, .023, 90);
  camera.position.fromArray(eye);
  camera.lookAt(...aim);
  camera.updateMatrixWorld();
  source.traverse((node) => { if (node.isLOD) node.update(camera); });
  const [target] = decemberFocusObjects(root);
  const subject = createSubject(target, camera, new AbortController().signal);
  function place(overrides = {}) {
    subject.place({
      width: 1200, height: 600, inset: { left: 0, bottom: 0 }, progress: 1, reduced: false,
      orientation: subject.hero, zoom: 1, bob: 0, settings: defaults, ...overrides,
    });
    subject.pivot.updateMatrixWorld();
    subject.view.updateMatrixWorld();
  }
  return { source, target, camera, subject, place };
}

function visible(root, prefix) {
  const meshes = [];
  root.traverseVisible((n) => { if (n.geometry?.name.startsWith(prefix)) meshes.push(n); });
  return meshes;
}

// Measure all instance corners in clip space, including stalks and the tilted slate.
function projected({ pivot, view }) {
  const bounds = new THREE.Box3(), m = new THREE.Matrix4(), pt = new THREE.Vector3();
  pivot.traverseVisible((n) => {
    if (!n.isInstancedMesh) return;
    const { min, max } = n.geometry.boundingBox;
    for (let i = 0; i < n.count; i++) {
      n.getMatrixAt(i, m);
      m.premultiply(n.matrixWorld);
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        bounds.expandByPoint(pt.set(x, y, z).applyMatrix4(m).project(view));
      }
    }
  });
  return bounds;
}

test('Golden starts on the exact shelf transform and borrows the real fruit, colour and local contact fields', () => {
  const { source, target, subject, place, camera } = setup();
  assert.equal(target.id, 'blush-16');
  const original = source.matrixWorld.clone(), lens = camera.projectionMatrix.clone();
  const model = subject.pivot.children[0];
  const [skin] = visible(source, 'Fruit •');
  place({ progress: 0 });
  assert.ok(model.matrixWorld.elements.every((n, i) => Math.abs(n - original.elements[i]) < 1e-10));
  assert.ok(subject.view.projectionMatrix.elements.every((n, i) => Math.abs(n - lens.elements[i]) < 1e-10));
  assert.equal(visible(model, 'Fruit •')[0].geometry, skin.geometry);
  place();
  const [close] = visible(model, 'Fruit •');
  assert.equal(close.count, 60);
  assert.equal(visible(model, 'Prix • goldenLocal').length, 1);
  assert.notEqual(close.geometry, skin.geometry);
  assert.equal(close.material, skin.material);
  assert.deepEqual(close.geometry.getAttribute('crateTile').array, skin.geometry.getAttribute('crateTile').array);
  assert.deepEqual(close.instanceColor.array, skin.instanceColor.array);
  assert.deepEqual(close.instanceMatrix.array, skin.instanceMatrix.array);
  assert.notEqual(close.instanceMatrix, skin.instanceMatrix);
  let disposed = false;
  close.instanceMatrix.addEventListener('dispose', () => { disposed = true; });
  subject.dispose();
  assert.ok(disposed);
  assert.equal(source.visible, true);
  assert.ok(source.matrixWorld.equals(original));
  assert.ok(camera.projectionMatrix.equals(lens));
  assert.equal(visible(source, 'Fruit •')[0], skin);
});

test('all orientations and both extremes of levitation fit the canvas and leave the tuning panel clear', () => {
  const { subject, place } = setup();
  for (const [width, height, left, bottom] of [[1374, 686, 0, 0], [366, 295, 0, 0], [390, 844, 0, 274],
    [725, 385, 262, 0], [768, 1024, 262, 0], [320, 568, 0, 0]]) {
    const size = { width, height, inset: { left, bottom } };
    place(size);
    const box = projected(subject).getSize(new THREE.Vector3());
    const fill = Math.max(box.x / 2 * width / (width - left), box.y / 2 * height / (height - bottom));
    assert.ok(fill > .6 && fill < .7, String(fill));
    for (let i = 0; i < 24; i++) {
      const orientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
        Math.PI / 2 * Math.cos(i * .7), i * Math.PI / 12, 0,
      ));
      for (const bob of [-.04, .04]) {
        place({ ...size, orientation, bob, zoom: 1.46, settings: { ...defaults, amplitude: .04, size: .88 } });
        const { min, max } = projected(subject);
        assert.ok(min.x > -1 + 2 * left / width && max.x < 1);
        assert.ok(min.y > -1 + 2 * bottom / height && max.y < 1);
      }
    }
  }
  subject.dispose();
});

test('a long rotation never flips the return arc at the quaternion sign boundary', () => {
  const { subject, place } = setup();
  const turned = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.92, 3.62, 0));
  const previous = new THREE.Quaternion();
  for (let i = 100; i >= 0; i--) {
    const p = i / 100;
    const q = subject.hero.clone().slerp(turned, THREE.MathUtils.smoothstep(p, .48, 1));
    place({ progress: p, orientation: q });
    if (i < 100) assert.ok(previous.angleTo(subject.pivot.quaternion) < .13);
    previous.copy(subject.pivot.quaternion);
  }
  subject.dispose();
});

test('snapshot resolution is capped independently of the live WebGL buffer', () => {
  assert.deepEqual(snapshotSize(1374, 686, false), [1374, 686]);
  for (const mobile of [true, false]) {
    for (const dimensions of [[1280, 3000], [4096, 2048], [1920, 1080]]) {
      const [w, h] = snapshotSize(...dimensions, mobile);
      assert.ok(w * h <= (mobile ? 950000 : 2300000));
      assert.ok(Math.max(w, h) <= (mobile ? 1280 : 2048));
    }
  }
});

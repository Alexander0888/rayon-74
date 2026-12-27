import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { defaults } from '../src/features/visit/focus/focusMode.js';
import { createSubject } from '../src/features/visit/focus/subject.js';
import { decemberFocusObjects } from '../src/features/visit/room/focusObjects.js';
import { orchardCrate } from '../src/features/visit/room/verger/display.js';
import { orchardStock } from '../src/features/visit/room/verger/materials.js';
import { bays } from '../src/features/visit/room/verger/layout.js';
import { createRig, goldenBatches } from '../src/features/visit/room/verger/galaxy/batches.js';
import { choreography } from '../src/features/visit/room/verger/galaxy/motion.js';
import { galaxyProjection } from '../src/features/visit/room/verger/galaxy/projection.js';
import { layoutFor, orbitPoint, slots, specialId, specialIndex } from '../src/features/visit/room/verger/galaxy/orbits.js';

const size = { width: 1374, height: 686, top: 0, bottom: 0, inset: { left: 0, bottom: 0 }, zoom: 1 };

function setup() {
  const stock = orchardStock({
    material: (opts) => new THREE.MeshStandardMaterial(opts),
    paint: (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }),
  }, { skins: new THREE.Texture(), print: new THREE.Texture(), contact: new THREE.Texture() });
  const source = orchardCrate(bays.find((b) => b.type === 'goldenLocal'), stock);
  const [target] = decemberFocusObjects(source);
  const camera = new THREE.PerspectiveCamera(55, size.width / size.height, .023, 90);
  camera.position.set(0, 1.2, 1);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const subject = createSubject(target, camera);
  const action = target.createAction(subject, () => {});
  function step(dt, viewport = size, orientation = subject.hero, reduced = false) {
    const frame = action.update(dt, viewport, orientation, reduced);
    subject.place({ ...viewport, orientation, progress: 1, bob: 0, settings: defaults, action: frame, reduced });
    subject.pivot.updateMatrixWorld(true);
    subject.view.updateMatrixWorld();
  }
  step(0);
  return { subject, action, source, step, batches: goldenBatches(subject.model) };
}

function instance(mesh, id) {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(id, m);
  return m;
}

function snapshot(mesh) {
  return mesh.instanceMatrix.array.slice();
}

function compare(a, b, precision = 2e-5) {
  assert.ok(a.elements.every((v, i) => Math.abs(v - b.elements[i]) < precision));
}

test('the tapped instance lifts first, then three neighbours, with no early movement of the crate', () => {
  const { subject, action, batches } = setup();
  const { skin, slate } = batches;
  function point(mesh, i) {
    return new THREE.Vector3().setFromMatrixPosition(instance(mesh, i)).applyMatrix4(mesh.matrixWorld).project(subject.view);
  }
  assert.equal(action.pick(point(slate, 0)), null);
  assert.equal(action.pick(new THREE.Vector2(-.95, .97)), null);
  const selected = action.pick(point(skin, specialIndex));
  assert.equal(selected, specialIndex);
  const rig = createRig(subject.model, subject.hero, batches);
  const motion = choreography(rig), layout = layoutFor(2);
  motion.launch(selected, layout);
  const moved = () => rig.fruit.filter((f) => f.start.distanceTo(f.position) > .001).map((f) => f.index);
  motion.sample(layout, .165, null, 1 / 60);
  assert.deepEqual(moved(), [selected]);
  motion.sample(layout, .75, null, 1 / 60);
  assert.equal(moved().length, 4);
  assert.ok(motion.crate.position.distanceTo(rig.crateHome) < 1e-8);
  assert.equal(rig.specialPose(), null);
  rig.dispose();
  subject.dispose();
});

test('60 bodies and their 52 individual stems stay rigid, while only the six price clip parts leave the rails', () => {
  const { subject, action, batches, source, step } = setup();
  const { skin, stems, clips } = batches;
  const owners = subject.model.userData.stemOwners;
  assert.equal(skin.count, 60);
  assert.equal(stems.count, 52);
  assert.equal(owners.length, 52);
  assert.equal(new Set(owners).size, 52);
  assert.equal(owners[41], specialIndex);
  const meshes = [skin, stems, ...clips];
  const packed = meshes.map(snapshot);
  const colors = skin.instanceColor.array.slice();
  const sourceGeometry = skin.geometry, sourceMaterial = skin.material;
  const stemOffsets = owners.map((owner, i) => instance(skin, owner).invert().multiply(instance(stems, i)));
  const clipParts = [];
  for (const mesh of clips) for (let i = mesh.userData.clipStart; i < mesh.count; i++) {
    clipParts.push({ mesh, i, m: instance(mesh, i) });
  }
  assert.equal(clipParts.length, 6);
  const before = goldenBatches(source);
  action.launch(44, size, false);
  step(5);
  assert.equal(action.state.phase, 'orbit');
  assert.notEqual(skin.material, sourceMaterial);
  assert.notEqual(skin.geometry, sourceGeometry);
  assert.ok(skin.geometry.getAttribute('releaseAmount').array.every((f) => f === 1));
  assert.deepEqual(before.skin.instanceMatrix.array, packed[0]);
  assert.deepEqual(skin.instanceColor.array, colors);
  for (const [i, owner] of owners.entries()) {
    compare(instance(skin, owner).multiply(stemOffsets[i]), instance(stems, i));
  }
  const part = clipParts[0];
  const change = instance(part.mesh, part.i).multiply(part.m.clone().invert());
  for (const { mesh, i, m } of clipParts) compare(change.clone().multiply(m), instance(mesh, i));
  for (const [i, mesh] of clips.entries()) {
    const end = 16 * mesh.userData.clipStart;
    assert.deepEqual(mesh.instanceMatrix.array.slice(0, end), packed[i + 2].slice(0, end));
  }
  const live = action.specialPose();
  assert.equal(live.id, specialId);
  compare(live.matrix, instance(skin, specialIndex).premultiply(skin.matrixWorld));
  assert.equal(live.ornaments.children.length, 2);
  const resting = meshes.map(snapshot);
  action.pause();
  step(1);
  assert.deepEqual(meshes.map(snapshot), resting);
  action.gather(false);
  step(3);
  assert.equal(action.state, null);
  assert.equal(action.specialPose(), null);
  assert.deepEqual(meshes.map(snapshot), packed);
  assert.equal(skin.geometry, sourceGeometry);
  assert.equal(skin.material, sourceMaterial);
  assert.equal(subject.model.getObjectByName('Goutte de rosée'), undefined);
  action.dispose();
  subject.dispose();
});

test('nested orbits have clearances through three revolutions of the outer fruit on wide and narrow screens', () => {
  const { batches } = setup();
  const radii = Array.from({ length: 60 }, (_, i) => new THREE.Vector3().setFromMatrixScale(instance(batches.skin, i)).x);
  const points = radii.map(() => new THREE.Vector3());
  for (const aspect of [.46, .76, 1.24, 2.04]) {
    const layout = layoutFor(aspect);
    assert.equal(new Set(layout.rings.map((r) => r.rate)).size, 4);
    assert.equal(slots.length, 60);
    assert.equal(slots.filter((s) => s.special).length, 1);
    const period = 2 * Math.PI / layout.rings.at(-1).rate;
    let min = Infinity;
    for (let t = 0; t <= 3 * period; t += .23) {
      slots.forEach((slot, i) => orbitPoint(layout, slot, t, points[i]));
      for (let i = 0; i < 60; i++) for (let j = 0; j < i; j++) {
        min = Math.min(min, points[i].distanceToSquared(points[j]));
      }
    }
    assert.ok(Math.sqrt(min) > 2 * Math.max(...radii), 'clearance at ' + aspect + ': ' + Math.sqrt(min));
  }
});

test('the framing stays still with moving orbits, fits a turned phone and permits zoom while paused', () => {
  const { action, subject, step, batches } = setup();
  action.launch(49, size, false);
  step(5);
  const before = subject.view.projectionMatrix.clone();
  const position = snapshot(batches.skin);
  step(1);
  assert.ok(subject.view.projectionMatrix.equals(before));
  assert.notDeepEqual(snapshot(batches.skin), position);
  action.pause();
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), camera = new THREE.Matrix4();
  for (const [width, height] of [[1374, 686], [366, 295], [390, 844], [844, 390]]) {
    for (let k = 0; k < 20; k++) {
      const orientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.55 * Math.sin(k), k * .33, 0));
      step(.016, { ...size, width, height, zoom: 1.46 }, orientation);
      const { view } = subject;
      camera.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse);
      subject.pivot.traverseVisible((mesh) => {
        if (!mesh.isMesh) return;
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const { min, max } = mesh.geometry.boundingBox;
        for (let i = 0; i < (mesh.isInstancedMesh ? mesh.count : 1); i++) {
          if (mesh.isInstancedMesh) mesh.getMatrixAt(i, m);
          else m.identity();
          m.premultiply(mesh.matrixWorld).premultiply(camera);
          for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
            v.set(x, y, z).applyMatrix4(m);
            assert.ok(Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1);
          }
        }
      });
    }
  }
  action.dispose();
  subject.dispose();
});

test('the lower layer seats first, the leaf fruit waits and all interrupted cycles restore exact instance data', () => {
  const { subject, action, batches, step } = setup();
  const { skin, stems, clips } = batches;
  const meshes = [skin, stems, ...clips], original = meshes.map(snapshot);
  action.launch(47, size, false);
  step(6);
  action.gather(false);
  step(2.49);
  const values = skin.geometry.getAttribute('releaseAmount').array;
  assert.equal(values.filter((v) => v > 0).length, 1);
  assert.ok(values[specialIndex] > 0);
  step(.4);
  for (const t of [.12, .51, 1.1, 1.49, 2.6, 5.9, 14]) {
    action.launch(0, size, false);
    step(t);
    action.pause();
    action.gather(true);
    step(.71);
    assert.equal(action.active, false);
    assert.deepEqual(meshes.map(snapshot), original);
  }
  action.launch(38, size, true);
  step(0, size, subject.hero, true);
  assert.equal(action.state.phase, 'orbit');
  assert.ok(action.state.paused);
  action.gather(false);
  step(0, size, subject.hero, true);
  assert.deepEqual(meshes.map(snapshot), original);
  action.dispose();
  subject.dispose();
});

test('only the near layer responds by the pointer and converges back after leaving', () => {
  const { subject, action } = setup();
  const projection = galaxyProjection(subject);
  projection.prepare(size, subject.hero);
  const point = new THREE.Vector3().setFromMatrixPosition(subject.pivot.matrixWorld).project(subject.view);
  const front = { position: new THREE.Vector3(), wave: 0, offset: new THREE.Vector3() };
  const back = { position: new THREE.Vector3(0, 0, -.53), wave: 0, offset: new THREE.Vector3() };
  const near = front.position.clone(), far = back.position.clone();
  projection.hover(point);
  for (let i = 0; i < 18; i++) {
    front.position.copy(near);
    back.position.copy(far);
    projection.repel([front, back], 1 / 60);
  }
  assert.ok(front.offset.length() > .03);
  assert.ok(back.offset.length() < .0001);
  projection.hover(null);
  for (let i = 0; i < 90; i++) projection.repel([front, back], 1 / 60);
  assert.ok(front.offset.length() < .0001);
  action.dispose();
  subject.dispose();
});

test('assembly keeps its original envelope through a change of orientation', () => {
  const { action, subject, step, batches } = setup();
  const portrait = { ...size, width: 390, height: 844, top: 62, bottom: 62 };
  for (const [from, to] of [[size, portrait], [portrait, size]]) {
    action.launch(49, from, false);
    step(6, from);
    action.gather(false);
    const point = new THREE.Vector3();
    for (let sample = 0; sample < 30; sample++) {
      step(.091, to);
      const { skin } = batches;
      for (let i = 0; i < skin.count; i++) {
        point.setFromMatrixPosition(instance(skin, i)).applyMatrix4(skin.matrixWorld).project(subject.view);
        assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1);
      }
    }
    step(.1, to);
    assert.equal(action.active, false);
  }
  action.dispose();
  subject.dispose();
});

test('planet entry uses the frontmost skin, stem owner, leaf edge or drop, with no click-through', () => {
  const { action, subject, step, batches } = setup();
  const { skin, stems } = batches;
  const project = (mesh, index, p = new THREE.Vector3()) => p.applyMatrix4(instance(mesh, index))
    .applyMatrix4(mesh.matrixWorld).project(subject.view);
  // Seed the raycaster with the packed bounding spheres before the instances move.
  assert.equal(action.pick(project(skin, specialIndex)), specialIndex);
  action.launch(specialIndex, size, false);
  step(3);
  assert.equal(action.pick(project(skin, specialIndex)), null);
  step(1.88);
  action.pause();
  const [leaf, drop] = action.specialPose().ornaments.children;
  const edge = new THREE.Vector3().fromBufferAttribute(leaf.geometry.attributes.position, 30 * 17 + 1);
  assert.equal(action.pick(edge.applyMatrix4(leaf.matrixWorld).project(subject.view)), specialId);
  assert.equal(action.pick(drop.getWorldPosition(new THREE.Vector3()).project(subject.view)), specialId);
  const stem = subject.model.userData.stemOwners.indexOf(specialIndex);
  const stalk = new THREE.Vector3().fromBufferAttribute(stems.geometry.attributes.position, 45);
  assert.equal(action.pick(project(stems, stem, stalk)), specialId);
  assert.equal(action.pick(project(skin, specialIndex)), specialId);
  assert.equal(action.pick(project(skin, 3)), null);
  // Twenty left and four up key presses. Apple 7 covers the centre of 49,
  // but a thin strip between it and apple 10 is visible on the right.
  const angle = new THREE.Quaternion().setFromEuler(new THREE.Euler(.59 - 4 * .12, .89 - 20 * .12, 0));
  step(0, size, angle);
  const hidden = project(skin, specialIndex);
  const exposed = hidden.clone();
  exposed.x += 5 * 2 / size.width;
  assert.equal(action.pick(hidden), null);
  assert.equal(action.pick(exposed), specialId);
  assert.equal(action.pick(hidden, specialId), null);
  action.gather(false);
  assert.equal(action.pick(exposed), null);
  action.dispose();
  subject.dispose();
});

test('short taps can follow the moving edge into empty space, without enlarging the initial target', () => {
  const { action, subject, step } = setup();
  action.launch(3, size, false);
  step(4.88);
  const point = new THREE.Vector3().setFromMatrixPosition(action.specialPose().matrix).project(subject.view);
  point.x += 21 * 2 / size.width;
  const pressed = action.pick(point);
  assert.equal(pressed, specialId);
  step(.16);
  assert.equal(action.pick(point, pressed), specialId);
  assert.equal(action.pick(point), null);
  action.dispose();
  subject.dispose();
});

test('cancelling planet preparation preserves the orbit clock, displaced fruit, leaf and prior pause', () => {
  for (const paused of [false, true]) {
    const actual = setup(), reference = setup();
    const { action, subject } = actual;
    const pose = (run) => [
      snapshot(run.batches.skin), snapshot(run.batches.stems),
      run.action.specialPose().ornaments.children[0].matrixWorld.toArray(),
    ];
    for (const run of [actual, reference]) {
      run.action.launch(16, size, false);
      run.step(6.2);
      const point = new THREE.Vector3().setFromMatrixPosition(instance(run.batches.skin, 1))
        .applyMatrix4(run.batches.skin.matrixWorld).project(run.subject.view);
      run.action.hover(point);
      run.step(.08);
      if (paused) run.action.pause();
    }
    const before = pose(actual);
    let restored = 0;
    action.enterPlanet(specialId, {}, {}, false, () => { restored++; });
    assert.equal(action.state.planet, 'loading');
    assert.equal(action.paused, false);
    action.pause();
    action.gather(true);
    action.update(34, size, subject.hero, false);
    assert.deepEqual(pose(actual), before);
    action.leavePlanet();
    assert.equal(restored, 1);
    assert.equal(action.state.phase, 'orbit');
    assert.equal(action.paused, paused);
    actual.step(0);
    assert.deepEqual(pose(actual), before);
    reference.action.hover(null);
    for (const run of [actual, reference]) run.step(.04);
    assert.deepEqual(pose(actual), pose(reference));
    for (const run of [actual, reference]) {
      run.action.dispose();
      run.subject.dispose();
    }
  }
});

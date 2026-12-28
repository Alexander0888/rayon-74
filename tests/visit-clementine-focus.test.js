import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTargetPicker, visibleObstruction } from '../src/features/visit/focus/targets.js';
import { createSubject } from '../src/features/visit/focus/subject.js';
import { rackCratePose } from '../src/features/visit/carrot/layout.js';
import { createRackCrateEditor } from '../src/features/visit/carrot/rackCrateEditor.js';
import { randomSource } from '../src/features/visit/model.js';
import { decemberFocusObjects } from '../src/features/visit/room/focusObjects.js';
import { room, roomViews } from '../src/features/visit/room/plan.js';
import { clementineCrate } from '../src/features/visit/room/clementines/display.js';
import { clementineMaterials } from '../src/features/visit/room/clementines/materials.js';
import { positions } from '../src/features/visit/room/clementines/layout.js';
import { seatedPile } from '../src/features/visit/room/clementines/fruit.js';
import { fruitParts, specimen } from '../src/features/visit/room/clementines/specimen.js';
import { isolate, withoutFruit } from '../src/features/visit/room/clementines/isolate.js';
import { flight, movement } from '../src/features/visit/room/clementines/movement.js';
import { settings } from '../src/features/visit/room/clementines/inspection.js';
import { contactClip, rustle } from '../src/features/visit/room/clementines/sound.js';
import { glands } from '../src/features/visit/room/clementines/macro/glands.js';
import { skinGrid, peelStart, surface } from '../src/features/visit/room/clementines/macro/surface.js';
import { dewLens, drops, skinPoint } from '../src/features/visit/room/clementines/macro/dew.js';
import { bladeGrid, restingBlade } from '../src/features/visit/room/clementines/macro/blade.js';
import { blade, cut, stalk } from '../src/features/visit/room/clementines/macro/botany.js';

const spec = positions.find(p => p.productId === specimen.crate);
const keys = ['peel', 'calyx', 'twig', 'leaf0', 'leaf1', 'leaf2'];
const [x, z, yaw] = room.stands.mandarins;
const stand = { x, z, yaw, slope: .35, y: .6845 };
const v3 = () => new THREE.Vector3();
const near = (x, y, e = 1e-6) => assert.ok(Math.abs(x - y) < e, x + ' ≠ ' + y);
function matrix({ mesh, index }) {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(index, m);
  return m;
}
function setup() {
  const stock = {
    material: o => new THREE.MeshStandardMaterial(o),
    paint: (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }), textures: {},
  };
  const materials = clementineMaterials(stock, {
    skins: new THREE.Texture(), print: new THREE.Texture(), relief: new THREE.Texture(),
  });
  const root = new THREE.Group();
  const source = clementineCrate(spec, materials);
  const pose = rackCratePose(stand, positions, { slot: spec.index });
  source.position.set(pose.x, pose.y, pose.z);
  source.rotation.set(pose.slope, pose.yaw, 0, 'YXZ');
  root.add(source);
  root.updateMatrixWorld(true);
  const lod = source.children.find(n => n.isLOD);
  const [high, low] = lod.levels.map(({ object }) => fruitParts(object));
  const camera = new THREE.PerspectiveCamera(37.2, 2, .023, 68);
  const { eye, target } = roomViews().rameaux;
  camera.position.fromArray(eye);
  camera.lookAt(...target);
  camera.updateMatrixWorld(true);
  lod.update(camera);
  const targets = decemberFocusObjects(root);
  const pick = createTargetPicker(targets, (object, ray, d) => visibleObstruction(root, object.source, ray, d, camera));
  function ray(part, point) {
    const pos = part.mesh.geometry.attributes.position;
    const at = point ?? v3().fromBufferAttribute(pos, Math.floor(pos.count / 2));
    at.applyMatrix4(matrix(part)).applyMatrix4(part.mesh.matrixWorld);
    return new THREE.Ray(camera.position.clone(), at.sub(camera.position).normalize());
  }
  return { stock, materials, root, source, lod, high, low, camera, targets, pick, ray };
}

test('the 102nd zero-based Calabrian fruit owns exactly six matching parts in each LOD', () => {
  const { high, low, targets, source } = setup();
  assert.equal(spec.seed, 692218);
  assert.equal(specimen.index, 102);
  const p = seatedPile(spec, randomSource(spec.seed))[102];
  near(2 * p.r, .06531906);
  const placement = v3().setFromMatrixPosition(matrix(high.peel));
  near(placement.x, .01416724);
  near(placement.y, .17100932);
  near(placement.z, -.01720458);
  assert.equal(targets.length, 1); // works without the Golden crate
  assert.equal(targets[0].source, source);
  for (const parts of [high, low]) {
    assert.deepEqual(Object.keys(parts).sort(), [...keys].sort());
    assert.deepEqual(keys.map(key => parts[key].index), [55, 55, 24, 11, 12, 14]);
    assert.equal(parts.leaf0.mesh, parts.leaf1.mesh);
    assert.notEqual(parts.leaf1.mesh, parts.leaf2.mesh);
    for (const key of keys) assert.ok(matrix(high[key]).equals(matrix(parts[key])));
  }
  const { picked, dispose } = isolate(high);
  near(picked.peel.seed, .662911);
  assert.equal(picked.peel.colour.getHexString(), 'f57c04');
  for (let i = 0; i < 3; i++) {
    const part = picked['leaf' + i];
    near(part.relative.elements[13], picked.twig.relative.elements[13] +
      (1 - .268 * i) * v3().setFromMatrixScale(picked.twig.relative).y);
    near(v3().setFromMatrixScale(part.relative).z, [.07811, .09054, .08442][i], .00001);
    assert.equal(part.seed > .5, i === 2);
  }
  dispose();
});

test('the exact visible blade follows its crate, including through occlusion and a LOD change', () => {
  const { source, root, high, low, lod, targets, pick, ray, camera } = setup();
  const choices = [0, 1, 2].map(i => pick(ray(high['leaf' + i])));
  assert.deepEqual(choices.map(c => c?.leaf), [0, 1, 2]);
  assert.equal(choices[0].label, 'Clémentine de Calabre');
  const tap = ray(high.leaf0);
  assert.equal(pick(tap), choices[0]);
  assert.equal(pick(ray(high.peel, v3())), null);
  assert.equal(pick(ray({ mesh: high.leaf0.mesh, index: 4 })), null);
  lod.visible = false;
  assert.equal(pick(tap), null);
  lod.visible = true;
  const screen = new THREE.Mesh(new THREE.SphereGeometry(.004), new THREE.MeshBasicMaterial());
  tap.at(.15, screen.position);
  root.add(screen);
  root.updateMatrixWorld(true);
  assert.equal(pick(tap), null);
  screen.visible = false;
  assert.equal(pick(tap), choices[0]);
  const copy = source.clone();
  copy.name = 'copy-1';
  root.add(copy);
  source.position.x += .9;
  root.updateMatrixWorld(true);
  assert.equal(pick(tap), null);
  camera.position.x += .9;
  camera.updateMatrixWorld(true);
  assert.equal(pick(ray(high.leaf1)), choices[1]);
  camera.position.lerpVectors(source.position, camera.position.clone(), 4);
  camera.updateMatrixWorld(true);
  lod.update(camera);
  assert.equal(targets[0].visibleTriggers().includes(low.leaf1.mesh), true);
  assert.equal(targets[0].visibleTriggers().includes(high.leaf1.mesh), false);
  assert.equal(pick(ray(low.leaf1)), choices[1]);
  source.visible = false;
  assert.equal(pick(ray(low.leaf1)), null);
});

test('both background levels omit only this fruit and restore all originals even on a failed capture', () => {
  const { source, lod, high, materials, stock } = setup();
  const tile = stock.textures['clementine-contact'].image.data;
  const original = tile.slice(), children = [...source.children];
  const a = v3().setFromMatrixPosition(matrix(high.peel));
  const other = withoutFruit(source, lod, materials.flesh);
  for (const fail of [false, true, false]) {
    const capture = () => other.capture(() => {
      assert.equal(lod.visible, false);
      const replacement = source.children.at(-1).children[0];
      for (const [i, { object }] of replacement.levels.entries()) {
        const total = g => g.children.reduce((n, m) => n + m.count, 0);
        assert.equal(total(object), total(lod.levels[i].object) - 6);
        for (const mesh of object.children) {
          const adj = mesh.geometry.attributes.adjacent0;
          if (!adj) continue;
          assert.equal(adj.count, mesh.count);
          assert.notEqual(mesh.material, materials.flesh);
          for (let j = 0; j < mesh.count; j++) {
            const centre = v3().setFromMatrixPosition(matrix({ mesh, index: j }));
            assert.ok(centre.distanceTo(a) > .0001);
            for (let k = 0; k < 4; k++) {
              assert.ok(v3().fromBufferAttribute(mesh.geometry.attributes['adjacent' + k], j).distanceTo(a) > .0001);
            }
          }
        }
      }
      if (fail) throw new Error('recapture');
    });
    if (fail) assert.throws(capture, /recapture/);
    else capture();
    assert.deepEqual(tile, original);
    assert.ok(lod.visible && source.visible);
    assert.ok(source.children.length === children.length && source.children.every((child, i) => child === children[i]));
  }
  other.dispose();
});

test('the rack editor can swap, move the stand, and duplicate without transferring the hidden entry', t => {
  const { materials, camera } = setup();
  const root = new THREE.Group(), slots = positions.filter(p => !p.foot);
  const models = slots.map(s => clementineCrate(s, materials));
  root.add(...models);
  const editor = createRackCrateEditor({
    root, stand: { ...stand, columns: 6, id: 'mandarins' }, proxy: new THREE.Group(), slots, models,
    types: slots.map(p => p.type), ids: slots.map(p => p.productId), bounds: room.bounds,
    kind: 'clementine-crate', pickSurfaces: 'opaque',
  });
  t.after(() => editor.dispose());
  const source = models[spec.index], home = source.matrixWorld.clone();
  const targets = decemberFocusObjects(root);
  const pick = createTargetPicker(targets, (object, ray, d) => visibleObstruction(root, object.source, ray, d, camera));
  const localEye = source.worldToLocal(camera.position.clone());
  function inspect(crate) {
    camera.position.copy(crate.localToWorld(localEye.clone()));
    camera.updateMatrixWorld();
    const level = crate.children.find(n => n.isLOD);
    level.update(camera);
    const { leaf0 } = fruitParts(level.levels[0].object);
    const p = leaf0.mesh.geometry.attributes.position;
    const aim = v3().fromBufferAttribute(p, Math.floor(p.count / 2))
      .applyMatrix4(matrix(leaf0)).applyMatrix4(leaf0.mesh.matrixWorld);
    return pick(new THREE.Ray(camera.position.clone(), aim.sub(camera.position).normalize()));
  }
  const first = inspect(source);
  assert.equal(first.leaf, 0);
  const next = slots[8];
  const swap = { [spec.productId]: { slot: next.id }, [next.productId]: { slot: spec.id } };
  editor.load(swap);
  assert.ok(!home.equals(source.matrixWorld));
  assert.equal(inspect(source), first);
  const moved = source.position.clone();
  editor.setStandPose({ x: x - 1.74, z: z + .25, yaw: -.37 });
  assert.ok(moved.distanceTo(source.position) > .8);
  assert.equal(inspect(source), first);
  editor.load({ ...swap, 'copy-a': { x: 5, z: 5, yaw: 0 } }, { 'copy-a': spec.productId });
  assert.equal(inspect(root.getObjectByName('copy-a')), null);
  assert.equal(inspect(source), first);
  editor.setStandPose(stand);
  editor.load({});
  assert.ok(home.equals(source.matrixWorld));
  assert.equal(inspect(source), first);
});

test('the shelf transform and pigments survive extraction, and the tapped tip leads the stem', () => {
  const { high, pick, ray, camera } = setup();
  const target = pick(ray(high.leaf1));
  const subject = createSubject(target, camera, new AbortController().signal);
  subject.place({
    width: 1200, height: 600, inset: { left: 0, bottom: 0 }, settings, phase: 'opening',
    progress: 0, orientation: subject.hero, reduced: false, paused: false, dt: 0, zoom: 1, bob: 0,
  });
  subject.pivot.updateMatrixWorld(true);
  for (const [i, item] of Object.values(high).entries()) {
    const copy = subject.model.children[0].children[i];
    const source = matrix(item).premultiply(item.mesh.matrixWorld);
    const actual = matrix({ mesh: copy, index: 0 }).premultiply(copy.matrixWorld);
    actual.elements.forEach((x, j) => near(x, source.elements[j], 2e-7));
    assert.equal(copy.material, item.mesh.material);
    if (copy.instanceColor) {
      const tint = new THREE.Color();
      item.mesh.getColorAt(item.index, tint);
      assert.equal(copy.instanceColor.getX(0), tint.r);
    }
  }
  subject.dispose();
  const shelf = isolate(high), move = movement(shelf, 1);
  const before = [0, 1, 2].map(i => shelf.picked['leaf' + i].copy.geometry.attributes.position.array.slice());
  move({ pose: new THREE.Quaternion(), dt: 1 / 60, progress: .041, phase: 'opening' });
  for (let i = 0; i < 3; i++) {
    const after = shelf.picked['leaf' + i].copy.geometry.attributes.position.array;
    assert.equal(after.every((n, k) => n === before[i][k]), i !== 1);
    near(after[1], before[i][1]);
  }
  near(flight(.108).lift, 0);
  assert.ok(flight(.316).lift > .033);
  near(flight(.316).approach, 0);
  near(flight(1).turn, 1);
  shelf.dispose();
});

test('the uncut chart closes at both poles and the full meridian, with attached water menisci', () => {
  const radii = [.03265953, .03063558, .03265953];
  const atlas = glands(.662911);
  assert.ok(atlas.accepted > 10000 && atlas.accepted < 15000);
  for (const v of [0, .14, .36, .87, 1]) {
    surface(1, v, radii).forEach((n, j) => near(n, surface(0, v, radii)[j], 1e-10));
  }
  const grid = skinGrid(radii, atlas), stride = 913;
  assert.ok(grid.position.every(Number.isFinite) && grid.normal.every(Number.isFinite));
  for (let j = 0; j <= 448; j++) {
    const i = j * stride;
    for (const field of [grid.position, grid.normal]) {
      near(v3().fromArray(field, i * 3).distanceTo(v3().fromArray(field, (i + stride - 1) * 3)), 0, 1e-8);
    }
  }
  for (const v of [0, 1]) {
    const p = skinPoint(grid, 0, v);
    for (const u of [.1, .23, .54, .88, 1]) near(p.distanceTo(skinPoint(grid, u, v)), 0, 1e-8);
  }
  assert.ok(skinPoint(grid, peelStart.u, peelStart.v).y > .025);
  assert.ok(drops[0].a >= 1 && drops[0].a <= 1.5);
  for (const [id, item] of drops.entries()) {
    const { geometry, center, east, up, step } = dewLens(grid, item, !id);
    const { position, shore, uv } = geometry.attributes;
    near(center.distanceTo(skinPoint(grid, item.u, item.v)), 0);
    near(v3().fromBufferAttribute(position, 0).sub(center).dot(up), .001 * item.h);
    assert.ok(step.x > .004 && step.y > .007);
    if (id === 0) {
      // Follow an axial ray through actual water normals at the crest.
      // The corresponding patch of peel should be modestly enlarged.
      for (const j of [4, 8, 12]) {
        const i = 101 * j + 25, eta = 1 / 1.333;
        const delta = v3().fromBufferAttribute(position, i).sub(center).multiplyScalar(1000);
        const n = v3().fromBufferAttribute(geometry.attributes.normal, i);
        const fromEye = up.clone().negate(), c = fromEye.dot(n);
        const ray = fromEye.multiplyScalar(eta).addScaledVector(n,
          -eta * c - Math.sqrt(1 - eta * eta * (1 - c * c)));
        const bed = delta.clone().addScaledVector(ray, shore.getY(i) / -ray.dot(up));
        const ratio = delta.dot(east) / bed.dot(east);
        assert.ok(ratio > 1.16 && ratio < 1.31);
      }
    }
    let count = 0;
    for (let i = 0; i < position.count; i++) {
      if (shore.getX(i) < .999) continue;
      const point = v3().fromBufferAttribute(position, i);
      const floor = skinPoint(grid, uv.getX(i), uv.getY(i));
      const inset = floor.sub(point).dot(up);
      near(inset, .000042, .000001);
      count++;
    }
    assert.ok(count >= 48);
    geometry.dispose();
  }
});

test('the rolled blades have an underside and the slanted cut meets the stalk all around', () => {
  const shelf = isolate(setup().high);
  for (let i = 0; i < 3; i++) {
    const { twist, relative } = shelf.picked['leaf' + i];
    const length = v3().setFromMatrixScale(relative).z;
    const leaf = blade(bladeGrid({ twist, order: i, length }));
    const { position, bladeFace } = leaf.attributes;
    assert.ok(bladeFace.array.includes(1) && bladeFace.array.includes(-1));
    assert.ok(position.array.every(Number.isFinite));
    const mid = 81, stride = 163;
    const at = row => v3().fromBufferAttribute(position, mid + stride * row).applyMatrix4(relative);
    near(at(0).distanceTo(at(80)), 0);
    near(at(10).distanceTo(at(70)), .000162, .00001);
    leaf.dispose();
  }
  const base = shelf.picked.twig.relative.elements[13], length = v3().setFromMatrixScale(shelf.picked.twig.relative).y;
  const shaft = stalk(base, length), face = cut(base, length);
  for (let i = 0; i <= 84; i++) {
    near(v3().fromBufferAttribute(shaft.attributes.position, 112 * 85 + i)
      .distanceTo(v3().fromBufferAttribute(face.attributes.position, i)), 0, 1e-8);
  }
  face.dispose();
  shaft.dispose();
  shelf.dispose();
});

test('macro blades start at the actual shelf triangles on both levels, without a second silhouette', () => {
  const { high, low } = setup();
  for (const level of [high, low]) for (let i = 0; i < 3; i++) {
    const { mesh } = level['leaf' + i];
    const positions = mesh.geometry.attributes.position.array;
    const columns = Math.round(1 / positions[5]), stride = columns + 1;
    const rows = positions.length / (3 * stride) - 1;
    const uv = new Float32Array((rows + 1) * stride * 2);
    for (let k = 0; k < uv.length / 2; k++) {
      uv[2 * k] = (k % stride) / columns;
      uv[2 * k + 1] = Math.floor(k / stride) / rows;
    }
    const folded = restingBlade({ uv }, { positions, columns });
    for (let j = 0; j < positions.length; j++) near(folded[j], positions[j]);
  }
});

test('a sudden turn excites the blades, pause holds the exact bend, and all motion decays', () => {
  const shelf = isolate(setup().high), move = movement(shelf, 0);
  const frame = { progress: 1, dt: 1 / 60, phase: 'inspect', pose: new THREE.Quaternion() };
  const leaves = [0, 1, 2].map(i => shelf.picked['leaf' + i].copy.geometry.attributes.position);
  const tips = () => leaves.map(a => a.getY(a.count - 1));
  assert.equal(move(frame), false);
  const still = tips();
  frame.pose.setFromAxisAngle(new THREE.Vector3(0, 1, 0), .33);
  assert.equal(move(frame), true);
  const bent = tips();
  assert.ok(bent.some((x, i) => Math.abs(x - still[i]) > .001));
  for (let j = 0; j < 30; j++) assert.equal(move({ ...frame, paused: true }), false);
  assert.deepEqual(tips(), bent);
  for (let j = 0; j < 132; j++) move(frame);
  assert.equal(move(frame), false);
  assert.deepEqual(tips(), still);
  frame.pose.identity();
  assert.equal(move({ ...frame, reduced: true }), false);
  assert.deepEqual(tips(), still);
  shelf.dispose();
});

test('leaf separation and landing produce two short, bounded PCM transients', () => {
  for (const landing of [false, true]) {
    const samples = rustle(44100, landing);
    assert.ok(samples.length < .4 * 44100);
    assert.equal(samples[0], 0);
    assert.ok(samples.some(x => Math.abs(x) > .005));
    assert.ok(samples.every(x => Math.abs(x) < .06));
    const clip = new DataView(contactClip(landing));
    assert.equal(clip.getUint32(24, true), 44100);
    assert.equal(clip.getUint32(40, true), samples.length * 2);
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { departmentVisit } from '../src/content/fr.js';
import { cellDepth, cellWidth, crateSize, rackCellAt, rackCratePose } from '../src/features/visit/carrot/layout.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { cabbageWidth, columns, halfCrate, positions } from '../src/features/visit/room/choux/layout.js';
import { cabbageEditors } from '../src/features/visit/room/choux/display.js';
import { crateShadows } from '../src/features/visit/room/choux/shelter.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' ≠ ' + b);
const [x, z, yaw] = room.stands.greens;
const stand = { x, z, yaw, id: 'greens', columns: columns.length, y: 0.68, slope: 0.35 };

test('the two permanent tiers fill nine columns with no gaps, duplicates or holiday floor row', () => {
  assert.equal(columns.length, 9);
  assert.equal(positions.length, 23);
  assert.equal(positions.filter((p) => p.half).length, 10);
  for (const key of ['id', 'productId']) assert.equal(new Set(positions.map((p) => p[key])).size, 23);
  const signs = positions.filter((p) => p.sign).map((p) => p.type);
  assert.equal(signs.length, 19);
  assert.deepEqual(new Set(signs), new Set(positions.map((p) => p.type)));
  near(halfCrate.depth * 2, crateSize.depth);
  near(halfCrate.width, crateSize.width);
  for (const { type } of positions) assert.ok(departmentVisit.vegetableTypes[type], type);
  // Every 40 × 30 cm footprint belongs to one and only one crate.
  for (let i = -4; i <= 4; i++) for (const j of [-3, -1, 1, 3]) {
    const coverage = positions.filter((p) => Math.abs(p.x - i * cellWidth) < crateSize.width / 2 &&
      Math.abs(p.z - j * cellDepth / 4) < (p.half ? halfCrate : crateSize).depth / 2);
    assert.equal(coverage.length, 1);
  }
  for (const rotated of [stand, { ...stand, yaw: Math.PI / 3 }]) {
    positions.forEach((p, i) => {
      const pose = rackCratePose(rotated, positions, { slot: i });
      assert.ok(pose.y > 0.5);
      near(rackCellAt(rotated, positions, pose.x, pose.z, p.half ? halfCrate : crateSize), i);
    });
  }
});

test('only tile-based runs rescale between the stand, column and take-away case', () => {
  for (const pitch of [0.58, 0.6, 0.624]) {
    const { stands, pillars, scale, takeAway } = roomPlan(pitch);
    const [cx, cz, , count] = stands.greens;
    const [, px, pz, radius] = pillars.find(([id]) => id === 'gift-column');
    near(cabbageWidth, 3.70);
    assert.equal(count, 9);
    near(stands.vegetables[0], cx);
    near(stands.potatoes[0] + 0.625, cx - cabbageWidth / 2 - 0.025);
    near(scale.x, cx - cabbageWidth / 2 - 0.407);
    near(px - cx - cabbageWidth / 2, pitch * 0.22);
    const { origin, cases, cut } = takeAway;
    near(origin.z - (cz + 0.625), 3.91 * pitch);
    near(origin.z - (pz + radius), 2.52 * pitch - 0.173);
    near(origin.x - px, pitch * .94);
    const corner = cases.find(c => c.id === 'emporter-angle-salades');
    assert.deepEqual(corner.to, [0, 0]);
    near(origin.x - corner.from[0] - px, .94 * pitch + cut);
    near(corner.from[1], cut);
  }
});

test('all visible stock stays attached to its crate through a swap, reload, rotation and reset', () => {
  const root = new THREE.Group();
  const stock = { textures: {} };
  const materials = Object.fromEntries('plastic lip base cream produce pack goods slate skin frame wrap'
    .split(' ').map((key) => [key, new THREE.MeshStandardMaterial({ vertexColors: true })]));
  materials.shade = crateShadows(stock, materials.skin);
  const editors = cabbageEditors(root, stand, new THREE.Group(), room.bounds, materials, materials, materials);
  const origins = new Set();
  for (const { productId } of positions) {
    const crate = root.getObjectByName(productId);
    const samples = new Set();
    crate.traverse((object) => {
      if (object.material !== materials.skin) return;
      const { binOrigin, cell } = object.geometry.attributes;
      assert.equal(cell.count, object.count);
      assert.equal(binOrigin.count, object.count);
      for (const tile of cell.array) assert.ok(Number.isInteger(tile) && tile >= 0 && tile < 42);
      samples.add(binOrigin.getX(0) + ':' + binOrigin.getY(0));
    });
    assert.equal(samples.size, 1, productId);
    origins.add([...samples][0]);
  }
  assert.equal(origins.size, positions.length);
  const records = {};
  for (const editor of editors) {
    assert.deepEqual(editor.floorCrates(), []);
    const slots = positions.filter((p) => editor.ids.includes(p.productId));
    const hit = root.getObjectByName(editor.ids[1]);
    const ray = new THREE.Ray(hit.position.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3(0, -1, 0));
    const swap = editor.destination(ray, 0, () => false, []);
    assert.ok(swap.swapping);
    editor.commit(swap.locations);
    const record = editor.record();
    assert.equal(record[editor.ids[0]].slot, slots[1].id);
    assert.equal(record[editor.ids[1]].slot, slots[0].id);
    Object.assign(records, record);
  }
  const saved = parseLayout(JSON.stringify({ ...defaultDecemberLayout(), crates: records }), true);
  for (const editor of editors) {
    editor.load(saved.crates);
    const moved = { ...stand, x: 2, z: 1, yaw: 0.72 };
    editor.setStandPose(moved);
    const slots = positions.filter((p) => editor.ids.includes(p.productId));
    const pose = rackCratePose(moved, slots, { slot: 1 });
    const node = root.getObjectByName(editor.ids[0]);
    near(node.position.x, pose.x);
    near(node.position.z, pose.z);
    editor.load({});
    assert.deepEqual(editor.record(), {});
    editor.dispose();
  }
});

test('both ends of the full choux display fit phone, portrait tablet and desktop views', () => {
  const camera = new THREE.PerspectiveCamera();
  const orbit = new OrbitControls(camera);
  const navigation = createCameraNavigation({ camera, orbit, views: roomViews(), showDepartment: true,
    bounds: room.bounds, fixtures: { location: () => null }, canWalk: () => true });
  for (const [width, height] of [[390, 844], [900, 1200], [1440, 1080], [1512, 720]]) {
    navigation.resize(width, height);
    navigation.setPose('free', 'choux', width);
    camera.updateMatrixWorld();
    for (const side of [-1, 1]) for (const y of [0.07, 0.84]) {
      const edge = new THREE.Vector3(x + side * cabbageWidth / 2, y, z + 0.625).project(camera);
      assert.ok(Math.abs(edge.x) < 1 && Math.abs(edge.y) < 1, width + ' × ' + height);
    }
  }
});

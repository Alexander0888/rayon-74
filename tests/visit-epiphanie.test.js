import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { decemberVisit, departmentVisit } from '../src/content/fr.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { overlapsFootprint } from '../src/features/visit/floorGeometry.js';
import { herbColumn, herbScale } from '../src/features/visit/groceries/layout.js';
import { mushroomStand, saladStand } from '../src/features/visit/salads/layout.js';
import { inRoom, room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { floorY } from '../src/features/visit/room/exotics/layout.js';
import { assembleCart } from '../src/features/visit/room/epiphanie/cart.js';
import { floorBaskets } from '../src/features/visit/room/epiphanie/layout.js';
import { marketBaskets } from '../src/features/visit/room/champignons/marketBaskets.js';
import { mushroomMaterials } from '../src/features/visit/room/champignons/surface.js';

const material = (options) => new THREE.MeshStandardMaterial(options);
const materials = (names) => Object.fromEntries(names.split(' ').map((name) => [name, material({ name })]));
const stock = { textures: {}, material, paint: color => material({ color }) };
const mushrooms = mushroomMaterials(stock, { print: new THREE.Texture(), skins: new THREE.Texture() });
const baskets = marketBaskets(mushrooms, materials('lip paper leaves produce film'), () => {});
const bakery = materials('pine oak iron brass frame glass ink weave kraft sack shadow foil film lid cork chocolate pearl reed crust');
const cart = assembleCart(bakery, room.gift.size);
const [sx, , sz] = room.gift.size;
const wagon = { id: 'gift-cart', w: 2.144 * sx, d: 1.126 * sz, height: 1.68, node: cart, pickSurfaces: true };
const near = (a, b) => assert.ok(Math.abs(a - b) < .00001, a + ' vs ' + b);

function instances(node, name) {
  const matrices = [];
  node.traverseVisible((part) => {
    if (!part.isInstancedMesh || part.geometry.name !== name) return;
    for (let i = 0; i < part.count; i++) {
      const matrix = new THREE.Matrix4();
      part.getMatrixAt(i, matrix);
      matrices.push(matrix);
    }
  });
  return matrices;
}

test('28 December end caps face the fruit aisle without moving the salads, herb column or scale', () => {
  for (const tile of [.58, .60, .624]) {
    const plan = roomPlan(tile);
    const rack = { ...mushroomStand, ...inRoom(mushroomStand, false, plan) };
    const [x, z] = plan.stands.vegetables;
    near(rack.x - rack.d / 2, x + 1.85 + .022);
    near(rack.z, z);
    near(rack.yaw, Math.PI / 2);
    const furniture = [rack, { ...wagon, ...plan.gift },
      ...baskets.map((item) => ({ ...item, ...plan.baskets[item.id] })),
      ...[saladStand, herbColumn, herbScale].map((f) =>
        ({ w: 2 * f.radius, d: 2 * f.radius, ...f, ...inRoom(f, false, plan) }))];
    for (let i = 0; i < furniture.length; i++) for (const b of furniture.slice(i + 1)) {
      const a = furniture[i];
      assert.ok(!overlapsFootprint(a, b), a.id + ' / ' + b.id);
    }
    assert.ok(plan.gift.z < rack.z - 3);
    assert.ok(plan.baskets['pumpkin-baskets'].z > plan.baskets['basket-morilles'].z);
    assert.ok(plan.baskets['gift-baskets'].x < plan.baskets['basket-bolets'].x);
  }
});

test('four individual baskets retain their labels, packs and leaflet texture in both detail levels', () => {
  assert.equal(baskets.length, 4);
  assert.equal(floorBaskets.find(({ id }) => id === 'pumpkin-baskets').r, .242);
  const counts = {
    'gift-baskets': { 'Sachet de cima di rapa': 6, 'Cima di rapa · 400 g': 3 },
    'pumpkin-baskets': { Potimarron: 17, 'Ardoise 11': 1 },
    'basket-morilles': { dry: 7, 'Étiquette 15': 7, 'Étiquette 16': 0 },
    'basket-bolets': { dry: 11, 'Étiquette 16': 11, 'Étiquette 15': 0 },
  };
  for (const { node, id } of baskets) {
    assert.ok(departmentVisit.fixtureTypes[id]);
    const lod = node.children.find(child => child.isLOD);
    for (const { object } of lod.levels) {
      for (const layer of lod.levels) layer.object.visible = layer.object === object;
      for (const [name, expected] of Object.entries(counts[id])) {
        assert.equal(instances(node, name).length, expected, id + ' / ' + name);
      }
      if (id !== 'gift-baskets') continue;
      const uv = object.children.find(mesh => mesh.geometry.name === 'Feuille de cima di rapa').geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        assert.ok(uv.getX(i) > .5 && uv.getX(i) < .75 && uv.getY(i) > 0 && uv.getY(i) < .25);
      }
    }
    lod.levels.forEach(({ object }, index) => { object.visible = index === 0; });
  }
});

test('each loaf has a bag and window, the two tiers of Prosecco rest on the correct wooden slats', () => {
  const bottles = instances(cart, 'Prosecco · verre');
  assert.equal(bottles.length, 9);
  for (const part of ['Ca’ di Rajo', 'Collerette', 'Prosecco · capsule']) {
    assert.deepEqual(instances(cart, part), bottles);
  }
  bottles.forEach((matrix, i) => {
    const [x, y, z] = matrix.elements.slice(12, 15);
    const upper = i >= 5;
    near(y, .864 + (upper ? .406 : .213));
    assert.ok(Math.abs(x - (upper ? -.141 : -.624)) + .046 < (upper ? .301 : .17));
    assert.ok(Math.abs(z - (upper ? -.255 : -.246)) + .046 < (upper ? .138 : .142));
    for (const b of bottles.slice(i + 1)) {
      assert.ok(Math.hypot(x - b.elements[12], z - b.elements[14]) > .093);
    }
  });
  const bags = instances(cart, 'Sachet kraft');
  assert.equal(bags.length, 16);
  assert.deepEqual(instances(cart, 'Fenêtre du sachet'), bags);
  assert.equal(instances(cart, 'Brioche dorée').length, 10 * 9);
  assert.equal(instances(cart, 'Pain paysan').length, 6);
  assert.equal(instances(cart, 'Galette des Rois').length, 14);
  assert.equal(instances(cart, 'Couronne dorée').length, 3);
});

test('all four wheel treads touch the tile with clearance between the two axles', () => {
  const wheels = cart.children.find(mesh => mesh.geometry?.isLatheGeometry ||
    mesh.geometry?.type === 'LatheGeometry');
  assert.equal(wheels.count, 4);
  const { position } = wheels.geometry.attributes;
  const point = new THREE.Vector3(), matrix = new THREE.Matrix4();
  const boxes = [];
  for (let i = 0; i < 4; i++) {
    const box = new THREE.Box3();
    wheels.getMatrixAt(i, matrix);
    for (let j = 0; j < position.count; j++) box.expandByPoint(point.fromBufferAttribute(position, j).applyMatrix4(matrix));
    near(box.min.y, floorY);
    near(box.max.y - box.min.y, box.max.x - box.min.x);
    assert.ok(boxes.every(other => !other.intersectsBox(box)));
    boxes.push(box);
  }
});

test('the display meshes stay within the editor limits, down to their feet and upper labels', () => {
  const point = new THREE.Vector3(), matrix = new THREE.Matrix4();
  for (const { id, w, d, node, height, radius } of [wagon, ...baskets]) {
    let bottom = Infinity, top = 0, x = 0, z = 0, r = 0;
    node.traverse((mesh) => {
      if (!mesh.isInstancedMesh || mesh.material === bakery.shadow) return;
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        for (let j = 0; j < positions.count; j++) {
          point.fromBufferAttribute(positions, j).applyMatrix4(matrix);
          bottom = Math.min(bottom, point.y);
          top = Math.max(top, point.y);
          x = Math.max(x, Math.abs(point.x));
          z = Math.max(z, Math.abs(point.z));
          r = Math.max(r, point.x * point.x + point.z * point.z);
        }
      }
    });
    near(bottom, floorY);
    assert.ok(x <= w / 2 && z <= d / 2 && top <= height, id + ' bounds');
    if (radius) assert.ok(Math.sqrt(r) <= radius, id + ' radius ' + Math.sqrt(r));
  }
});

test('a moved display keeps its own close-ups and stock after copying and resetting', () => {
  const root = new THREE.Group(), views = roomViews();
  const fixtures = [wagon, ...baskets].map((spec) => {
    const node = spec.node.clone();
    const pose = spec.id === wagon.id ? room.gift : room.baskets[spec.id];
    node.position.set(pose.x, 0, pose.z);
    node.rotation.y = pose.yaw;
    root.add(node);
    return { ...spec, node };
  });
  const editor = createFixtureEditor(root, fixtures, room.bounds, {});
  const camera = new THREE.PerspectiveCamera(), orbit = new OrbitControls(camera);
  const nav = createCameraNavigation({ camera, orbit, bounds: room.bounds, fixtures: editor, showDepartment: true,
    views, canWalk: editor.pathOpen });
  nav.resize(390, 844);
  for (const { id, node } of fixtures) {
    const keys = Object.keys(views).filter(key => views[key].fixture === id);
    assert.ok(keys.length);
    function relativePoses() {
      return keys.flatMap(key => {
        assert.ok(decemberVisit.views[key] && views[key].followYaw);
        nav.setPose('free', key, 390);
        return [node.worldToLocal(camera.position.clone()), node.worldToLocal(orbit.target.clone())];
      });
    }
    const start = relativePoses();
    const { x, z } = editor.location(id);
    const ray = new THREE.Ray(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0));
    assert.equal(editor.pick(ray)?.item.id, id);
    const pose = { x: 2, z: 5, yaw: Math.PI / 3 };
    editor.commit(id, pose);
    relativePoses().forEach((point, i) => assert.ok(point.distanceTo(start[i]) < 1e-6));
    const copy = editor.copyDestination(id, []);
    assert.ok(copy);
    editor.apply({ [id]: pose, 'copy-1': copy }, { 'copy-1': id });
    const clone = editor.entries.get('copy-1').node;
    for (const mesh of ['Sachet kraft', 'Prosecco · verre', 'Potimarron', 'dry', 'Sachet de cima di rapa']) {
      assert.deepEqual(instances(clone, mesh), instances(node, mesh));
    }
    editor.apply({});
    assert.equal(editor.entries.size, 5);
    near(editor.location(id).x, x);
    near(editor.location(id).z, z);
  }
  editor.dispose();
});

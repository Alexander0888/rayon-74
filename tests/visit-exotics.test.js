import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCart } from '../src/features/visit/cart.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { overlapsFootprint, worldOffset } from '../src/features/visit/floorGeometry.js';
import { roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { exoticCart } from '../src/features/visit/room/exotics/display.js';
import { bowls, boxes, cartSize, deck, floorY, foot, lift, profile, radius, rim, stem } from '../src/features/visit/room/exotics/layout.js';
import { piles } from '../src/features/visit/room/exotics/piles.js';
import { floorDetails } from '../src/features/visit/room/exotics/wicker.js';
import { Model, randomSource } from '../src/features/visit/model.js';
import { cartBaskets, pineapple } from '../src/features/visit/room/tropical/baskets.js';
import { baskets } from '../src/features/visit/room/tropical/layout.js';
import { tropicalMaterials } from '../src/features/visit/room/tropical/surface.js';

const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) <= tolerance, a + ' ≠ ' + b);
const m = Object.fromEntries(['oak', 'pine', 'wire', 'steel', 'iron', 'brass', 'dark', 'cream', 'sleeves',
  'plain', 'net', 'produce', 'mesh', 'film', 'sachet', 'ink', 'contact'].map(name => [name, new THREE.MeshStandardMaterial()]));
const cart = exoticCart(m, {});
cart.updateMatrixWorld(true);
const stock = {
  textures: {}, material: (props) => new THREE.MeshStandardMaterial(props),
  paint: (color) => new THREE.MeshStandardMaterial({ color }),
};
const tropical = tropicalMaterials(stock, { print: new THREE.Texture(), skins: new THREE.Texture() });
const plan = roomPlan();
const floor = cartBaskets(new THREE.Group(), plan.cart, tropical);
floorDetails(floor, m, m);

function batches(node, name) {
  const result = [];
  node.traverseVisible(child => {
    if (child.isInstancedMesh && child.geometry.name === name) result.push(child);
  });
  return result;
}
function count(node, name) {
  return batches(node, name).reduce((n, mesh) => n + mesh.count, 0);
}
function instance(mesh, i) {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(i, matrix);
  return matrix.premultiply(mesh.matrixWorld);
}

test('the low row faces the aisle and the high boxes back onto the pears at every tile pitch', () => {
  for (const size of [0.58, 0.60, 0.624]) {
    const room = roomPlan(size);
    const front = worldOffset(room.cart, bowls[0].x, bowls[0].z);
    const rear = worldOffset(room.cart, 0, -0.29);
    near(room.cart.yaw, Math.PI / 2);
    assert.ok(front.x > room.cart.x && front.z > room.fruit);
    assert.ok(rear.x < room.cart.x && rear.x > room.fruitEnd);
    assert.ok(room.cart.x - cartSize.d / 2 > room.fruitEnd);
    const fixtures = baskets.map(({ dx, dz, r }) => ({ ...worldOffset({ ...room.cart, yaw: 0 }, dx, dz), radius: r }));
    for (const [i, position] of fixtures.entries()) {
      assert.ok(!overlapsFootprint({ ...room.cart, ...cartSize }, position));
      for (const other of fixtures.slice(i + 1)) assert.ok(!overlapsFootprint(position, other));
    }
  }
});

test('all 19 bowls share one profile and exactly nine identical pedestals at both resolutions', () => {
  const levels = cart.children[0].children.find(o => o.isLOD).levels;
  assert.equal(levels.length, 2);
  assert.equal(bowls.length, 19);
  assert.equal(bowls.filter(b => b.crate).length, 7);
  for (const { object } of levels) {
    const cups = object.children.find(mesh => mesh.geometry.name === 'Corbeille en fil');
    const feet = object.children.find(mesh => mesh.geometry.name === 'Pied de corbeille');
    assert.equal(cups.count, bowls.length);
    assert.equal(feet.count, 9);
    let raised = 0;
    for (const [i, b] of bowls.entries()) {
      const cup = instance(cups, i);
      for (const [n, val] of [b.x, b.y, b.z].entries()) near(cup.elements[12 + n], val);
      near(cup.determinant(), 1);
      const base = b.crate ? deck + lift : deck;
      near(b.y, base + (b.raised ? stem : 0));
      if (b.raised) {
        const mount = instance(feet, raised++);
        near(mount.elements[12], b.x);
        near(mount.elements[13], base);
        near(mount.elements[14], b.z);
        near(mount.determinant(), 1);
      }
      if (b.crate) {
        const width = b.raised ? 0.069 : foot;
        // Mangosteens straddle the seam between the two boxes. Sample
        // the actual bearing ring, including the 2 mm gaps between slats.
        let supported = 0;
        for (let j = 0; j < 72; j++) {
          const a = j * Math.PI / 36;
          const x = b.x + width * Math.sin(a), z = b.z + width * Math.cos(a);
          const onBox = boxes.some(center => Math.abs(x - center) <= 0.344);
          const onSlat = [-2, -1, 0, 1, 2].some(k => Math.abs(z + 0.29 - k * 0.084) <= 0.041);
          if (onBox && onSlat) supported++;
        }
        assert.ok(supported >= 64, b.type + ' supports ' + supported);
      }
      for (const other of bowls.slice(i + 1)) {
        // The widest common section is at the lip of the lower bowl.
        const rise = Math.abs(b.y - other.y);
        if (rise >= rim) continue;
        const t = Math.acos(Math.min(1, rise / (rim - profile(0)[1]))) * 2 / Math.PI;
        const clearance = Math.hypot(b.x - other.x, b.z - other.z) - radius - profile(t)[0];
        assert.ok(clearance > 0.004, b.type + ' / ' + other.type);
      }
    }
  }
});

test('fruit, clips and both detail levels stay finite, grounded and inside the editor bounds', () => {
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  const bounds = new THREE.Box3();
  let contacts = 0, printed = 0;
  cart.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    assert.ok(mesh.material.isMaterial);
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    for (const attr of Object.values(mesh.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite), mesh.geometry.name);
    if (mesh.material === m.ink) {
      const cells = mesh.geometry.getAttribute('cell');
      assert.equal(cells.count, mesh.count);
      for (const tile of cells.array) if (tile === 20) printed++;
    }
    const p = mesh.geometry.getAttribute('position');
    for (let i = 0; i < mesh.count; i++) {
      matrix.copy(instance(mesh, i));
      let bottom = Infinity;
      for (let j = 0; j < p.count; j++) {
        point.fromBufferAttribute(p, j).applyMatrix4(matrix);
        bounds.expandByPoint(point);
        bottom = Math.min(bottom, point.y);
      }
      if (Math.abs(bottom - floorY) < 1e-5) contacts++;
      if (mesh.material === m.produce) {
        const bowl = bowls.find(b => b.type === mesh.geometry.name);
        assert.ok(bottom >= bowl.y - 0.001, bowl.type);
      }
    }
  });
  assert.equal(printed, 2 * piles.kiwano.length);
  assert.equal(contacts, 4);
  near(bounds.min.y, floorY);
  assert.ok(bounds.max.y < cartSize.height);
  for (const p of [bounds.min, bounds.max]) {
    assert.ok(Math.abs(p.x) <= cartSize.w / 2 && Math.abs(p.z) <= cartSize.d / 2);
  }
  for (const { type } of bowls) {
    assert.equal(count(cart, type), piles[type].length);
    assert.ok(piles[type].length >= 4);
  }
  assert.equal(count(cart, 'Ananas'), 0);
});

test('exactly three free-standing wicker baskets carry packed avocado, seven pineapples and litchi trays', () => {
  assert.deepEqual(floor.map(b => b.id), ['basket-avocado', 'basket-pineapple', 'basket-small-pineapple']);
  for (const [i, { node, height }] of floor.entries()) {
    node.updateWorldMatrix(true, true);
    assert.equal(batches(node, 'Brin de saule').length, 1);
    const [lining] = batches(node, 'Doublure en osier');
    lining.geometry.computeBoundingBox();
    near(lining.geometry.boundingBox.min.y, floorY);
    const contents = node.getObjectByName(baskets[i].type);
    const name = ['Film • baby', 'Ananas', 'litchiPack'][i];
    const [packs] = batches(contents, name);
    assert.equal(packs.count, [18, 7, 22][i]);
    const point = new THREE.Vector3(), pos = packs.geometry.attributes.position;
    for (let j = 0; j < packs.count; j++) {
      const transform = instance(packs, j);
      let low = Infinity;
      for (let k = 0; k < pos.count; k++) {
        point.fromBufferAttribute(pos, k).applyMatrix4(transform);
        low = Math.min(low, point.y);
        assert.ok(point.y < height);
        if (point.y < baskets[i].h) {
          const v = point.y / baskets[i].h;
          const inner = baskets[i].r * 0.942 * (0.644 + 0.28 * v + 0.076 * v ** 10) - 0.008;
          assert.ok(Math.hypot(point.x - node.position.x, point.z - node.position.z) <= inner + 0.001, name);
        }
      }
      const pitch = [0.0577, 0, 0.0595][i];
      near(low, contents.position.y + Math.floor(j / [4, 7, 5][i]) * pitch, 0.0005);
    }
  }
});

test('every variety and the lemongrass have a slate, including the two recovered tickets', () => {
  const cells = [];
  cart.traverseVisible(mesh => {
    if (mesh.material === m.ink && mesh.geometry.type === 'PlaneGeometry') {
      cells.push(...mesh.geometry.getAttribute('cell').array);
    }
  });
  const prices = cells.filter(i => i < 20 || i === 28 || i === 29);
  assert.deepEqual(prices.sort((a, b) => a - b), [
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 28, 29,
  ]);
});

test('the five lemongrass sachets enclose three narrow stems apiece on the deck', () => {
  const [sticks] = batches(cart, 'Tige de citronnelle');
  const [film] = batches(cart, 'Film • citronnelle');
  const [labels] = batches(cart, 'Étiquette • citronnelle');
  assert.equal(sticks.count, 15);
  assert.equal(film.count, 5);
  assert.equal(labels.count, 5);
  assert.equal(film.material, m.sachet);
  const p = new THREE.Vector3();
  for (let i = 0; i < film.count; i++) {
    const transform = instance(film, i);
    const inverse = transform.clone().invert();
    const filmBox = new THREE.Box3();
    const surface = film.geometry.attributes.position;
    for (let j = 0; j < surface.count; j++) filmBox.expandByPoint(p.fromBufferAttribute(surface, j).applyMatrix4(transform));
    near(filmBox.min.y, deck + (i === 4 ? 0.012 : 0), 0.0005);
    assert.equal(labels.geometry.attributes.cell.getX(i), 23);
    for (let j = 0; j < 3; j++) {
      const local = inverse.clone().multiply(instance(sticks, i * 3 + j));
      const stemBox = new THREE.Box3(), vertices = sticks.geometry.attributes.position;
      for (let k = 0; k < vertices.count; k++) stemBox.expandByPoint(p.fromBufferAttribute(vertices, k).applyMatrix4(local));
      const dimensions = stemBox.getSize(new THREE.Vector3());
      assert.ok(dimensions.z < 0.011 && dimensions.y < 0.216);
      assert.ok(stemBox.min.y > -0.114 && stemBox.max.y < 0.114);
      assert.ok(stemBox.min.x > -0.018 && stemBox.max.x < 0.018);
      assert.ok(stemBox.min.z > -0.0062 && stemBox.max.z < 0.0062);
    }
  }
});

test('the tropical viewer can still request a single pineapple with or without its tag', () => {
  for (const label of [true, false]) {
    const model = new Model();
    pineapple(model, tropical, randomSource(17618), label);
    const single = model.finish('Ananas');
    assert.equal(count(single, 'Ananas'), 1);
    assert.equal(count(single, 'Cœur de la couronne'), 1);
    assert.equal(count(single, 'Feuille d’ananas'), 33);
    assert.equal(single.children.some(mesh => mesh.material === tropical.pineappleTag), label);
  }
});

test('each pineapple has one central crown above its shoulders at both detail levels', () => {
  const basket = floor[1].node;
  basket.updateWorldMatrix(true, true);
  const group = basket.getObjectByName('pineapple');
  const lod = group.children.find(o => o.isLOD);
  const p = new THREE.Vector3();
  for (const { object } of lod.levels) {
    const meshes = name => object.children.filter(o => o.geometry.name === name);
    const [rinds] = meshes('Ananas'), [cores] = meshes('Cœur de la couronne');
    assert.equal(rinds.count, 7);
    assert.equal(cores.count, rinds.count);
    const bodies = [];
    for (let i = 0; i < rinds.count; i++) {
      const transform = instance(rinds, i);
      const size = transform.getMaxScaleOnAxis();
      const vertices = rinds.geometry.attributes.position;
      let radius = 0, height = 0, bottom = Infinity;
      for (let j = 0; j < vertices.count; j++) {
        p.fromBufferAttribute(vertices, j);
        radius = Math.max(radius, Math.hypot(p.x, p.z));
        height = Math.max(height, p.y);
        bottom = Math.min(bottom, p.applyMatrix4(transform).y);
      }
      assert.ok(2 * radius * size < 0.13 && height * size < 0.167);
      near(bottom, group.position.y, 0.0002);
      const inverse = transform.clone().invert();
      const base = new THREE.Vector3().setFromMatrixPosition(instance(cores, i)).applyMatrix4(inverse);
      near(base.y, height);
      near(Math.hypot(base.x, base.z), 0);
      bodies.push({ inverse, height, leaves: 0 });
    }
    for (const mesh of meshes('Feuille d’ananas')) {
      for (let j = 0; j < mesh.count; j++) {
        const leaf = instance(mesh, j);
        const origin = new THREE.Vector3().setFromMatrixPosition(leaf);
        const body = bodies.find(({ inverse, height }) => {
          p.copy(origin).applyMatrix4(inverse);
          return p.y > height && p.y < height + 0.027 && Math.hypot(p.x, p.z) < 0.009;
        });
        assert.ok(body, 'leaf missing central stem');
        const local = body.inverse.clone().multiply(leaf);
        const vertices = mesh.geometry.attributes.position;
        for (let k = 0; k < vertices.count; k++) {
          p.fromBufferAttribute(vertices, k).applyMatrix4(local);
          assert.ok(p.y > body.height, 'blade enters the rind');
        }
        body.leaves++;
      }
    }
    for (const b of bodies) assert.equal(b.leaves, 33);
  }
});

test('both floor price signs and their clips stay inside the basket radius at every angle', () => {
  for (const fixture of floor.slice(1)) {
    const { id, node, radius } = fixture;
    const details = node.getObjectByName('Pied et pince de la corbeille');
    node.updateWorldMatrix(true, true);
    const inverse = node.matrixWorld.clone().invert();
    const point = new THREE.Vector3();
    const checked = new Set();
    details.traverse((mesh) => {
      if (!mesh.isInstancedMesh || mesh.material === m.contact) return;
      checked.add(mesh.material);
      const vertices = mesh.geometry.attributes.position;
      for (let i = 0; i < mesh.count; i++) {
        const local = instance(mesh, i).premultiply(inverse);
        for (let k = 0; k < vertices.count; k++) {
          point.fromBufferAttribute(vertices, k).applyMatrix4(local);
          assert.ok(Math.hypot(point.x, point.z) <= radius - 0.001, id + ' price sign exceeds the safe radius');
        }
      }
    });
    assert.deepEqual(checked, new Set([m.iron, m.dark, m.ink]));
  }
});

test('the cart moves and copies as a unit, leaving the three basket fixtures and November HUD intact', () => {
  const root = new THREE.Group();
  const node = cart.clone();
  node.position.set(plan.cart.x, 0, plan.cart.z);
  node.rotation.y = plan.cart.yaw;
  root.add(node);
  const spec = { id: 'charrette', node, ...cartSize };
  const fixtures = floor.map(b => ({ ...b, node: b.node.clone() }));
  const editor = createFixtureEditor(root, [spec, ...fixtures], plan.bounds, {});
  const before = fixtures.map(({ node }) => node.position.clone());
  const pose = editor.rotate('charrette', Math.PI, []);
  assert.ok(pose);
  editor.commit('charrette', pose);
  const copy = editor.copyDestination('charrette', []);
  assert.ok(copy);
  editor.apply({ charrette: pose, 'copy-1': copy }, { 'copy-1': 'charrette' });
  const duplicate = editor.entries.get('copy-1').node;
  assert.equal(count(duplicate, 'Corbeille en fil'), 19);
  assert.equal(count(duplicate, 'Pied de corbeille'), 9);
  assert.equal(count(duplicate, 'Ananas'), 0);
  assert.equal(editor.entries.get('copy-1').hudHost, false);
  assert.deepEqual(fixtures.map(({ node }) => node.position), before);
  assert.ok(roomViews().corbeilles.followYaw);
  assert.equal(roomViews().litchisEnBarquettes.fixture, 'basket-small-pineapple');
  editor.apply({});
  assert.ok(!editor.entries.has('copy-1'));
  assert.deepEqual(editor.location('charrette'), plan.cart);
  editor.dispose();

  const legacy = createCart(new Proxy({}, { get: () => m.plain }));
  assert.deepEqual(legacy.userData.hudTargets.map(t => t.id), ['avocado', 'pineapple', 'yellowDragon']);
  assert.ok(legacy.getObjectByName('Panières au sol'));
  assert.equal(count(legacy, 'Corbeille en fil'), 0);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { departmentVisit } from '../src/content/fr.js';
import { Model, randomSource } from '../src/features/visit/model.js';
import { makeRack } from '../src/features/visit/carrot/fixtures.js';
import { islandRolls } from '../src/features/visit/equipment/layout.js';
import { room } from '../src/features/visit/room/plan.js';
import { cartBaskets } from '../src/features/visit/room/tropical/baskets.js';
import { bananaPack } from '../src/features/visit/room/tropical/bananas.js';
import { fillTropical } from '../src/features/visit/room/tropical/display.js';
import { mats, positions, split } from '../src/features/visit/room/tropical/layout.js';
import { artwork, tropicalMaterials } from '../src/features/visit/room/tropical/surface.js';

const stock = {
  textures: {},
  material: (props) => new THREE.MeshStandardMaterial(props),
  paint: (color) => new THREE.MeshStandardMaterial({ color }),
};
const m = tropicalMaterials(stock, { print: new THREE.Texture(), skins: new THREE.Texture() });
const root = new THREE.Group();
const [x, z, yaw, columns] = room.stands.tropical;
const stand = { id: 'tropical', x, z, yaw, columns, w: columns * 0.4 + 0.1, d: 1.25,
  y: 0.68, slope: 0.35, dispensers: islandRolls.tropical };
const { group, proxy } = makeRack(stock, new THREE.Texture(), { ...stand, x: 0, z: 0, yaw: 0 });
const editors = fillTropical(root, group, stand, proxy, room.bounds, m, {
  base: m.charcoal,
  plastic: m.charcoal,
  lip: m.frame,
});
const baskets = cartBaskets(root, room.cart, m);
const boxes = positions.map((p) => root.getObjectByName(p.productId));
const crate = (type) => boxes[positions.findIndex((p) => p.type === type)];
const pads = mats.map((p) => group.getObjectByName(p.type + '-support'));

function named(node, name) {
  const matches = [];
  node.traverseVisible((mesh) => {
    if (mesh.isInstancedMesh && mesh.geometry.name === name) matches.push(mesh);
  });
  return matches;
}
const count = (node, name) => named(node, name).reduce((n, mesh) => n + mesh.count, 0);

test('24 December fruit display fills the entire slope from the cart to the scale', () => {
  assert.deepEqual(
    positions.map((p) => p.type),
    [
      'tropicalAvocado',
      'duo',
      'hass',
      'hass',
      'manga',
      'premium',
      'xl',
      'xl',
      'physalis',
      'grenade',
      'mango',
      'charentais',
      'litchi',
      'redPack',
      'redKiwi',
      'greenKiwi',
      'gold',
      'mini',
      'plantain',
      'wrapped',
    ],
  );
  assert.deepEqual(
    positions.filter((p) => p.half).map((p) => p.type),
    ['physalis', 'grenade', 'mini', 'plantain'],
  );
  assert.equal(new Set(positions.map((p) => p.productId)).size, 20);
  assert.equal(new Set(positions.map((p) => p.id)).size, 20);
  for (const [i, p] of positions.entries()) {
    assert.ok(departmentVisit.crateTypes[p.type]);
    assert.equal(boxes[i].name, p.productId);
    const signs = named(boxes[i], p.type).filter((mesh) => mesh.material === m.print);
    assert.equal(signs.length, Number(p.sign && p.type !== 'greenKiwi'));
  }
  assert.equal(count(crate('duo'), 'Film • duo'), 16);
  assert.equal(count(crate('physalis'), 'Gobelet kraft'), 6);
  assert.equal(count(crate('mini'), 'miniPack'), 6);
  assert.equal(count(crate('plantain'), 'Banane plantain'), 11);
  assert.equal(count(group, 'Dévidoir en acier plié'), 1);
  const [bag] = named(group, 'Sachet · split');
  const tips = new Set();
  const film = bag.geometry.attributes.position;
  for (let i = 0; i < film.count; i++) {
    if (film.getY(i) < -.05) tips.add(Math.sign(film.getX(i)));
  }
  assert.deepEqual(tips, new Set([-1, 1]));
  assert.equal(count(group, 'mures'), 0);
  assert.equal(group.getObjectByName('Ardoise'), undefined);
  assert.deepEqual(
    baskets.map((b) => b.type),
    ['basket-avocadoBag', 'basket-pineapple', 'basket-litchiPack'],
  );
  assert.equal(count(baskets[1].node, 'Ananas'), 7);
  assert.equal(count(root, 'Ananas'), 7);
  assert.ok(count(baskets[0].node, 'Étiquette • baby') > 0);
  assert.ok(count(baskets[2].node, 'Étiquette • litchiPack') > 0);
  for (const [i, a] of baskets.entries())
    for (const b of baskets.slice(i + 1)) {
      assert.ok(a.node.position.distanceTo(b.node.position) > a.radius + b.radius);
    }
});

test('full and half crates can be picked, swapped, rotated and restored independently', () => {
  for (const [i, editor] of editors.entries()) {
    assert.equal(editor.ids.length, i ? 4 : 16);
    const [a, b] = editor.ids;
    const target = root.getObjectByName(b);
    const ray = new THREE.Ray(
      target.position.clone().add(new THREE.Vector3(0, 1, 0)),
      new THREE.Vector3(0, -1, 0),
    );
    assert.deepEqual(editor.pick(ray).item, editor.itemById(b));
    assert.equal(editors[1 - i].pick(ray), null);
    const swap = editor.destination(ray, 0, () => false, []);
    assert.ok(swap.swapping);
    editor.commit(swap.locations);
    editor.commit(editor.rotate(0, 1, []));
    assert.equal(editor.record()[a].slot, positions.find((p) => p.productId === b).id);
    assert.equal(editor.record()[a].yaw, Math.PI);
    assert.deepEqual(editors[1 - i].record(), {});
    const saved = editor.record();
    editor.load({});
    assert.deepEqual(editor.record(), {});
    editor.load(saved);
    assert.deepEqual(editor.record(), saved);
    editor.load({});
  }
});

test('each mat has varied hands and stays on its own side at both detail levels', () => {
  assert.equal(mats[0].width, mats[1].width);
  assert.ok(Math.abs(mats[0].x + mats[0].width / 2 - split) < 1e-12);
  assert.ok(Math.abs(mats[1].x - mats[1].width / 2 - split) < 1e-12);
  group.updateMatrixWorld(true);
  for (const [side, pad] of pads.entries()) {
    const hands = pad.getObjectByName(mats[side].type);
    assert.equal(count(hands, side ? 'Étiquette bleue' : 'Étiquette bio'), 20);
    assert.equal(count(hands, side ? 'Étiquette bio' : 'Étiquette bleue'), 0);
    assert.equal(count(hands, 'Protection de la couronne'), side ? 40 : 0);
    const levels = hands.children.find((o) => o.isLOD).levels;
    for (const { object } of levels) {
      const shapes = new Set(),
        sizes = new Set(),
        bounds = new THREE.Box3();
      const p = new THREE.Vector3(),
        matrix = new THREE.Matrix4();
      for (const mesh of object.children) {
        const {
          name,
          attributes: { position, uv },
        } = mesh.geometry;
        if (name.startsWith('Bananes • ')) {
          shapes.add(position);
          sizes.add(Number(name.split(' ').at(-1)));
        }
        if (mesh.material === m.print) {
          const marks = new Map();
          for (let j = 0; j < uv.count; j++) {
            const tile = Math.floor(uv.getX(j) * 4) + 4 * Math.floor((1 - uv.getY(j)) * 10);
            if (!marks.has(tile)) marks.set(tile, []);
            marks.get(tile).push(position.getZ(j));
          }
          assert.equal(marks.has(artwork.organic), !side);
          assert.ok(marks.has(artwork.chiquita) || marks.has(artwork.snack));
          if (!side) {
            const mean = (tile) => marks.get(tile).reduce((a, b) => a + b, 0) / marks.get(tile).length;
            assert.ok(mean(artwork.organic) < mean(artwork.chiquita));
          }
        }
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          matrix.premultiply(mesh.matrixWorld);
          for (let j = 0; j < position.count; j++)
            bounds.expandByPoint(p.fromBufferAttribute(position, j).applyMatrix4(matrix));
        }
      }
      assert.ok(shapes.size >= 10);
      assert.deepEqual([...sizes].sort(), [5, 6, 7, 8, 9]);
      assert.ok(bounds.min.x >= split + (side ? 0 : -mats[side].width));
      assert.ok(bounds.max.x <= split + (side ? mats[side].width : 0));
      assert.ok(bounds.max.x - bounds.min.x > 0.58);
      assert.ok(bounds.max.z - bounds.min.z > 1);
    }
  }
});

test('both banana boards, their prices and the foam clear their backing from the far aisle', () => {
  group.updateMatrixWorld(true);
  for (const [side, pad] of pads.entries()) {
    for (const [name, material] of [['blue', m.blue], [mats[side].type, m.charcoal], ['Mousse bleue', m.blue]]) {
      const [print] = named(pad, name);
      const backing = pad.children.find(mesh => mesh.material === material);
      const matrix = new THREE.Matrix4();
      print.getMatrixAt(0, matrix);
      matrix.premultiply(print.matrixWorld);
      print.geometry.computeBoundingBox();
      const point = print.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(matrix);
      const normal = new THREE.Vector3().fromBufferAttribute(print.geometry.attributes.normal, 0)
        .transformDirection(matrix);
      const [hit] = new THREE.Raycaster(point, normal.negate()).intersectObject(backing, false);
      assert.ok(hit && hit.distance >= .00075 && hit.distance < .001, name);
    }
  }
});

test('all loose banana hands rest on the foam across multiple fingers at both viewing distances', () => {
  group.updateMatrixWorld(true);
  const p = new THREE.Vector3(),
    transform = new THREE.Matrix4();
  for (const [side, pad] of pads.entries()) {
    const [foam] = named(pad, 'Mousse bleue');
    const map = foam.material.map;
    assert.equal(map, stock.textures['tropical-foam-' + mats[side].type]);
    assert.ok(map.image.data.some((value) => value < 110));
    assert.ok(map.image.data.some((value, i) => i % 4 === 0 && value === 255));
    foam.geometry.computeBoundingBox();
    const surface = foam.geometry.boundingBox;
    const fromWorld = new THREE.Matrix4();
    foam.getMatrixAt(0, fromWorld);
    fromWorld.premultiply(foam.matrixWorld).invert();
    const hands = pad.getObjectByName(mats[side].type);
    for (const { object } of hands.children.find((o) => o.isLOD).levels) {
      let count = 0;
      for (const mesh of object.children) {
        if (!mesh.geometry.name.startsWith('Bananes • ')) continue;
        const { position } = mesh.geometry.attributes;
        for (let i = 0; i < mesh.count; i++) {
          count++;
          mesh.getMatrixAt(i, transform);
          transform.premultiply(mesh.matrixWorld).premultiply(fromWorld);
          const support = new THREE.Box3();
          for (let k = 0; k < position.count; k++) {
            p.fromBufferAttribute(position, k).applyMatrix4(transform);
            if (p.x < surface.min.x || p.x > surface.max.x || p.z < surface.min.z || p.z > surface.max.z)
              continue;
            if (p.y <= surface.max.y + 0.003) support.expandByPoint(p);
          }
          // The foam can give slightly. A single low tip is not a stable contact.
          const gap = support.min.y - surface.max.y;
          assert.ok(gap >= -0.002 && gap <= 0.0001, 'clearance in mm ' + gap * 1000);
          assert.ok(support.max.x - support.min.x > 0.05);
          assert.ok(support.max.z - support.min.z > 0.035);
        }
      }
      assert.equal(count, 20);
    }
  }
});

// Intersect the actual indexed triangles with a plane across the hand.
// The strip must follow the curve from the cut to the tips, even where
// the hand is substantially narrower than its overall bounding box.
function section(geometry, z) {
  const box = new THREE.Box2(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  const {
    index,
    attributes: { position },
  } = geometry;
  for (let k = 0; k < index.count; k++) {
    a.fromBufferAttribute(position, index.getX(k));
    b.fromBufferAttribute(position, index.getX(k % 3 === 2 ? k - 2 : k + 1));
    if (Math.min(a.z, b.z) < z && z < Math.max(a.z, b.z)) {
      a.lerp(b, (z - a.z) / (b.z - a.z));
      box.expandByPoint(new THREE.Vector2(a.x, a.y));
    }
  }
  return box;
}

test('the weighed packs are wrapped against the peel along the bend of four different hands', () => {
  const wrapped = crate('wrapped');
  assert.equal(count(wrapped, 'Film ajusté'), 7);
  assert.equal(count(wrapped, 'Étiquette de pesée'), 7);
  assert.equal(count(wrapped, 'Film étirable'), 0);
  const shapes = new Set();
  for (let i = 0; i < 4; i++) {
    const pack = new Model();
    bananaPack(pack, m, randomSource(3), 'wrapped', false, i);
    const node = pack.finish('packet');
    const peel = named(node, 'Bananes sous film')[0];
    const film = named(node, 'Film ajusté')[0];
    assert.deepEqual(peel.instanceMatrix.array, film.instanceMatrix.array);
    shapes.add(film.geometry);
    assert.ok(film.material.transparent && !film.material.depthWrite);
    const skin = film.geometry.attributes.position;
    const cuts = [...new Set(Array.from({ length: skin.count }, (_, j) => skin.getZ(j)))];
    for (const z of cuts.slice(6, -6)) {
      const fruit = section(peel.geometry, z);
      const wrap = new THREE.Box2();
      for (let j = 0; j < skin.count; j++)
        if (skin.getZ(j) === z) wrap.expandByPoint(new THREE.Vector2(skin.getX(j), skin.getY(j)));
      for (const axis of ['x', 'y']) {
        for (const gap of [wrap.max[axis] - fruit.max[axis], fruit.min[axis] - wrap.min[axis]]) {
          assert.ok(gap < 0.001 && gap > -0.005, 'film gap in mm ' + 1000 * gap);
        }
      }
    }
  }
  assert.equal(shapes.size, 4);
});

test('Kiwi Passion has individual folded cartons, four fruit per carton and a row on edge', () => {
  const box = crate('redPack');
  assert.equal(count(box, 'Kiwi Passion'), 24);
  assert.equal(count(box, 'Carton découpé'), 24);
  assert.equal(count(box, 'redKiwi'), 4 * 24);
  const [cartons] = named(box, 'Kiwi Passion');
  const matrix = new THREE.Matrix4(),
    center = new THREE.Vector3();
  const locations = new Set();
  let sideways = 0;
  for (let i = 0; i < cartons.count; i++) {
    cartons.getMatrixAt(i, matrix);
    center.setFromMatrixPosition(matrix);
    locations.add(center.toArray().join(','));
    if (Math.abs(matrix.elements[5]) < 0.1) {
      assert.ok(center.x > 0.15);
      sideways++;
    }
  }
  assert.equal(sideways, 4);
  assert.equal(locations.size, 24);
  cartons.geometry.computeBoundingBox();
  const size = cartons.geometry.boundingBox.getSize(new THREE.Vector3());
  assert.ok(size.x > 0.12 && size.y > 0.055 && size.z > 0.09);
});

test('near and far models use finite coordinates and local contact shadows', () => {
  const seen = new Set();
  for (const node of [root, group])
    node.traverse((mesh) => {
      if (!mesh.isInstancedMesh) return;
      assert.ok(mesh.material.isMaterial, mesh.geometry.name);
      if (mesh.material === m.produce || mesh.material === m.flesh)
        assert.equal(mesh.geometry.attributes.binOrigin.count, mesh.count);
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
      for (const attr of Object.values(mesh.geometry.attributes)) {
        if (!seen.has(attr)) assert.ok(attr.array.every(Number.isFinite), mesh.geometry.name);
        seen.add(attr);
      }
    });
  for (const key of ['tropical-crates', 'tropical-beds'])
    assert.ok(stock.textures[key].image.data.some((h) => h > 100));
  for (const node of [...boxes, ...pads.map((pad, i) => pad.getObjectByName(mats[i].type))]) {
    const [near, far] = node.children
      .find((o) => o.isLOD)
      .levels.map(({ object }) => object.children.reduce((sum, o) => sum + o.count * o.geometry.index.count, 0));
    assert.ok(far < near * 0.65, node.name);
  }
});

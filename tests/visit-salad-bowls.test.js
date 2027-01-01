import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { pieceTemplate, stockMeshes } from '../src/features/visit/groceries/stockMeshes.js';
import {
  bowlSize,
  insideRadius,
  lidClearance,
  stackHeight,
} from '../src/features/visit/room/saladBowls/dimensions.js';
import { releaseBowls } from '../src/features/visit/room/saladBowls/packaging.js';
import { saladRecipe, saladVariants, variantOf } from '../src/features/visit/room/saladBowls/recipes.js';
import { createSaladShelf, findSalad } from '../src/features/visit/room/saladBowls/shelf.js';

const shelf = createSaladShelf(),
  { templates, sizesByType } = shelf;
const examples = Object.entries(saladVariants).flatMap(([type, variants]) =>
  variants.map((variant) => ({
    type,
    variant,
    id: 'takeaway-' + type + '-00' + (variant + 1),
  })),
);
const foodBatch = (model) => Array.from(model.batches.values()).find((batch) => batch.parts[0] === 'food');
test.after(() => shelf.dispose());

test('ingredient counts, cut orientation and reproducible poses independent of slot or render index', () => {
  const halves = new Set();
  for (const piece of examples) {
    const recipe = saladRecipe(piece);
    const group = (kind) => recipe.items.filter((item) => item.kind === kind);
    assert.equal(group('egg').length, 2);
    assert.ok(group('egg').every((item) => item.cutUp));
    if (piece.type === 'bianca') {
      const tomatoes = group('cherry');
      halves.add(tomatoes.length);
      assert.ok(tomatoes.filter((item) => !item.cutUp).length >= 2);
      assert.ok(tomatoes.filter((item) => item.cutUp).length >= 4);
      assert.equal(group('mozzarella').length, 9);
      for (const kind of ['lettuce', 'radicchio', 'rib'])
        assert.ok(recipe.leaves.some((leaf) => leaf.kind === kind));
    } else {
      assert.equal(group('lardon').length, 36);
      assert.ok(group('lardon').every((item) => item.size[2] < 0.022));
      assert.equal(group('walnut').length, [11, 13, 10][piece.variant]);
      assert.ok(recipe.leaves.every((leaf) => leaf.kind === 'rosette' && leaf.blades >= 3));
    }
    for (const [i, item] of recipe.items.entries()) {
      // References always point down the pile and terminate at a leaf.
      if (item.support !== undefined)
        assert.ok(Number.isInteger(item.support) && item.support >= -1 && item.support < i);
    }
    for (const item of [...recipe.items, ...recipe.leaves]) {
      assert.ok([...item.position, ...item.rotation, ...item.size, item.seed].every(Number.isFinite));
      assert.ok(item.size.every((n) => n > 0));
    }
    const saved = JSON.parse(JSON.stringify({ ...piece, slot: 33, layer: 5 }));
    assert.deepEqual(saladRecipe(saved), recipe);
    const byId = variantOf({ type: piece.type, id: piece.id });
    assert.equal(variantOf({ ...saved, variant: undefined }), byId);
    assert.equal(
      findSalad([...examples].reverse(), piece.id).index,
      examples.length - 1 - examples.indexOf(piece),
    );
    assert.equal(findSalad(examples, piece.id).variant, piece.variant);
  }
  assert.deepEqual([...halves].sort(), [6, 7]);
  assert.equal(findSalad(examples, 'missing'), null);
  for (const wrong of [{}, { ...examples[0], variant: 9 }, { id: 'x', type: 'constructor' }])
    assert.throws(() => variantOf(wrong));
});

test('all six complete fillings fit the tapered bowl and all detail ranges share finite attributes', () => {
  for (const piece of examples) {
    const model = pieceTemplate(templates, piece),
      { geometry: g } = foodBatch(model);
    assert.deepEqual(sizesByType[piece.type], bowlSize);
    assert.deepEqual(model.recipe, saladRecipe(piece));
    assert.equal(pieceTemplate(templates, { ...piece, slot: 3, layer: 1 }), model);
    const { position: p, normal } = g.attributes;
    let bottom = 1,
      top = 0;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        r = Math.hypot(p.getX(i), p.getZ(i));
      assert.ok(r <= insideRadius(y), piece.id);
      assert.ok(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) > 0.99);
      top = Math.max(top, y);
      bottom = Math.min(bottom, y);
    }
    assert.ok(Math.abs(bottom - bowlSize.floor) < 1e-7 && top <= lidClearance() && top > 0.048);
    for (const attr of Object.values(g.attributes)) {
      assert.equal(attr.count, p.count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    const { medium, distant, spans } = g.userData;
    assert.deepEqual(
      spans.slice(0, model.recipe.items.length).map((s) => s.kind),
      model.recipe.items.map((i) => i.kind),
    );
    assert.ok(g.index.count > medium.length && medium.length > distant.length && distant.length > 0);
    for (const indices of [g.index.array, medium, distant]) {
      assert.equal(indices.length % 3, 0);
      assert.ok(indices.every((index) => index < p.count));
    }
  }
});

function placement(x, z, yaw = 0, y = 0) {
  return new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
}
function cast(stock, index, x, z) {
  const caster = new THREE.Raycaster(new THREE.Vector3(x, 0.4, z), new THREE.Vector3(0, -1, 0));
  const hits = [];
  stock.raycast(index, caster, hits);
  return hits;
}

for (const [scenario, other] of [
  ['same template', { ...examples[0], id: 'copy' }],
  ['same type', examples[1]],
  ['different types', examples[3]],
]) {
  test('stock set, update, raycast and loose copy follow one package only · ' + scenario, () => {
    const root = new THREE.Group(),
      pieces = [examples[0], other],
      stock = stockMeshes(root, pieces, templates);
    const model = pieceTemplate(templates, pieces[0]);
    const separate = model.finish('unit');
    const pose = placement(-0.098, 0.209, -1.08);
    stock.set(0, placement(-0.098, 0));
    stock.set(1, placement(0.098, 0, 0.54));
    stock.update(true);
    root.updateMatrixWorld(true);
    assert.ok(cast(stock, 0, -0.098, 0).length);
    assert.ok(cast(stock, 1, 0.098, 0).length);
    const old = root.children.map((mesh) => mesh.instanceMatrix.array.slice());
    stock.set(0, pose, true);
    stock.update();
    assert.equal(cast(stock, 0, -0.098, 0).length, 0);
    assert.equal(cast(stock, 1, -0.098, 0.209).length, 0);
    assert.ok(cast(stock, 1, 0.098, 0).length);
    assert.ok(cast(stock, 0, -0.098, 0.209).length);
    const same = (mesh, source) =>
      mesh.geometry.attributes.position === source.geometry.attributes.position &&
      mesh.material === source.material;
    let instances = 0;
    for (const [j, mesh] of root.children.entries()) {
      // Stock does not carry Model.finish's parts metadata. Compare the same
      // shared buffers and the entire 4x4 transform of each instance.
      const loose = separate.children.find((candidate) => same(mesh, candidate));
      // Transparent LOD batches split by type. A second lid can therefore
      // share the same attributes and material but contain only the neighbour.
      // The initial two envelopes are entirely on opposite sides of x=0.
      const entries = old[j][12] < 0 ? (loose?.count ?? 0) : 0;
      for (let index = 0; index < entries; index++) {
        const m = new THREE.Matrix4(),
          expected = new THREE.Matrix4();
        loose.getMatrixAt(index, expected);
        expected.premultiply(pose);
        mesh.getMatrixAt(index, m);
        m.elements.forEach((x, k) => assert.ok(Math.abs(x - expected.elements[k]) < 1e-6));
        instances++;
      }
      assert.deepEqual(mesh.instanceMatrix.array.slice(entries * 16), old[j].slice(entries * 16));
      assert.equal(mesh.renderOrder, mesh.material.userData.stockOrder ?? 0);
    }
    assert.equal(
      instances,
      separate.children.reduce((n, mesh) => n + mesh.count, 0),
    );
    assert.equal(separate.name, 'unit');
    releaseBowls(separate);
    releaseBowls(root);
  });
}

test('six across, three rows, two high on a common inclined frame with stable ID lookup', () => {
  const root = new THREE.Group(),
    d = bowlSize.diameter + 0.004;
  root.rotation.set(0.09, 0.5, 0, 'YXZ');
  const pieces = Array.from({ length: 36 }, (_, i) => ({ ...examples[i % 6], id: 'stock-' + i }));
  const stock = stockMeshes(root, pieces, templates);
  pieces.forEach((piece, i) => {
    const layer = Math.floor(i / 18),
      x = ((i % 6) - 2.5) * d,
      z = ((Math.floor(i / 6) % 3) - 1) * d;
    stock.set(findSalad(pieces, piece.id).index, placement(x, z, i * 0.623, layer * bowlSize.stackStep));
    assert.ok(Math.abs(x) + bowlSize.diameter / 2 <= d * 3);
    assert.ok(Math.abs(z) + bowlSize.diameter / 2 <= d * 1.5);
    assert.ok(layer * bowlSize.stackStep + bowlSize.height <= stackHeight(2));
  });
  stock.update(true);
  root.updateMatrixWorld(true);
  const local = new THREE.Vector3(-d * 2.5, 0.4, -d).applyMatrix4(root.matrixWorld);
  const down = new THREE.Vector3(0, -1, 0).transformDirection(root.matrixWorld);
  const hits = [];
  stock.raycast(18, new THREE.Raycaster(local, down), hits);
  assert.ok(hits.length);
  const caster = new THREE.PerspectiveCamera(42, 1, 0.005, 30);
  const food = foodBatch(pieceTemplate(templates, pieces[0])).geometry;
  const batch = root.children.find((mesh) => mesh.geometry.attributes.position === food.attributes.position);
  assert.equal(batch.count, 6);
  for (const [distance, count] of [
    [0.61, food.index.count],
    [2, food.userData.medium.length],
    [18, food.userData.distant.length],
  ]) {
    caster.position.z = distance;
    caster.updateMatrixWorld();
    batch.onBeforeRender({ domElement: { height: 900 } }, null, caster);
    assert.equal(batch.geometry.drawRange.count, count);
  }
  releaseBowls(root);
});

test('independent rebuilds reproduce the buffers and release shared and private resources only once', () => {
  for (let iteration = 0; iteration < 2; iteration++) {
    const kit = createSaladShelf(),
      root = new THREE.Group();
    const pair = [examples[2], examples[4]];
    const models = pair.map((p) => pieceTemplate(kit.templates, p));
    const watch = new Map();
    function observe(obj) {
      if (!obj || watch.has(obj)) return;
      watch.set(obj, 0);
      obj.addEventListener('dispose', () => watch.set(obj, watch.get(obj) + 1));
    }
    for (const [i, model] of models.entries()) {
      for (const { geometry, material } of model.batches.values()) {
        observe(geometry);
        observe(material);
        observe(material.map);
      }
      const first = foodBatch(pieceTemplate(templates, pair[i])).geometry;
      assert.deepEqual(foodBatch(model).geometry.attributes.position.array, first.attributes.position.array);
    }
    stockMeshes(root, pair, kit.templates);
    root.children.forEach((mesh) => {
      observe(mesh);
      observe(mesh.geometry);
    });
    releaseBowls(root);
    kit.dispose();
    kit.dispose();
    for (const calls of watch.values()) assert.equal(calls, 1);
    assert.throws(() => pieceTemplate(kit.templates, pair[0]));
  }
});

test('bowl, food material and labels are shared independently of owner and recipe', () => {
  const models = examples.map((piece) => pieceTemplate(templates, piece));
  const components = (name) => models.map((m) => m.components.find((c) => c.name === name));
  assert.equal(new Set(components('bowl').map((c) => c.geometry)).size, 1);
  assert.equal(new Set(components('lid').map((c) => c.material)).size, 1);
  assert.equal(new Set(components('label').map((c) => c.material)).size, 2);
  assert.equal(new Set(models.map((m) => foodBatch(m).material)).size, 1);
  assert.equal(new Set(models.map((m) => foodBatch(m).geometry)).size, 6);
  for (const [i, model] of models.entries()) {
    const { geometry } = foodBatch(model);
    const { position: p, salad } = geometry.attributes;
    const ranges = geometry.userData.spans;
    const item = examples[i];
    const seal = components('seal')[i];
    assert.ok((item.type === 'rampon' ? -1 : 1) * seal.position[0] > 0.05);
    const low = ranges[model.recipe.items.length].start;
    const high = ranges[model.recipe.items.length + 1].start;
    const seats = new Set();
    const key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((x) => x.toFixed(6)).join('/');
    for (let j = low; j < high; j++) seats.add(key(j));
    for (let j = 0; j < model.recipe.items.length; j++) {
      const piece = model.recipe.items[j],
        kinds = new Set();
      let touches = false;
      for (let k = ranges[j].start; k < ranges[j + 1].start; k++) {
        kinds.add(salad.getZ(k));
        if (!touches && seats.has(key(k))) touches = true;
      }
      if (!(piece.support >= 0)) assert.ok(touches, item.id + ' / ' + j + ' needs a leaf contact');
      // Both kinds of cut remain real surfaces even facing the bottom.
      if (piece.kind === 'cherry')
        assert.deepEqual(
          [...kinds].sort((a, b) => a - b),
          [9, 10, 11],
        );
      if (piece.kind === 'egg') assert.deepEqual([...kinds].sort(), [6, 7]);
    }
  }
});

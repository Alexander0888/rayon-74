import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { decemberVisit } from '../src/content/fr.js';
import { Model, randomSource } from '../src/features/visit/model.js';
import { roomPlan, roomViews, inRoom } from '../src/features/visit/room/plan.js';
import { localOffset } from '../src/features/visit/floorGeometry.js';
import { carrotCrateIds, carrotStand, cells, crateTypes } from '../src/features/visit/carrot/layout.js';
import { crateShell, makeCrateModels } from '../src/features/visit/carrot/crates.js';
import { rackCard } from '../src/features/visit/salads/details.js';
import { makeSaladCrates } from '../src/features/visit/salads/produce.js';
import { packEndives } from '../src/features/visit/room/emballages/endives.js';
import { createRackCrateEditor } from '../src/features/visit/carrot/rackCrateEditor.js';
import { saladIds, saladSlots, saladStand, saladTypes } from '../src/features/visit/salads/layout.js';
import { shiftMarket } from '../src/features/visit/salads/marketPosition.js';
import { primeurStock } from '../src/features/visit/room/primeurs/stock.js';
import { floor, end, side } from '../src/features/visit/room/primeurs/mesh.js';
import { loosePile } from '../src/features/visit/room/primeurs/carrots.js';
import { bunchPile } from '../src/features/visit/room/primeurs/bunches.js';
import { radishPile } from '../src/features/visit/room/primeurs/radishes.js';
import { roundPile } from '../src/features/visit/room/primeurs/round.js';
import { cucumberPile } from '../src/features/visit/room/primeurs/cucumbers.js';

const crateTextures = Object.fromEntries(['bag', 'organic', 'mixed', 'beans', 'shelf-labels'].map(key => [key, new THREE.Texture()]));
const stock = {
  textures: { paper: new THREE.Texture(), 'salad-radicchio-relief': new THREE.Texture(), 'salad-radicchio-skin': new THREE.Texture() },
  paint: (color, roughness = 0.57) => new THREE.MeshStandardMaterial({ color, roughness }),
  material: (options, physical) => physical ? new THREE.MeshPhysicalMaterial(options) : new THREE.MeshStandardMaterial(options),
};
const fresh = primeurStock(stock, { epiderme: new THREE.Texture(), nervures: new THREE.Texture() });
const carrotSeed = (i) => randomSource(28329 + i * 753);
const saladSeed = (i) => randomSource(7437 + i * 609);

function create(type, index) {
  const model = new Model(),
    salad = saladTypes.includes(type);
  fresh[type](model, salad ? saladSeed(index) : carrotSeed(index), { radish: { skin: stock.material({}) } });
  return fresh.finish(model, salad ? saladIds[index] : type);
}
const radishes = create('radish', 8);
const carrots = [create('loose', 0), create('bunch', 4), create('loose', 6)];

function geometry(model, name) {
  let value;
  model.traverseVisible((node) => {
    if (node.geometry?.name === name) value = node.geometry;
  });
  assert.ok(value, name);
  return value;
}

test('the fresh stock keeps the existing rack identities and the two endive packs independent', () => {
  assert.equal(saladTypes.filter((type) => fresh[type]).length, 16);
  assert.equal(fresh['mini-endive'], undefined);
  assert.equal(fresh.endive, undefined);
  assert.deepEqual(
    carrotCrateIds.filter((_, i) => fresh[crateTypes[i]]),
    ['carrot-loose-a', 'carrot-bunch', 'carrot-loose-b'],
  );
  assert.equal(radishes.name, 'salad-radish');
  assert.equal(saladSlots[8].id, '1:9');
});

test('radishes occupy both ends and sides, each bulb rests on the base or a neighbour and the leaves bend around them', () => {
  const bunches = radishPile(saladSeed(8));
  const bulbs = bunches.flatMap((b) => b.roots);
  assert.equal(bunches.length, 28);
  assert.equal(bulbs.length, 224);
  for (const a of bulbs) {
    assert.ok(Math.abs(a.x) + a.r <= side + 1e-6 && Math.abs(a.z) + a.r <= end + 1e-6);
    let gap = a.y - a.r - floor;
    for (const b of bulbs)
      if (a !== b && b.y <= a.y) {
        gap = Math.min(gap, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - a.r - b.r);
      }
    assert.ok(Math.abs(gap) < 1e-6);
  }
  for (const left of [-1, 1])
    for (const back of [-1, 1]) {
      assert.ok(bulbs.some((b) => b.x * left > 0.12 && b.z * back > 0.2 && b.y > 0.091));
    }
  const leaf = geometry(radishes, 'Feuilles de radis').attributes.position;
  let embedded = 0;
  for (let i = 0; i < leaf.count; i++) {
    const x = leaf.getX(i),
      y = leaf.getY(i),
      z = leaf.getZ(i);
    for (const b of bulbs) {
      if (Math.abs(x - b.x) > b.r || Math.abs(z - b.z) > b.r) continue;
      if ((x - b.x) ** 2 + (y - b.y) ** 2 + (z - b.z) ** 2 < (b.r - 0.0002) ** 2) embedded++;
    }
  }
  assert.equal(embedded, 0);
});

test('loose carrots have two different piles, the bunched fans face the aisle and all roots stay within the crate', () => {
  const a = loosePile(carrotSeed(0)),
    b = loosePile(carrotSeed(6));
  const bunches = bunchPile(carrotSeed(4));
  assert.ok(a.length > 80 && b.length > 80);
  assert.notDeepEqual(a[0].pose, b[0].pose);
  assert.equal(bunches.length, 11);
  assert.ok(bunches.slice(-2).every(({ direction }) => direction.z < -0.9));
  assert.ok(bunches.some(({ direction }) => direction.z > 0.9));
  const roots = bunches.flatMap((b) => b.roots);
  for (const { root, pose } of [...a, ...b, ...roots]) {
    const { dx, dz, x, z, y, slope } = pose;
    for (const { d, offset, rise, r } of root.sections) {
      assert.ok(Math.abs(x + d * dx + offset * dz) + r * Math.abs(dz) <= side + 1e-6);
      assert.ok(Math.abs(z + d * dz - offset * dx) + r * Math.abs(dx) <= end + 1e-6);
      assert.ok(y + d * slope + rise >= floor + r - 0.0004);
    }
  }
  assert.ok(Math.max(...roots.map((a) => a.pose.top)) < 0.23);
});

test('round lettuce heads have support at every tier and cannot protrude through their neighbours', () => {
  for (const [type, index] of [
    ['radicchio', 4],
    ['iceberg', 13],
  ]) {
    const red = type === 'radicchio';
    const items = roundPile(red);
    const geo = geometry(create(type, index), red ? 'Chicorées rouges' : 'Salades iceberg');
    const attr = geo.attributes.position,
      step = attr.count / items.length,
      v = new THREE.Vector3();
    assert.ok(Number.isInteger(step));
    assert.equal(items.length, red ? 26 : 17);
    for (const [i, a] of items.entries()) {
      let gap = a.y - a.ry - floor;
      for (const b of items) {
        if (a === b) continue;
        const normal = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
        const d = normal.length();
        normal.divideScalar(d);
        const radius = (p) => Math.sqrt(p.r * p.r + p.stretch * p.axis.dot(normal) ** 2);
        const r = radius(a),
          sum = r + radius(b);
        if (b.y < a.y) gap = Math.min(gap, d - sum);
        if (d > sum + 0.017) continue;
        const plane = (d * r) / sum;
        let max = -Infinity;
        for (let j = 0; j < step; j++) {
          v.fromBufferAttribute(attr, i * step + j);
          v.x -= a.x;
          v.y -= a.y;
          v.z -= a.z;
          max = Math.max(max, v.dot(normal) - plane);
        }
        assert.ok(max < 0.0001, type + ' crossing ' + max);
      }
      assert.ok(gap > -0.001 && gap < 0.001, type + ' gap ' + gap);
    }
  }
});

test('Nostrano, BIO and the transverse cucumbers are packed in supported layers', () => {
  for (const index of [5, 6, 15]) {
    const type = saladTypes[index];
    const batch = cucumberPile(saladSeed(index), type);
    assert.ok(batch.length >= 25);
    assert.ok(batch.some((f) => f.level === 2));
    for (const f of batch) {
      assert.ok(f.top < 0.183);
      assert.ok(type === 'cucumber' ? Math.abs(f.dx) > 0.97 : Math.abs(f.dz) > 0.94);
    }
  }
});

test('the distant level uses the same produce, UVs and colours with fewer triangles, including copies', () => {
  const models = [...carrots, radishes, ...[1, 2, 3, 10, 17].map((i) => create(saladTypes[i], i))];
  for (const node of models) {
    const lod = node.children.find((o) => o.isLOD);
    assert.equal(lod.levels.length, 2);
    const [near, far] = lod.levels.map((level) => level.object.children);
    assert.equal(near.length, far.length);
    let hi = 0,
      lo = 0;
    for (const [i, mesh] of near.entries()) {
      const geo = mesh.geometry;
      const simplified = far[i].geometry;
      assert.equal(geo.name, simplified.name);
      assert.strictEqual(geo.attributes.position, simplified.attributes.position);
      for (const attr of Object.values(geo.attributes)) assert.ok(attr.array.every(Number.isFinite));
      for (const g of [geo, simplified]) assert.ok(g.index.array.every((k) => k < g.attributes.position.count));
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox;
      assert.ok(min.y >= floor - 1e-6 && max.y < 0.257, geo.name);
      assert.ok(min.x >= -0.192 && max.x <= 0.192 && min.z >= -0.289 && max.z <= 0.289, geo.name);
      hi += geo.index.count;
      lo += simplified.index.count;
    }
    assert.ok(lo < hi * 0.6, node.name);
    assert.equal(node.clone().children.find((o) => o.isLOD).levels.length, 2);
  }
});

test('the side view picks the visible carrot tops and loose carrots without filling gaps between them', () => {
  const root = new THREE.Group();
  const models = makeCrateModels(stock, crateTextures, true, fresh);
  root.add(...models);
  const stand = { ...carrotStand, ...inRoom(shiftMarket(carrotStand)) };
  const editor = createRackCrateEditor({
    root, stand, slots: cells, types: crateTypes, models, ids: carrotCrateIds, proxy: new THREE.Group(), ...fresh.rackOptions,
    bounds: roomPlan().bounds,
  });

  const { eye, target, fov } = roomViews().bottesProfil;
  const camera = new THREE.PerspectiveCamera(fov, 1440 / 1000);
  camera.position.set(...eye);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  const caster = new THREE.Raycaster();
  function ray(x, y) {
    caster.setFromCamera({ x: x / 720 - 1, y: 1 - y / 500 }, camera);
    return caster.ray;
  }
  try {
    for (const [x, y] of [[664, 282], [651, 286], [687, 262], [720, 580]]) {
      assert.equal(editor.pick(ray(x, y))?.item.id, 4, `bunch at ${x},${y}`);
    }
    for (const [x, y] of [[110, 6], [97, 9], [132, 5]]) {
      assert.equal(editor.pick(ray(x, y))?.item.id, 0, `loose at ${x},${y}`);
    }
    assert.equal(editor.pick(ray(664, 282), 4)?.item.id, 3);
    assert.equal(editor.pick(ray(664, 282), undefined, 0.1), null);
    // Adjacent packages and rims stay selectable through gaps in the tops.
    for (const [x, y] of [[566, 275], [638, 307], [651, 294], [729, 281]]) {
      assert.equal(editor.pick(ray(x, y))?.item.id, 3, `mixed at ${x},${y}`);
    }
    assert.equal(editor.pick(ray(161, 67))?.item.id, 0);
  } finally {
    editor.dispose();
  }
});

test('the rotated salad crate clears the wall with both its tilted price card and rear ribs', () => {
  const model = new Model();
  const lip = stock.paint(0x222420, 0.42);
  const materials = {
    lip, plastic: lip, base: lip, cards: stock.paint(0xffffff),
    cardFaces: new Map([['trio', new THREE.PlaneGeometry()]]),
  };
  crateShell(model, materials);
  rackCard(model, materials, 'trio', { y: 0.201, z: -0.272 });
  const models = saladIds.map(() => new THREE.Group());
  models[0] = fresh.finish(model, saladIds[0]);
  const bounds = new THREE.Box3().setFromObject(models[0]);
  assert.ok(Math.max(-bounds.min.x, bounds.max.x) <= fresh.rackOptions.floorDimensions.width / 2 + 1e-7);
  assert.ok(Math.max(-bounds.min.z, bounds.max.z) <= fresh.rackOptions.floorDimensions.depth / 2 + 1e-7);
  const root = new THREE.Group();
  root.add(...models);
  const editor = createRackCrateEditor({
    root, stand: saladStand, slots: saladSlots, types: saladTypes, models, ids: saladIds,
    proxy: new THREE.Group(), kind: 'salad-crate', ...fresh.rackOptions, bounds: roomPlan().bounds,
  });
  const wall = { x: 0.48, z: -0.06, w: 0.85, d: 0.12 };
  const drop = (z) => editor.destination(
    new THREE.Ray(new THREE.Vector3(0.48, 2, z), new THREE.Vector3(0, -1, 0)), 0, () => false, [wall],
  );
  try {
    editor.load({ [saladIds[0]]: { x: 0.48, z: 0.95, yaw: 0 } });
    assert.equal(drop(0.292403), null);
    assert.equal(drop(0.2935), null);
    editor.commit(drop(0.295).locations);
    const [box] = editor.floorCrates();
    assert.ok(box.z - box.d / 2 >= 0 && box.z - box.d / 2 <= 0.00101);
    assert.equal(editor.rotate(0, 1, [wall]), null);
    assert.ok(drop(0.352));
  } finally {
    editor.dispose();
  }
});

test('radish and carrot crates can be picked, exchanged, rotated, copied and loaded without losing their stock', () => {
  for (const salad of [true, false]) {
    const ids = salad ? saladIds : carrotCrateIds,
      types = salad ? saladTypes : crateTypes;
    const slots = salad ? saladSlots : cells,
      stand = salad ? saladStand : carrotStand;
    const root = new THREE.Group(),
      proxy = new THREE.Group();
    const models = ids.map(() => new THREE.Group());
    const index = salad ? 8 : 4;
    models[index] = (salad ? radishes : carrots[1]).clone();
    root.add(...models);
    const editor = createRackCrateEditor({
      root,
      stand,
      slots,
      types,
      models,
      ids,
      proxy,
      bounds: roomPlan().bounds,
      kind: salad ? 'salad-crate' : 'crate',
      pickHeight: salad ? 0.258 : undefined,
    });
    function ray(i) {
      const origin = models[i].localToWorld(new THREE.Vector3(0, 1, 0));
      const direction = models[i].localToWorld(new THREE.Vector3()).sub(origin).normalize();
      return new THREE.Ray(origin, direction);
    }
    assert.equal(editor.pick(ray(index)).item.id, index);
    const swap = editor.destination(ray(0), index, () => false, []);
    editor.commit(swap.locations);
    editor.commit(editor.rotate(index, 1, []));
    const record = editor.record();
    assert.equal(record[ids[index]].slot, slots[0].id);
    assert.equal(record[ids[index]].yaw, Math.PI);
    const copy = 'copy-primeurs',
      pose = { x: 2, z: 5, yaw: 0 };
    editor.load({ ...record, [copy]: pose }, { [copy]: ids[index] });
    const clone = root.getObjectByName(copy);
    assert.ok(clone);
    assert.equal(editor.floorCrates().length, 1);
    const label = salad ? 'Radis rouges' : 'Carottes en bottes';
    assert.strictEqual(geometry(clone, label), geometry(models[index], label));
    editor.load({});
    assert.deepEqual(editor.record(), {});
    assert.equal(root.getObjectByName(copy), undefined);
    editor.dispose();
  }
});

test('close-up viewpoints stay in rack coordinates, with walking starts in front for all tile sizes', () => {
  for (const pitch of [0.58, 0.6, 0.624]) {
    const plan = roomPlan(pitch),
      views = roomViews(plan);
    const fresh = Object.entries(views).filter(
      ([, v]) => v.followYaw && ['salad-stand', 'carrot-stand'].includes(v.fixture),
    );
    const checks = fresh.filter(([id]) =>
      [
        'carottesVrac',
        'detailCarottes',
        'carottesFanes',
        'bottesProfil',
        'etalSalades',
        'coteChampignons',
        'saladesTrio',
        'laituesPommees',
        'feuilleDeChene',
        'batavias',
        'laituesRomaines',
        'ramponEtMini',
        'chicorees',
        'concombresBio',
        'radisBotte',
        'radisEtOignons',
      ].includes(id),
    );
    assert.equal(checks.length, 16);
    for (const [id, v] of checks) {
      assert.ok(decemberVisit.views[id]);
      const stand = v.fixture === 'salad-stand' ? saladStand : shiftMarket(carrotStand);
      const origin = inRoom(stand, false, plan);
      const target = localOffset(origin, v.target[0], v.target[2]);
      const start = localOffset(origin, v.start.x, v.start.z);
      assert.ok(Math.abs(start.x - target.x) < 0.0001);
      assert.ok(start.z > stand.d / 2 + 0.48 && start.z < 1.34);
      assert.ok(v.frameWidth > 0.4);
    }
  }
});

// Render the two packages and their neighbours without requiring a canvas for the printed labels.
function endiveModels() {
  const primeurs = { ...fresh };
  for (const type of saladTypes) {
    if (fresh[type] && type !== 'radish' && type !== 'spring-onion') primeurs[type] = () => {};
  }
  const material = stock.paint(0xffffff);
  const wraps = { paper: material, leaf: material, contact: material, film: material, ink: material };
  return makeSaladCrates(stock, {
    primeurs, plastic: material, base: material, lip: material, cards: material,
    cardFaces: new Map(saladTypes.map(type => [type, new THREE.PlaneGeometry()])),
    radish: { skin: material },
  }, (model, m, type, random) => packEndives(model, wraps, type === 'mini-endive', random));
}

test('visible endive packs win over the pick boxes of the neighbouring row for both clicks and swaps', () => {
  const root = new THREE.Group(), models = endiveModels();
  root.add(...models);
  const editor = createRackCrateEditor({
    root, models, stand: { ...saladStand, ...inRoom(saladStand) }, ids: saladIds, slots: saladSlots,
    types: saladTypes, kind: 'salad-crate', proxy: new THREE.Group(), pickHeight: 0.258, ...fresh.rackOptions,
  });
  const views = roomViews();
  const source = saladIds.indexOf('salad-trio-back');
  try {
    for (const [key, x, y, expected] of [
      ['endivesEmballage', 688, 472, 'salad-mini-endive'],
      ['radisEtOignons', 720, 280, 'salad-mini-endive'],
      ['radisEtOignons', 592, 504, 'salad-endive'],
      ['radisEtOignons', 528, 600, 'salad-endive'],
      ['endivesCrunchi', 144, 856, 'salad-endive'],
    ]) {
      const { eye, target, fov } = views[key];
      const camera = new THREE.PerspectiveCamera(fov, 1.44);
      camera.position.set(...eye);
      camera.lookAt(...target);
      camera.updateMatrixWorld();
      const caster = new THREE.Raycaster();
      caster.setFromCamera({ x: x / 720 - 1, y: 1 - y / 500 }, camera);
      const index = saladIds.indexOf(expected);
      assert.equal(editor.pick(caster.ray)?.item.id, index, key);
      const swap = editor.destination(caster.ray, source, () => false, []);
      assert.equal(swap?.locations[source].slot, index, key);
      assert.equal(swap.locations[index].slot, source, key);
    }
  } finally {
    editor.dispose();
  }
});

function packedCarrotModels() {
  const skip = () => {};
  return makeCrateModels(stock, crateTextures, true, fresh, {
    bag: skip, organic: skip, beans: skip, finish: (model, type) => model.finish(type),
  });
}

test('the five price posts bridge the rear rail and the tilted card', () => {
  const carrots = packedCarrotModels(), salads = endiveModels();
  const priced = ['carrot-bag-a', 'carrot-organic-a', 'carrot-beans-a'].map(id => carrots[carrotCrateIds.indexOf(id)]);
  for (const model of [...priced, salads[saladIds.indexOf('salad-mini-endive')], salads[saladIds.indexOf('salad-endive')]]) {
    const cardSpace = new THREE.Matrix4();
    const parts = [];
    model.traverseVisible(node => {
      if (!node.isInstancedMesh || !node.geometry.type.endsWith('BoxGeometry')) return;
      for (let i = 0; i < node.count; i++) {
        const matrix = new THREE.Matrix4();
        node.getMatrixAt(i, matrix);
        if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
        const box = node.geometry.boundingBox.clone().applyMatrix4(matrix);
        if (box.max.z >= -0.22) continue;
        if (box.max.y > .22) cardSpace.copy(matrix).invert();
        parts.push(box);
      }
    });
    const rail = parts.find(b => b.max.x > .15 && b.max.y > .13);
    const clip = parts.find(b => b.min.y > .12 && b.max.y < .14);
    const post = parts.find(b => b.min.y < .12 && b.max.y > .15);
    const card = parts.find(b => b.max.y > .22);
    assert.ok(rail && clip && post && card, model.name);
    assert.ok(rail.intersectsBox(clip) && clip.intersectsBox(post), model.name);
    // A world-aligned box alone can hide a gap behind a tilted sign.
    const localPost = post.clone().applyMatrix4(cardSpace);
    assert.ok(localPost.max.z > -0.5 && localPost.min.z < 0.5 && post.intersectsBox(card), model.name);
  }
});

test('the floor footprint includes the side and rear ribs of the December carrot and bean crates', () => {
  const root = new THREE.Group(), models = packedCarrotModels();
  root.add(...models);
  const editor = createRackCrateEditor({
    root, models, stand: carrotStand, slots: cells, types: crateTypes, ids: carrotCrateIds,
    proxy: new THREE.Group(), bounds: roomPlan().bounds, ...fresh.rackOptions,
  });
  const wall = { x: 0.48, z: -0.06, w: 0.85, d: 0.12 };
  try {
    for (const [index, type] of crateTypes.entries()) {
      if (!['bag', 'organic', 'beans'].includes(type)) continue;
      const drop = z => editor.destination(
        new THREE.Ray(new THREE.Vector3(.48, 2, z), new THREE.Vector3(0, -1, 0)), index, () => false, [wall],
      );
      editor.load({ [carrotCrateIds[index]]: { x: .48, z: .95, yaw: 0 } });
      assert.equal(drop(.292403), null, type);
      assert.equal(drop(.2939), null, type);
      editor.commit(drop(.2941).locations);
      const [box] = editor.floorCrates();
      assert.ok(box.w >= .393 && box.d >= .588 && box.z >= box.d / 2);
      assert.equal(editor.rotate(index, 1, [wall]), null);
    }
  } finally {
    editor.dispose();
  }
});

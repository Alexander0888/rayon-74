import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { decemberVisit } from '../src/content/fr.js';
import { Model, randomSource } from '../src/features/visit/model.js';
import { roomPlan, roomViews, inRoom } from '../src/features/visit/room/plan.js';
import { localOffset } from '../src/features/visit/floorGeometry.js';
import { carrotCrateIds, carrotStand, cells, crateTypes } from '../src/features/visit/carrot/layout.js';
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

const stock = {
  textures: { 'salad-radicchio-relief': new THREE.Texture(), 'salad-radicchio-skin': new THREE.Texture() },
  paint: (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }),
  material: (options) => new THREE.MeshStandardMaterial(options),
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

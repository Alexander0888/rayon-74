import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { Model } from '../src/features/visit/model.js';
import { room } from '../src/features/visit/room/plan.js';
import { addSaladRows } from '../src/features/visit/room/fourM/bags.js';
import { bottleLanes, dressings } from '../src/features/visit/room/fourM/dressings.js';
import { pizzaRows } from '../src/features/visit/room/fourM/pizza.js';
import { atlasBatch } from '../src/features/visit/room/fourM/surface.js';
import { vegetables } from '../src/features/visit/room/fourM/trays.js';
import { bayWidth, capHeight, caseBack, caseWidth, salads, saladLanes, shelves } from '../src/features/visit/room/fourM/layout.js';
import { displayShelves, fitsPastrySeat, refrigeratedStand, refrigeratedStock } from '../src/features/visit/bakery/layout.js';
import { pastrySizes } from '../src/features/visit/bakery/products.js';

const sum = (rows) => rows.reduce((total, { count }) => total + count, 0);

function stockModel(populate, names, distant = false) {
  const model = new Model(), batch = atlasBatch();
  const materials = { contact() {} };
  for (const uuid of names) materials[uuid] = { uuid };
  populate(model, materials, batch, distant);
  batch.finish();
  return model;
}

function bounds(geometry, matrix) {
  return new Box3().setFromBufferAttribute(geometry.attributes.position.clone().applyMatrix4(matrix));
}

test('the photographed bays keep the tall bottles clear of the third shelf', () => {
  assert.equal(room.chilledWidth, caseWidth);
  assert.equal(room.pizzaWidth, 2 * bayWidth);
  assert.deepEqual(shelves.map((s) => s.bays), [3, 2, 3, 3]);
  const rows = bottleLanes();
  assert.equal(rows.length, 19);
  assert.equal(sum(rows), 238);
  let right = -caseWidth / 2;
  for (const { x, y, z, r, h, step, count } of rows) {
    assert.ok(x - r > right);
    right = x + r;
    assert.ok(right < -bayWidth / 2);
    assert.equal(y, shelves[0].y);
    assert.ok(y + h < shelves[2].y - 0.04);
    assert.ok(step > 2 * r && z + r < shelves[0].z);
    assert.ok(z - (count - 1) * step - r >= caseBack);
  }
});

test('every 4M lane pairs a single printed variety with its own contents', () => {
  const rows = saladLanes();
  assert.equal(rows.length, 41);
  assert.deepEqual(shelves.map((_, tier) => sum(rows.filter((lane) => lane.tier === tier))), [72, 36, 18, 16]);
  assert.deepEqual(new Set(rows.map((r) => r.product)), new Set(Object.keys(salads)));
  assert.equal(new Set(rows.map((r) => r.sheet)).size, Object.keys(salads).length);
  for (const { product, sheet, filling } of rows) {
    assert.deepEqual([sheet, filling], salads[product]);
    assert.ok(sheet >= 0 && sheet < 4 * 7 && filling >= 0 && filling < 4 * 8);
  }
  assert.deepEqual(salads.bioIceberg, [17, 21]);
  assert.deepEqual(salads.rocket, [2, 2]);
  assert.deepEqual(rows.filter(({ tier }) => tier === 3).slice(-4).map(({ product }) => product),
    ['bioMixed', 'bioMixed', 'bioRampon', 'bioRampon']);
  assert.equal(new Set(rows.map((r) => r.filling)).size, Object.keys(salads).length);
  assert.equal(rows.filter((r) => r.tier === 0 && r.x < -bayWidth / 2).length, 0);
});

test('the trays, pots, loose cuts and their film sit inside the two shallow upper shelves', () => {
  const model = stockModel(vegetables, ['pack', 'trays', 'edge', 'clear', 'cellophane', 'contents', 'courge', 'lip', 'lid']);
  const labels = new Set();
  for (const { geometry, entries, material } of model.batches.values()) {
    for (const [i, [matrix]] of entries.entries()) {
      const { min, max } = bounds(geometry, matrix);
      const tier = max.y > shelves[3].y ? 3 : 2;
      const ceiling = tier === 3 ? capHeight - 0.127 : shelves[3].y - 0.04;
      assert.ok(min.y >= shelves[tier].y && max.y < ceiling, 'above the shelf and below its light');
      assert.ok(min.z > caseBack + 0.0005 && max.z < shelves[tier].z - 0.008, 'between back panel and clear lip');
      assert.ok(min.x > -caseWidth / 2 + 0.011 && max.x < (tier === 3 ? 0.23 : 0.028), 'clear of the bags');
      if (material.uuid === 'trays') labels.add(geometry.attributes.cell.getX(i));
    }
  }
  assert.deepEqual(labels, new Set(Array.from({ length: 24 }, (_, i) => i)));
});

test('the pizza trays fit between the glass and the overhang at the BIO end', () => {
  const model = stockModel(pizzaRows, ['rack', 'pack', 'pizzas', 'cellophane']);
  const counts = shelves.map(() => 0);
  for (const { geometry, material, entries } of model.batches.values()) {
    if (material.uuid === 'rack') continue;
    for (const [matrix] of entries) {
      const { min, max } = bounds(geometry, matrix);
      const tier = shelves.findLastIndex(s => s.y <= min.y);
      assert.ok(tier >= 0);
      if (material.uuid === 'pizzas') counts[tier]++;
      assert.ok(min.x > -bayWidth + 0.011 && max.x < bayWidth - 0.011);
      assert.ok(min.z > caseBack && max.z < shelves[tier].z - (tier ? 0.017 : 0));
      assert.ok(max.y < (tier === 3 ? capHeight - 0.127 : shelves[tier + 1].y - 0.04));
    }
  }
  assert.deepEqual(counts, [24, 20, 8, 20]);
});

for (const distant of [false, true]) {
  test('the dressing models stay in the left bay ' + (distant ? 'at a distance' : 'up close'), () => {
    const model = stockModel(dressings, ['sauce', 'lacquer', 'bottles', 'pack'], distant);
    let bottles = 0;
    for (const { geometry, entries, material } of model.batches.values()) {
      if (material.uuid === 'sauce') bottles += entries.length;
      for (const [matrix] of entries) {
        const { min, max } = bounds(geometry, matrix);
        assert.ok(min.x > -caseWidth / 2 + 0.011 && max.x < -bayWidth / 2);
        assert.ok(min.z > caseBack && max.z < shelves[0].z);
        assert.ok(min.y >= shelves[0].y - 1e-6 && max.y < shelves[2].y - 0.04);
      }
    }
    assert.equal(bottles, sum(bottleLanes()));
  });

  test('salad film clears the glass and shelf above, with matching labels ' + (distant ? 'at a distance' : 'up close'), () => {
    const model = stockModel(addSaladRows, ['contents', 'film', 'ink'], distant);
    const lanes = saladLanes();
    const packs = new Map();
    for (const { geometry, material, entries } of model.batches.values()) {
      const cell = geometry.attributes.cell;
      if (material.uuid !== 'film') assert.equal(cell.count, entries.length);
      for (const [index, [matrix]] of entries.entries()) {
        const key = matrix.toArray().join(',');
        if (!packs.has(key)) packs.set(key, {});
        const pack = packs.get(key);
        assert.ok(!Object.hasOwn(pack, material.uuid));
        if (material.uuid === 'film') pack.film = bounds(geometry, matrix);
        else pack[material.uuid] = cell.getX(index);
      }
    }
    assert.equal(packs.size, sum(lanes));
    const occupancy = new Map(lanes.map((lane) => [lane, []]));
    for (const { film, ink, contents } of packs.values()) {
      const lane = lanes.find(({ tier, x, width }) => Math.abs(film.min.y - shelves[tier].y) < 0.0006 &&
        film.min.x >= x - width / 2 - 1e-6 && film.max.x <= x + width / 2 + 1e-6);
      assert.ok(lane, 'the sealed edges stay on their shelf and in their own row');
      const { tier } = lane;
      assert.deepEqual([ink, contents], [lane.sheet, lane.filling]);
      assert.ok(film.min.y >= shelves[tier].y && film.min.z > caseBack);
      const clearance = tier === 3 ? capHeight - 0.127 : shelves[tier + 1].y - 0.04;
      assert.ok(film.max.y < clearance);
      assert.ok(film.max.z < shelves[tier].z - (tier ? 0.008 : 0));
      occupancy.get(lane).push(film.max.z);
    }
    for (const [lane, fronts] of occupancy) {
      assert.equal(fronts.length, lane.count);
      fronts.sort((a, b) => b - a);
      for (let i = 1; i < fronts.length; i++) {
        assert.ok(Math.abs(fronts[i - 1] - fronts[i] - lane.step) < 1e-6);
      }
    }
  });
}

test('the shared fascia adjusts December pastry heights without changing saved seat IDs or the original plan', () => {
  const original = structuredClone(refrigeratedStock);
  const revised = displayShelves({ shelves });
  assert.deepEqual(revised.slots.map(s => s.id), original.slots.map(s => s.id));
  assert.deepEqual(revised.pieces, original.pieces);
  for (const { slot, type } of revised.pieces) {
    const seat = revised.slots[slot], size = pastrySizes[type];
    assert.ok(fitsPastrySeat(refrigeratedStand, seat, size, 0));
    const next = shelves.find(s => s.y > seat.y);
    assert.ok(seat.y + size.height < (next ? next.y - 0.038 : capHeight - 0.116));
    assert.equal(fitsPastrySeat(refrigeratedStand, { ...seat, z: seat.front }, size, 0), false);
  }
  assert.deepEqual(displayShelves(), original);
});

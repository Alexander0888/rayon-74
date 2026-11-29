import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { carrotCrateIds, carrotCrateProduct, carrotStand, cells, crateSize, crateTypes } from '../src/features/visit/carrot/layout.js';
import { createRackCrateEditor, rackCrateHitBox } from '../src/features/visit/carrot/rackCrateEditor.js';
import { departmentBounds } from '../src/features/visit/departmentLayout.js';
import { worldOffset } from '../src/features/visit/floorGeometry.js';
import { groupHudTargets } from '../src/features/visit/hud/lossOverviewLayout.js';
import { formatLossPercentage, lossTone } from '../src/features/visit/hud/productData.js';
import { saladCrateProduct, saladIds, saladSlots, saladStand, saladTypes } from '../src/features/visit/salads/layout.js';

function rack({ stand, slots, types, ids, productOf }) {
  const root = new THREE.Group();
  const models = ids.map((id, index) => {
    const node = new THREE.Group();
    const box = rackCrateHitBox(crateSize, types[index]);
    node.userData.hudTargets = [{ id, product: productOf(id), box, top: [0, box.max.y + 0.025, 0] }];
    root.add(node);
    return node;
  });
  const editor = createRackCrateEditor({ root, stand, slots, types, models, ids, bounds: departmentBounds });
  const targets = () => editor.hudSources.flatMap((source) => source.userData.hudTargets.map((target) => ({
    ...target, source, top: source.localToWorld(new THREE.Vector3(...target.top)),
  })));
  return { editor, targets, overview: () => groupHudTargets(targets()) };
}

const carrots = () => rack({
  stand: { ...carrotStand, id: 'carrot-stand' }, slots: cells, types: crateTypes, ids: carrotCrateIds, productOf: carrotCrateProduct,
});
const beans = 'green-beans-bobby';
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8);

test('carrot groups follow the current cells, including the three crates in the L', () => {
  const { editor, targets, overview } = carrots();
  const hasBeans = (card) => card.product === beans;
  const initial = overview();
  assert.equal(initial.length, 6);
  assert.equal(initial.reduce((count, { targets: ids }) => count + ids.length, 0), 12);
  const beanCard = initial.find(hasBeans);
  assert.equal(beanCard.targets.length, 3);
  assert.ok(targets().some(({ id, top }) => beanCard.targets.includes(id) && beanCard.position.equals(top)));
  editor.load({ 'carrot-loose-b': { slot: cells[4].id }, 'carrot-bunch': { slot: cells[6].id } });
  const separated = overview();
  assert.equal(separated.length, 7);
  assert.equal(separated.filter(({ product }) => product === 'carrot-loose').length, 2);
  editor.load({});
  assert.deepEqual(overview(), initial);
  editor.dispose();
});

test('a row groups transitively, while a gap, diagonal or different rack breaks the connection', () => {
  const { editor, targets } = carrots();
  const select = (ids) => targets().filter((target) => ids.includes(target.id))
    .map((target) => ({ ...target, product: 'same' }));
  assert.deepEqual(groupHudTargets(select(carrotCrateIds.slice(0, 3))).map((card) => card.targets.length), [3]);
  assert.equal(groupHudTargets(select(['carrot-loose-a', 'carrot-organic-a', 'carrot-bag-b'])).length, 3);
  const diagonal = select(['carrot-loose-a', 'carrot-bag-b']);
  assert.equal(groupHudTargets(diagonal).length, 2);
  const differentRacks = select(carrotCrateIds.slice(0, 2));
  const placement = differentRacks[1].source.userData.hudCrate;
  placement.stand = { ...placement.stand, id: 'other-stand' };
  assert.equal(groupHudTargets(differentRacks).length, 2);
  editor.dispose();
});

test('the two Trio Living crates share a card, oriented to the rack when one crate reverses', () => {
  const { editor, overview } = rack({
    stand: saladStand, slots: saladSlots, types: saladTypes, ids: saladIds, productOf: saladCrateProduct,
  });
  const trio = () => overview().find(({ product }) => product === 'salad-trio-living');
  const radish = () => overview().find(({ product }) => product === 'salad-radish');
  assert.equal(overview().length, 17);
  assert.deepEqual(trio().targets, ['salad-trio-back', 'salad-trio-front']);
  const halfTurn = { yaw: Math.PI };
  editor.load({ 'salad-trio-front': { slot: saladSlots[9].id, ...halfTurn }, 'salad-radish': { slot: saladSlots[8].id, ...halfTurn } });
  near(Math.cos(trio().yaw - saladStand.yaw), 1);
  near(Math.cos(radish().yaw - saladStand.yaw), -1);
  editor.setStandPose({ yaw: saladStand.yaw + Math.PI / 2 });
  near(Math.cos(trio().yaw - saladStand.yaw - Math.PI / 2), 1);
  near(Math.cos(radish().yaw - saladStand.yaw - Math.PI / 2), -1);
  editor.dispose();
});

test('floor crates use the gap between rotated faces, with matching levels and side overlap', () => {
  const { editor, targets } = carrots();
  editor.load({
    'carrot-loose-a': { x: 0, z: 0, yaw: Math.PI / 6 },
    'carrot-loose-b': { ...worldOffset({ x: 0, z: 0, yaw: Math.PI / 6 }, crateSize.width + 0.055, 0), yaw: Math.PI / 6 },
  });
  const pair = () => targets().filter(({ product }) => product === 'carrot-loose');
  assert.equal(groupHudTargets(pair()).length, 1);

  const [first, second] = pair();
  second.source.position.y += 0.045;
  second.source.updateMatrixWorld();
  assert.equal(groupHudTargets([first, second]).length, 2);
  for (const [x, z] of [[crateSize.width + 0.08, 0], [crateSize.width + 0.005, crateSize.depth + 0.005]]) {
    const floor = worldOffset({ x: 0, z: 0, yaw: Math.PI / 6 }, x, z);
    second.source.position.set(floor.x, first.source.position.y, floor.z);
    second.source.updateMatrixWorld();
    assert.equal(groupHudTargets([first, second]).length, 2);
  }
  editor.dispose();
});

test('a copied floor crate keeps the original product and joins its continuous display', () => {
  const { editor, overview } = carrots();
  const copy = 'copy-loose';
  editor.load({
    'carrot-loose-a': { x: 7, z: 1, yaw: 0 },
    [copy]: { x: 7 + crateSize.width + 0.055, z: 1, yaw: 0 },
  }, { [copy]: 'carrot-loose-a' });
  const group = overview().find(({ targets }) => targets.includes(copy));
  assert.equal(group.product, 'carrot-loose');
  assert.deepEqual(group.targets, ['carrot-loose-a', copy]);
  editor.dispose();
});

test('thresholds use the raw loss and the label shows enough digits to explain the color', () => {
  const limits = { low: 10, high: 20 };
  const expectRate = (rate, color, label, estimated = false, thresholds = limits) => {
    assert.equal(lossTone(rate, thresholds), color);
    assert.equal(formatLossPercentage(rate, estimated, thresholds).replace(/\s/g, ' '), label);
  };
  expectRate(0, 'low', '0 %');
  expectRate(0.09996, 'low', '9,996 %');
  expectRate(0.10, 'medium', '10 %');
  expectRate(0.20, 'medium', '20 %');
  expectRate(0.2004, 'high', '20,04 %');
  expectRate(0.2004, 'medium', '20 %', false, { low: 10, high: 21 });
  expectRate(0.28, 'high', '≈ 28 %', true);
  expectRate(null, 'unknown', '—');
});

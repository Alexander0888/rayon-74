import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { createSaladShelf } from '../src/features/visit/room/saladBowls/shelf.js';
import { saladRecipe } from '../src/features/visit/room/saladBowls/recipes.js';
import { insideRadius, lidClearance } from '../src/features/visit/room/saladBowls/dimensions.js';
import { createDetailedSalad } from '../src/features/visit/room/saladBowls/inspection/index.js';
import { freshRecipe } from '../src/features/visit/room/saladBowls/inspection/fresh/recipe.js';
import { unpacking } from '../src/features/visit/room/saladBowls/inspection/unpack.js';

const shelf = createSaladShelf();
test.after(() => shelf.dispose());
const point = new T.Vector3();

function checkLeafOrder(greens) {
  // Three blades that used to swap order in the front-right rosette.
  const seeds = [3002118493, 3944246483, 3416530819];
  const leaves = seeds.map((seed) => greens.parts.find((p) => p.item.seed === seed).mesh);
  for (const x of [25, 27, 29, 31]) {
    const ray = new T.Raycaster(new T.Vector3(x * 0.001, 0.084, 0.052), new T.Vector3(0, -1, 0));
    const samples = leaves.map((m) => ray.intersectObject(m, false)[0]?.point.y);
    assert.ok(samples[0] > samples[1], JSON.stringify(samples));
    if (samples[2] !== undefined) assert.ok(samples[1] > samples[2], JSON.stringify(samples));
  }
}

for (const type of ['rampon', 'bianca'])
  for (let variant = 0; variant < 3; variant++) {
    test(type + ' / ' + variant + ' · opt-in serving, egg pose, host vertices and full return', async () => {
      const piece = { type, variant, id: 'review-' + type + '-' + variant };
      const base = saladRecipe(piece);
      const template = shelf.templates[type].variant(piece);
      const old = structuredClone(template.recipe);
      const detail = await createDetailedSalad(piece, template, { fresh: true, quality: variant !== 1 });
      try {
        const { food, materials } = detail;
        assert.equal(materials.flesh.customProgramCacheKey(), 'frais-chair-v2');
        assert.deepEqual(food.recipe, freshRecipe(piece));
        assert.deepEqual(food.recipe.leaves, base.leaves);
        assert.deepEqual(food.recipe.items.slice(0, 2), base.items.slice(0, 2));
        assert.equal(Object.keys(food.groups).length, 4);
        const { greens, egg, cherry, mozzarella, walnut, lardon } = food.groups;
        assert.equal(egg.parts.length, 2);
        const before = [...food.records.values()].map((p) => p.mesh.matrix.clone());
        const action = unpacking(detail);
        for (const t of [0, 0.74, 1.26, 2.5, 3.12, 5]) action.seek(t);
        assert.equal(detail.pack.lid.visible, false);
        detail.model.updateMatrixWorld(true);
        if (type === 'rampon') {
          assert.equal(walnut.parts.filter((p) => !p.item.fragment).length, 3);
          assert.equal(walnut.parts.filter((p) => p.item.fragment).length, 3);
          assert.equal(lardon.parts.length, 36);
          assert.ok(
            lardon.parts.filter(
              ({
                item: {
                  size: [w, h, l],
                },
              }) => l > 2.4 * w && l > 6 * h,
            ).length > 8,
          );
          assert.equal(food.drops.filter((d) => d.oil).length, 2);
          assert.equal(food.drops.length, 9);
          if (variant === 0) checkLeafOrder(greens);
        } else {
          assert.deepEqual(food.recipe, base);
          assert.equal(cherry.parts.length, [7, 6, 7][variant]);
          assert.equal(mozzarella.parts.length, 9);
          assert.ok(
            cherry.parts.every((p) => p.mesh.children.filter((c) => c.material === materials.gel).length === 1),
          );
          assert.equal(food.drops.length, 42);
          assert.ok(food.drops.every((d) => !food.records.get(d.host).item.cutUp));
        }
        for (const drop of food.drops) {
          const anchor = food.records.get(drop.host).mesh;
          assert.strictEqual(drop.mesh.parent, anchor);
          point.fromBufferAttribute(anchor.geometry.attributes.position, drop.mesh.userData.hostVertex);
          assert.ok(point.distanceTo(drop.mesh.position) < drop.radius * 0.136);
        }
        const all = Array.from(food.records.values());
        let gap = 1,
          highest = -1;
        for (const [i, record] of all.entries()) {
          if (i < food.recipe.items.length) assert.ok(food.records.has(record.support), record.key);
          record.mesh.traverse((m) => {
            const g = m.geometry,
              p = g.attributes.position;
            for (let j = 0; j < p.count; j += 3) {
              point.fromBufferAttribute(p, j).applyMatrix4(m.matrixWorld);
              highest = Math.max(highest, point.y);
              gap = Math.min(gap, insideRadius(point.y) - Math.hypot(point.x, point.z));
            }
          });
        }
        assert.ok(highest < lidClearance() && gap > 0);
        for (const t of [3.2, 2.65, 2.08, 0.56, 0]) action.seek(t);
        assert.ok(detail.pack.lid.visible && detail.pack.strip.visible);
        assert.ok(
          all.every((record, i) => record.mesh.matrix.equals(before[i]) && record.mesh.matrix.equals(record.rest)),
        );
        assert.deepEqual(template.recipe, old);
        assert.strictEqual(template, shelf.templates[type].variant(piece));
      } finally {
        detail.dispose();
      }
    });
  }
test('narrow screen, front-right mâche remains in the same vertical order', async () => {
  const piece = { id: 'review-small', type: 'rampon', variant: 0 };
  const detail = await createDetailedSalad(piece, shelf.templates.rampon.variant(piece), {
    fresh: true,
    quality: false,
  });
  try {
    detail.model.updateMatrixWorld(true);
    checkLeafOrder(detail.food.groups.greens);
  } finally {
    detail.dispose();
  }
});

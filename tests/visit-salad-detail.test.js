import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { pieceTemplate } from '../src/features/visit/groceries/stockMeshes.js';
import { insideRadius, lidClearance } from '../src/features/visit/room/saladBowls/dimensions.js';
import { createSaladShelf } from '../src/features/visit/room/saladBowls/shelf.js';
import { saladRecipe, variantOf } from '../src/features/visit/room/saladBowls/recipes.js';
import { createDetailedSalad } from '../src/features/visit/room/saladBowls/inspection/index.js';

const shelf = createSaladShelf();
test.after(() => shelf.dispose());

for (const type of ['rampon', 'bianca'])
  for (let variant = 0; variant < 3; variant++) {
    test(
      type + ' ' + variant + ' retains the physical poses, folded leaves, wet cut surfaces and clearance',
      async () => {
        const piece = { id: 'sample-' + variant, type, variant };
        const template = pieceTemplate(shelf.templates, piece);
        const detail = await createDetailedSalad(piece, template);
        try {
          const { food, pack, model } = detail;
          assert.equal(detail.variant, variantOf(piece));
          assert.deepEqual(food.recipe, template.recipe);
          assert.deepEqual(food.recipe, saladRecipe(piece));
          assert.equal(Object.keys(food.groups).length, 4);
          const { egg, cherry, mozzarella, walnut, lardon, greens } = food.groups;
          assert.equal(egg.parts.length, 2);
          assert.equal(
            greens.parts.some((part) => part.item.kind === 'bed'),
            false,
          );
          assert.ok(greens.parts.some((p) => p.item.kind === 'lower-leaf'));
          if (type === 'rampon') {
            assert.equal(walnut.parts.length, [11, 13, 10][variant]);
            assert.equal(lardon.parts.length, 36);
            assert.equal(food.drops.filter((d) => d.oil).length, 2);
            assert.equal(food.drops.filter((d) => !d.oil).length, 7);
          } else {
            assert.equal(mozzarella.parts.length, 9);
            assert.equal(cherry.parts.length, [7, 6, 7][variant]);
            assert.equal(cherry.parts.filter((p) => !p.item.cutUp).length, 2);
            for (const { mesh } of cherry.parts) {
              const labels = mesh.geometry.attributes.grain;
              const kinds = new Set();
              for (let i = 0; i < labels.count; i++) kinds.add(labels.getZ(i));
              assert.ok([9, 10, 11].every((n) => kinds.has(n)));
              assert.equal(mesh.children.filter((o) => o.material === detail.materials.gel).length, 1);
            }
          }
          assert.equal(pack.sign, type === 'rampon' ? -1 : 1);
          for (let name of ['label', 'stamp', 'band', 'seal']) {
            const src = template.components.find((p) => p.name === name);
            assert.equal(model.getObjectByName(name).material.map, src.material.map);
          }
          assert.equal(pack.lid.children.length, 5);
          const before = [...food.records.values()].map((part) => part.mesh.matrix.clone());
          detail.covered(false);
          model.updateMatrixWorld(true);
          const v = new T.Vector3(),
            expect = new T.Matrix4();
          let maxY = 0,
            minY = 1,
            wall = 1,
            total = 0;
          for (const [i, part] of [...food.records.values()].entries()) {
            const { key, mesh, rest, item } = part;
            assert.equal(mesh.name, key);
            assert.ok(mesh.matrix.equals(rest) && mesh.matrix.equals(before[i]));
            expect.makeRotationFromEuler(new T.Euler(...item.rotation, 'YXZ')).setPosition(...item.position);
            assert.ok(expect.equals(rest));
            if (i < food.recipe.items.length) assert.ok(food.records.has(part.support));
            mesh.traverse((m) => {
              const { geometry } = m;
              const p = geometry.attributes.position;
              total += p.count;
              for (let k = 0; k < p.count; k++) {
                v.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld);
                maxY = Math.max(maxY, v.y);
                minY = Math.min(minY, v.y);
                wall = Math.min(wall, insideRadius(v.y) - Math.hypot(v.x, v.z));
              }
              for (const a of Object.values(geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
            });
          }
          assert.ok(total > 200000);
          assert.ok(maxY < lidClearance() && minY >= detail.size.floor - 1e-6 && wall > 0.0003);
          for (const drop of food.drops) {
            assert.equal(drop.mesh.parent, food.records.get(drop.host).mesh);
            const host = drop.mesh.parent.geometry.attributes.position;
            const vertex = v.fromBufferAttribute(host, drop.mesh.userData.hostVertex);
            assert.ok(vertex.distanceTo(drop.mesh.position) < 0.00003);
          }
        } finally {
          detail.dispose();
        }
      },
    );
  }

test('custom scale applied once, no ownership of shelf buffers or artwork after cancellation', async () => {
  const kit = createSaladShelf({ diameter: 0.179, bodyHeight: 0.055 });
  const p = { type: 'rampon', id: 'trial' },
    template = pieceTemplate(kit.templates, p);
  let released = 0;
  for (const { geometry, material } of template.batches.values()) {
    for (const target of [geometry, material, material.map]) target?.addEventListener('dispose', () => released++);
  }
  const ac = new AbortController();
  await assert.rejects(createDetailedSalad(p, template, { signal: ac.signal, yieldTask: async () => ac.abort() }), {
    name: 'AbortError',
  });
  const unit = await createDetailedSalad(p, template, { quality: false });
  assert.deepEqual(unit.model.scale.toArray(), template.size.scale);
  const item = unit.food.groups.egg.parts[0];
  unit.model.updateMatrixWorld(true);
  const pose = new T.Vector3().setFromMatrixPosition(item.mesh.matrixWorld);
  assert.ok(Math.abs(pose.y - item.item.position[1] * 1.1) < 1e-8);
  const own = new Set();
  unit.model.traverse((o) => {
    if (o.isMesh) {
      own.add(o.geometry);
      own.add(o.material);
    }
  });
  let count = 0;
  for (const resource of own) resource.addEventListener('dispose', () => count++);
  unit.dispose();
  unit.dispose();
  assert.equal(count, own.size);
  assert.equal(released, 0);
  assert.equal(pieceTemplate(kit.templates, p), template);
  kit.dispose();
  assert.ok(released > 0);
});

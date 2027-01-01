import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { createSaladShelf } from '../src/features/visit/room/saladBowls/shelf.js';
import { createDetailedSalad } from '../src/features/visit/room/saladBowls/inspection/index.js';

// A shell has no cut edges, no duplicated reverse faces or loose chips.
// Edge multiplicity alone would miss a disconnected cap and pinched vertices.
function closedKernel(geometry) {
  const { position, normal, chart, patina, sky } = geometry.attributes;
  const n = position.count;
  for (const a of [normal, chart, patina, sky]) {
    assert.equal(a.count, n);
    assert.ok(a.array.every(Number.isFinite));
  }
  assert.ok(sky.array.every((v) => v >= 0 && v <= 1.000001));
  const edges = new Set();
  const faces = geometry.index.array;
  const root = Int32Array.from({ length: n }, (_, i) => i);
  const find = (i) => {
    while (root[i] !== i) {
      root[i] = root[root[i]];
      i = root[i];
    }
    return i;
  };
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  let volume = 0;
  for (let i = 0; i < faces.length; i += 3) {
    a.fromBufferAttribute(position, faces[i]);
    b.fromBufferAttribute(position, faces[i + 1]);
    c.fromBufferAttribute(position, faces[i + 2]);
    volume += a.dot(b.cross(c));
    for (let j = 0; j < 3; j++) {
      const u = faces[i + j],
        v = faces[i + ((j + 1) % 3)];
      assert.notEqual(u, v);
      const key = u * n + v;
      assert.ok(!edges.has(key));
      edges.add(key);
      root[find(u)] = find(v);
    }
  }
  for (const key of edges) assert.ok(edges.has((key % n) * n + Math.floor(key / n)));
  assert.equal(new Set(root.map((_, i) => find(i))).size, 1);
  assert.equal(n - edges.size / 2 + faces.length / 3, 2);
  assert.ok(volume > 0);
}

test('Rampon · six closed walnut pieces, with the previous serving retained for comparison', async (t) => {
  const shelf = createSaladShelf();
  const piece = { id: 'walnut-check', type: 'rampon', variant: 0 };
  const template = shelf.templates.rampon.variant(piece);
  const before = await createDetailedSalad(piece, template, { fresh: true, previousWalnuts: true });
  t.after(() => {
    before.dispose();
    shelf.dispose();
  });
  const after = await createDetailedSalad(piece, template, { fresh: true });
  try {
    assert.deepEqual(after.food.recipe, before.food.recipe);
    assert.equal(after.food.records.size, before.food.records.size);
    const changed = [];
    for (const [key, current] of after.food.records) {
      const prev = before.food.records.get(key);
      assert.equal(current.support, prev.support);
      assert.ok(current.rest.equals(prev.rest));
      if (current.item.kind === 'walnut') {
        assert.strictEqual(prev.mesh.material, before.materials.flesh);
        assert.notStrictEqual(current.mesh.material, after.materials.flesh);
        closedKernel(current.mesh.geometry);
        changed.push(current.mesh.geometry.index.count);
      } else {
        assert.deepEqual(current.mesh.geometry.index.array, prev.mesh.geometry.index.array, key);
        for (const [name, a] of Object.entries(prev.mesh.geometry.attributes))
          assert.deepEqual(current.mesh.geometry.attributes[name].array, a.array, key + ' ' + name);
      }
    }
    assert.equal(changed.length, 6);
    assert.equal(new Set(changed).size, 6);
    assert.deepEqual(
      after.food.drops.map((d) => [d.host, d.key]),
      before.food.drops.map((d) => [d.host, d.key]),
    );
    const material = after.food.groups.walnut.parts[0].mesh.material;
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    material.onBeforeCompile(shader);
    assert.strictEqual(shader.uniforms.cover, after.materials.cover);
    let freed = 0;
    shader.uniforms.kernelMap.value.addEventListener('dispose', () => freed++);
    after.dispose();
    after.dispose();
    assert.equal(freed, 1);
  } finally {
    after.dispose();
  }
});

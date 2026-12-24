import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { olivePieces, oliveSlots, oliveStand } from '../src/features/visit/groceries/layout.js';
import { makeOliveTemplates, oliveSizes } from '../src/features/visit/groceries/olives.js';
import { wallRadius } from '../src/features/visit/groceries/olivePackage.js';
import { pieceTemplate } from '../src/features/visit/groceries/stockMeshes.js';
import { createProductEditor } from '../src/features/visit/groceries/editor.js';

const ink = new THREE.Texture();
const templates = makeOliveTemplates({ material: (options) => new THREE.MeshStandardMaterial(options) }, ink);
const formats = {
  tray: [129, 115, 39], cup: [116, 110, 48], pot: [120, 112, 71], jar: [94, 91, 63],
};

test('each stocked variety has its own print, the same box dimensions and fruit inside its tapered wall', () => {
  const types = new Set(olivePieces.map((p) => p.type));
  assert.equal(olivePieces.length, 233);
  assert.equal(oliveSlots.length, 112);
  assert.equal(types.size, 17);
  assert.deepEqual(new Set(Object.keys(templates)), types);
  assert.equal(new Set([...types].map((type) => oliveSizes[type].tile)).size, types.size);
  const point = new THREE.Vector3();
  for (const type of types) {
    const { width, height, depth, shape } = oliveSizes[type];
    assert.deepEqual([width, depth, height].map((v) => Math.round(v * 1000)), formats[shape]);
    const power = { tray: 2.57, pot: 2.39, jar: 2, cup: 2 }[shape];
    for (const slot of [0, 1]) {
      const parts = [...pieceTemplate(templates, { type, slot, layer: 0 }).batches.values()];
      const print = parts.find(({ material }) => material.map === ink);
      assert.ok(print && print.material.alphaTest > 0);
      const { uv } = print.geometry.attributes;
      assert.ok(uv.array.every((v) => v >= 0 && v <= 1));
      const filling = parts.find(({ material }) => material.vertexColors);
      const { position, color } = filling.geometry.attributes;
      assert.equal(position.count, color.count);
      let top = 0, bottom = height, excess = 0;
      for (let j = 0; j < position.count; j++) {
        point.fromBufferAttribute(position, j);
        const r = (Math.abs(2 * point.x / width) ** power + Math.abs(2 * point.z / depth) ** power) ** (1 / power);
        excess = Math.max(excess, r - wallRadius(shape, point.y / height));
        top = Math.max(top, point.y);
        bottom = Math.min(bottom, point.y);
      }
      assert.equal(excess, 0, type);
      assert.ok(bottom > 0 && bottom < height * .1 && top > height * .8 && top < height, type);
    }
  }
});

test('all distances use complete triangles from the same fruit, marinade and container vertices', () => {
  const checked = new Set();
  for (const piece of olivePieces) {
    const model = pieceTemplate(templates, piece);
    for (const { geometry } of model.batches.values()) {
      const { medium, distant } = geometry.userData;
      if (!distant || checked.has(geometry)) continue;
      checked.add(geometry);
      assert.ok(geometry.index.count > medium.length && medium.length > distant.length);
      const count = geometry.attributes.position.count;
      for (const indices of [geometry.index.array, medium, distant]) {
        assert.ok(indices.length > 0 && indices.length % 3 === 0);
        assert.ok(indices.every((index) => index < count));
      }
      for (const attribute of Object.values(geometry.attributes)) {
        assert.equal(attribute.count, count);
        assert.ok(attribute.array.every(Number.isFinite));
      }
    }
  }
  // Two arrangements for each variety, plus the body and liquid of each format.
  assert.equal(checked.size, 2 * (Object.keys(oliveSizes).length + Object.keys(formats).length));
});

test('a pack keeps its filling through a move, a copy, and a switch to the distant view', () => {
  const root = new THREE.Group();
  const pieces = olivePieces.filter(({ id }) => id.startsWith('olive-pack-7:7:'));
  const editor = createProductEditor({
    root, pieces, templates, slots: oliveSlots, sizesByType: oliveSizes, initial: oliveStand, stacking: true,
    kind: 'olive-pack', proxy: new THREE.Group(), bounds: { left: -20, right: 20, front: 20, back: -20 },
  });
  const { id } = pieces[1];
  const source = pieceTemplate(templates, pieces[1]);
  const fill = [...source.batches.values()].find((part) => part.material.vertexColors);
  const mesh = root.children.find((node) => node.geometry.attributes.position === fill.geometry.attributes.position);
  assert.deepEqual(editor.record(), {});
  const record = { [id]: { slot: '7:8:1', yaw: Math.PI }, copy: { slot: '7:8:2', yaw: 0 } };
  // After the middle box moves the old top box settles by exactly one height.
  editor.load(record, { copy: id });
  assert.deepEqual(editor.record(), { ...record, [pieces[2].id]: { slot: '7:7:2', yaw: 0 } });
  const copy = root.getObjectByName('copy');
  assert.ok(copy.children.some((child) => child.geometry === fill.geometry));
  const camera = new THREE.PerspectiveCamera();
  function count(distance) {
    camera.position.copy(mesh.boundingSphere.center);
    camera.position.z += distance;
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    mesh.onBeforeRender({ domElement: { height: 960 } }, null, camera);
    return mesh.geometry.drawRange.count;
  }
  const full = count(.7);
  assert.equal(full, fill.geometry.index.count);
  const middle = count(2);
  const far = count(16);
  assert.ok(far > 0 && far < middle && middle < full);
  camera.zoom = 4;
  assert.equal(count(2), full);
  camera.zoom = 1;
  assert.ok(mesh.geometry.index.array.every((i) => i < mesh.geometry.attributes.position.count));
  assert.equal(count(.7), full);
  editor.preview(1, null);
  editor.load({});
  assert.deepEqual(editor.record(), {});
  assert.equal(root.getObjectByName('copy'), undefined);
  editor.dispose();
});

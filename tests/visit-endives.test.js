import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Model, randomSource } from '../src/features/visit/model.js';
import { endive } from '../src/features/visit/salads/miniEndives.js';
import { saladTypes } from '../src/features/visit/salads/layout.js';
import { packEndives } from '../src/features/visit/room/emballages/endives.js';

function crates(mini) {
  const materials = Object.fromEntries(['paper', 'ink', 'film', 'leaf', 'contact'].map((name) =>
    [name, new THREE.MeshStandardMaterial({ name })]));
  const index = saladTypes.indexOf(mini ? 'mini-endive' : 'endive');
  const model = new Model();
  packEndives(model, materials, mini, randomSource(7437 + index * 609));
  return model.finish().children;
}

test('December endive displays keep their packing, sit on the crate floor and clear the price cards', () => {
  for (const mini of [false, true]) {
    const boxes = [];
    let reverse = 0;
    const meshes = crates(mini);
    for (const mesh of meshes.filter((mesh) => mesh.material.name === 'film')) {
      const { geometry } = mesh;
      for (const attribute of Object.values(geometry.attributes)) assert.ok(attribute.array.every(Number.isFinite));
      for (let i = 0; i < mesh.count; i++) {
        const matrix = new THREE.Matrix4();
        mesh.getMatrixAt(i, matrix);
        if (matrix.elements[5] < 0) reverse++;
        const box = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position.clone().applyMatrix4(matrix));
        assert.ok(Math.abs(box.min.y - 0.0265) < 1e-6);
        assert.ok(box.min.x > -0.18 && box.max.x < 0.18);
        assert.ok(box.min.z > -0.278 && box.max.z < 0.278);
        assert.ok(box.max.y < 0.125);
        assert.ok(box.max.y < 0.0945 || box.min.z > -0.2565);
        assert.ok(boxes.every((other) => !box.intersectsBox(other)));
        boxes.push(box);
      }
    }
    assert.equal(boxes.length, mini ? 4 : 6);
    assert.equal(reverse, mini ? 0 : 3);
  }
});

test('each Crunchi tray has six separate, supported heads between the cardboard walls', () => {
  const stride = endive(randomSource(0)).reduce((sum, part) => sum + part.attributes.position.count, 0);
  for (const mesh of crates(true).filter((mesh) => mesh.material.name === 'leaf')) {
    const { position } = mesh.geometry.attributes;
    assert.equal(position.count, 6 * stride);
    let previous = -0.113;
    for (let i = 0; i < 6; i++) {
      const box = new THREE.Box3().setFromArray(position.array.subarray(i * stride * 3, (i + 1) * stride * 3));
      assert.ok(Math.abs(box.min.y - 0.0044) < 1e-6);
      assert.ok(box.min.x > -0.057 && box.max.x < 0.057);
      assert.ok(box.min.z >= previous && box.max.z < 0.113);
      previous = box.max.z;
    }
  }
});

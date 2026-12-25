import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Model } from '../src/features/visit/model.js';
import { crateTypes } from '../src/features/visit/carrot/layout.js';
import { finishDisplay } from '../src/features/visit/room/champignons/surface.js';
import { createBeanPacks } from '../src/features/visit/room/emballages/beans.js';

const fill = createBeanPacks({
  textures: { 'bean-print': new THREE.Texture() },
  material: (options) => new THREE.MeshStandardMaterial(options),
});

function crate(index) {
  const model = new Model();
  fill(model, index);
  return finishDisplay(model, 'beans', {}, true);
}

test('the three bean crates each keep four supported, separate trays and labels at both distances', () => {
  const indices = crateTypes.flatMap((type, index) => type === 'beans' ? [index] : []);
  assert.deepEqual(indices, [5, 10, 11]);
  for (const index of indices) {
    const group = crate(index);
    const board = group.children.find((mesh) => mesh.isInstancedMesh);
    assert.equal(board.count, 4);
    for (const { object } of group.children.find((child) => child.isLOD).levels) {
      const film = object.children.find((mesh) => mesh.material.transparent);
      const label = object.children.find((mesh) => mesh.geometry.name.includes('500 g'));
      assert.equal(film.count, 4);
      assert.equal(label.count, 4);
      const positions = new Set();
      for (let i = 0; i < 4; i++) {
        const matrix = new THREE.Matrix4();
        board.getMatrixAt(i, matrix);
        assert.ok(Math.abs(matrix.elements[13] - 0.0265) < 1e-7);
        const sx = Math.sign(matrix.elements[12]), sz = Math.sign(matrix.elements[14]);
        positions.add(sx + '/' + sz);
        for (const mesh of [board, film, label]) {
          mesh.getMatrixAt(i, matrix);
          mesh.geometry.computeBoundingBox();
          const { min, max } = mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
          assert.ok(sx * min.x > 0 && sx * max.x > 0 && min.x > -0.18 && max.x < 0.18);
          assert.ok(sz * min.z > 0 && sz * max.z > 0 && min.z > -0.278 && max.z < 0.278);
          assert.ok(min.y >= 0.026499 && max.y < 0.143);
        }
      }
      assert.equal(positions.size, 4);
    }
  }
});

test('the pods rest on the inner floor and stay under the stretched film', () => {
  const lod = crate(5).children.find((child) => child.isLOD);
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  const point = new THREE.Vector3();
  for (const { object } of lod.levels) {
    const wrap = object.children.find((mesh) => mesh.material.transparent);
    const sheet = new THREE.Mesh(wrap.geometry, wrap.material);
    const pods = object.children.filter((mesh) => mesh.geometry.name === 'Haricots verts');
    assert.equal(pods.reduce((total, mesh) => total + mesh.count, 0), 4);
    for (const { geometry } of pods) {
      geometry.computeBoundingBox();
      assert.ok(Math.abs(geometry.boundingBox.min.y - 0.001) < 1e-7);
      const { position } = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i);
        const taper = Math.min(1, (point.y - 0.001) / 0.043);
        const dx = 0.117 + 0.01 * taper - Math.abs(point.x);
        const dz = 0.065 + 0.01 * taper - Math.abs(point.z);
        assert.ok(dx > 0 && dz > 0 && dx + dz > 0.009 + 0.004 * taper);
        if (point.y < 0.044) continue;
        ray.ray.origin.set(point.x, 0.1, point.z);
        assert.ok(ray.intersectObject(sheet)[0].point.y > point.y);
      }
    }
  }
});

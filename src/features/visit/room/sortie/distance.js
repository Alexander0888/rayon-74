import * as THREE from 'three';
import { Model, box } from '../../model.js';
import { reduceDistantCrate } from '../choux/distance.js';

const lowCylinder = new THREE.CylinderGeometry(1, 1, 1, 9);
// At the other end of the aisle a bottle is a few pixels across. Keep every
// instance on its shelf, batching solid colours together. Printed covers,
// wood, large curved pieces and transparent guards retain their materials.
export function displayAtDistance(model, m, id, fixed) {
  if (model.batches.size < 4 || id === 'sortie-tapis' || id.startsWith('sortie-portique-')) return model;
  const node = model.finish(id, !fixed);
  const size = new THREE.Vector3(), center = new THREE.Vector3();
  const near = new THREE.Group(), far = new Model();
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  for (const mesh of [...node.children]) {
    const { geometry, material } = mesh;
    if (geometry.userData.grid || material === m.led || material === m.cool || material === m.light) continue;
    if (material.map || material.transparent) {
      // Price cards and the little shadows under pastries disappear first.
      if (id !== 'sortie-four' || geometry.type !== 'PlaneGeometry' || !material.transparent) continue;
      mesh.getMatrixAt(0, matrix);
      if (size.setFromMatrixColumn(matrix, 0).length() > .25) continue;
      near.add(mesh);
      continue;
    }
    const round = geometry.type === 'CylinderGeometry' || geometry.type === 'LatheGeometry';
    if (geometry !== box && !round && geometry.type !== 'DodecahedronGeometry') continue;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    geometry.boundingBox.getSize(size);
    geometry.boundingBox.getCenter(center);
    if (round && mesh.count < 3) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      if (mesh.instanceColor) mesh.getColorAt(i, tint);
      else tint.setHex(0xffffff);
      const bound = matrix.getMaxScaleOnAxis() * Math.max(size.x, size.y, size.z);
      if (bound < .026) continue;
      const part = new Model(far.batches, matrix);
      const scale = round ? [size.x / 2, size.y, size.z / 2] : size.toArray();
      part.put(round ? lowCylinder : box, m.plain, center.toArray(), scale, undefined, tint.multiply(material.color).getHex());
    }
    near.add(mesh);
  }
  if (id === 'sortie-four') reduceDistantCrate(node);
  if (near.children.length) {
    const levels = new THREE.LOD();
    const coarse = far.finish(id + ' · distant', !fixed);
    coarse.visible = false;
    levels.addLevel(near, 0);
    levels.addLevel(coarse, 7.4, .056);
    node.add(levels);
  }
  return node;
}

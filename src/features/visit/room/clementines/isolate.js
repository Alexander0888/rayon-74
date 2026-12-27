import * as THREE from 'three';
import { crateShadows } from '../choux/shelter.js';
import { contactLight } from '../agrumes/contacts.js';
import { contactField } from './materials.js';
import { clementineSkin } from './rind.js';
import { specimen } from './specimen.js';

// Keep the original local matrix, including its translation. The shelf
// shader derives both its pigment and its atlas coordinates from it.
function batch(mesh, indices, material = mesh.material) {
  const geometry = mesh.geometry.clone();
  for (const [name, a] of Object.entries(mesh.geometry.attributes)) {
    if (!a.isInstancedBufferAttribute) continue;
    const values = new Float32Array(indices.length * a.itemSize);
    indices.forEach((id, j) => values.set(a.array.subarray(id * a.itemSize, (id + 1) * a.itemSize), j * a.itemSize));
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(values, a.itemSize));
  }
  const copy = new THREE.InstancedMesh(geometry, material, indices.length);
  const matrix = new THREE.Matrix4(), colour = new THREE.Color();
  indices.forEach((id, j) => {
    mesh.getMatrixAt(id, matrix);
    copy.setMatrixAt(j, matrix);
    if (mesh.instanceColor) {
      mesh.getColorAt(id, colour);
      copy.setColorAt(j, colour);
    }
  });
  copy.receiveShadow = mesh.receiveShadow;
  copy.castShadow = mesh.castShadow;
  return copy;
}

function discard(group) {
  group.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    mesh.dispose();
    mesh.geometry.dispose();
  });
}

// A second, compacted LOD for the two frozen passes only. No zero scales,
// changes to shared instance buffers, or dark holes in copies of the crate.
// Rebuild the canopy AND the four closest neighbours without the six parts.
export function withoutFruit(source, lod, skin) {
  const textures = {}, stock = { textures, material: options => new THREE.MeshStandardMaterial(options) };
  const flesh = clementineSkin(stock, skin.map, skin.normalMap, contactField);
  const shade = crateShadows(stock, flesh, contactField);
  const other = new THREE.LOD();
  for (const { object, distance, hysteresis } of lod.levels) {
    const layer = new THREE.Group();
    for (const mesh of object.children) {
      const keep = [];
      for (let i = 0; i < mesh.count; i++) {
        if (!mesh.userData.parts?.[i]?.startsWith(specimen.id + '/')) keep.push(i);
      }
      if (keep.length) layer.add(batch(mesh, keep, mesh.material === skin ? flesh : mesh.material));
    }
    layer.visible = object.visible;
    other.addLevel(layer, distance, hysteresis);
  }
  const [high, low] = other.children;
  shade(high);
  high.children.forEach((mesh, i) => {
    const origin = mesh.geometry.attributes.binOrigin;
    if (origin) low.children[i].geometry.setAttribute('binOrigin', origin);
  });
  const group = new THREE.Group();
  group.add(other);
  contactLight(group, flesh);
  return {
    capture(draw) {
      const visible = lod.visible;
      try {
        lod.visible = false;
        source.add(group);
        group.updateWorldMatrix(true, true);
        draw();
      } finally {
        group.removeFromParent();
        lod.visible = visible;
      }
    },
    dispose() {
      discard(group);
      flesh.dispose();
      textures[contactField.textureName].dispose();
    },
  };
}

export function isolate(parts) {
  const model = new THREE.Group();
  const matrix = new THREE.Matrix4(), basis = new THREE.Matrix4();
  parts.peel.mesh.getMatrixAt(parts.peel.index, matrix);
  basis.extractRotation(matrix).copyPosition(matrix);
  const local = basis.clone().invert();
  const picked = {}, outline = [];
  for (const [key, part] of Object.entries(parts)) {
    const { mesh, index } = part;
    const copy = batch(mesh, [index]);
    const placement = new THREE.Matrix4();
    mesh.getMatrixAt(index, placement);
    const pos = new THREE.Vector3().setFromMatrixPosition(placement);
    const seed = THREE.MathUtils.euclideanModulo(pos.dot(new THREE.Vector3(71.4, 38.5, 54.2)), 1);
    const colour = new THREE.Color();
    if (mesh.instanceColor) mesh.getColorAt(index, colour);
    const relative = local.clone().multiply(placement);
    const vertices = mesh.geometry.attributes.position;
    for (let j = 0; j < vertices.count; j++) {
      outline.push(new THREE.Vector3().fromBufferAttribute(vertices, j).applyMatrix4(relative));
    }
    copy.matrixAutoUpdate = false;
    copy.matrix.copy(local);
    model.add(copy);
    picked[key] = { ...part, placement, relative, copy, seed, colour };
  }
  return { model, basis, local, outline, picked, dispose: () => discard(model) };
}

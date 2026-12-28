import * as THREE from 'three';
import { box, rounded } from '../model.js';

// One bit per crate, one pair of translations per bit. The original
// instance matrices stay in crate space. Baking them into world space
// changes rounding at seams between the thin rails and the corners.
const capacity = 32;
const originalId = material => material.userData.crateMaterialId ?? material.id;

// Keep Three's opaque order, including the original position of the
// plastic material relative to the fruit, labels and cabinet.
function opaqueOrder(a, b) {
  return a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder ||
    originalId(a.material) - originalId(b.material) || a.materialVariant - b.materialVariant ||
    a.z - b.z || a.id - b.id;
}

function translatedMaterial(source, origins, viewOrigins) {
  const material = source.clone();
  material.userData.crateMaterialId = source.id;
  material.customProgramCacheKey = () => source.customProgramCacheKey() + '-rack';
  material.onBeforeCompile = function (shader, renderer) {
    source.onBeforeCompile.call(this, shader, renderer);
    shader.uniforms.crateOrigins = { value: origins };
    shader.uniforms.crateViewOrigins = { value: viewOrigins };
    shader.vertexShader = `
      attribute float crateIndex;
      uniform vec3 crateOrigins[${capacity}], crateViewOrigins[${capacity}];
    ` + shader.vertexShader.replace('#include <project_vertex>', `
      mat4 crateView = modelViewMatrix;
      crateView[3].xyz = crateViewOrigins[int(crateIndex)];
      ${THREE.ShaderChunk.project_vertex.replaceAll('modelViewMatrix', 'crateView')}
    `).replace('#include <worldpos_vertex>', `
      mat4 crateWorld = modelMatrix;
      crateWorld[3].xyz = crateOrigins[int(crateIndex)];
      ${THREE.ShaderChunk.worldpos_vertex.replaceAll('modelMatrix', 'crateWorld')}
    `);
  };
  return material;
}

function sameBasis(a, b) {
  for (let i = 0; i < 12; i++) if (a.elements[i] !== b.elements[i]) return false;
  return true;
}

function createBatch(sources, collect) {
  const first = sources[0];
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(first.geometry.index);
  for (const [key, attribute] of Object.entries(first.geometry.attributes)) geometry.setAttribute(key, attribute);
  const size = sources.reduce((total, mesh) => total + mesh.count, 0);
  const index = new THREE.InstancedBufferAttribute(new Float32Array(size), 1);
  geometry.setAttribute('crateIndex', index);
  const origins = new Float32Array(capacity * 3), viewOrigins = new Float32Array(capacity * 3);
  const material = translatedMaterial(first.material, origins, viewOrigins);
  const draw = new THREE.InstancedMesh(geometry, material, size);
  draw.matrixAutoUpdate = false;
  draw.matrix.copy(first.matrixWorld);
  draw.receiveShadow = first.receiveShadow;
  draw.raycast = () => {}; // Only the originals participate in picking and collisions.
  if (!first.boundingSphere) first.computeBoundingSphere();
  draw.boundingSphere = first.boundingSphere.clone(); // Sort adjacent rails and corners as in the first crate.

  let mask = 0, previous = 0;
  sources.forEach((mesh, i) => {
    const { count, material, geometry, instanceMatrix } = mesh;
    const { version } = instanceMatrix;
    collect.set(mesh, () => {
      // A crate rotated in the editor, put on the floor or modified in
      // place can immediately use its regular draw, including during drag.
      if (mesh.material !== material || !material.visible || mesh.geometry !== geometry || mesh.instanceColor ||
          mesh.count !== count || mesh.instanceMatrix !== instanceMatrix || instanceMatrix.version !== version ||
          !sameBasis(mesh.matrixWorld, draw.matrix)) return false;
      mask |= 1 << i;
      return true;
    });
  });

  // The batch layer is visited after the real crates. Their regular
  // visibility and per-mesh frustum checks determine membership this frame.
  draw.intersectsFrustum = () => {
    if (!mask) return false;
    if (previous === mask) return true;
    previous = mask;
    draw.count = 0;
    for (let i = 0; i < sources.length; i++) {
      if (!(mask & (1 << i))) continue;
      const mesh = sources[i];
      draw.instanceMatrix.array.set(mesh.instanceMatrix.array, draw.count * 16);
      index.array.fill(i, draw.count, draw.count + mesh.count);
      draw.count += mesh.count;
    }
    index.needsUpdate = draw.instanceMatrix.needsUpdate = true;
    return true;
  };
  const point = new THREE.Vector3();
  draw.onBeforeRender = (renderer, scene, camera) => {
    for (let i = 0; i < sources.length; i++) {
      if (!(mask & (1 << i))) continue;
      point.setFromMatrixPosition(sources[i].matrixWorld).toArray(origins, i * 3);
      point.applyMatrix4(camera.matrixWorldInverse).toArray(viewOrigins, i * 3);
    }
  };
  return { draw, reset() { mask = 0; } };
}

export function createCrateBatches(scene, renderer, editors) {
  const groups = new Map(), collect = new Map(), batches = [];
  for (const editor of editors) {
    for (const crate of editor.rackModels ?? []) {
      // Only immutable, uncoloured, opaque shells. Keep the contents,
      // LODs, inspection targets and editable copies on their normal path.
      for (const mesh of crate.children) {
        if (!mesh.isInstancedMesh || !mesh.frustumCulled || mesh.instanceColor || mesh.userData.parts ||
            !mesh.material.isMeshStandardMaterial || mesh.instanceMatrix.usage !== THREE.StaticDrawUsage ||
            (mesh.geometry !== box && mesh.geometry !== rounded) || mesh.material.transparent ||
            mesh.material.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ||
            mesh.renderOrder || mesh.count !== mesh.instanceMatrix.count) continue;
        const basis = mesh.matrixWorld.elements.slice(0, 12);
        const key = [mesh.material.id, mesh.geometry.id, mesh.receiveShadow, ...basis].join(',');
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(mesh);
      }
    }
  }
  const layer = new THREE.Group();
  layer.visible = false;
  for (const meshes of groups.values()) {
    for (let i = 0; i + 2 < meshes.length; i += capacity) {
      const batch = createBatch(meshes.slice(i, i + capacity), collect);
      layer.add(batch.draw);
      batches.push(batch);
    }
  }
  scene.add(layer);
  renderer.setOpaqueSort(opaqueOrder);
  return {
    collect,
    begin() {
      for (const batch of batches) batch.reset();
      layer.visible = true;
    },
    end() { layer.visible = false; },
    dispose() {
      layer.removeFromParent();
      renderer.setOpaqueSort(null);
      for (const { draw } of batches) {
        draw.dispose();
        draw.geometry.dispose();
        draw.material.dispose();
      }
    },
  };
}

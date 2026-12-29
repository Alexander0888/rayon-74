import * as THREE from 'three';

export function pieceTemplate(templates, piece) {
  const model = templates[piece.type];
  return model.variant?.(piece) ?? model;
}

// Three index ranges share the same buffers, poses and instance colours. Only
// the stand batch switches detail. A loose copy keeps its own full mesh.
function distanceDetail(mesh) {
  const source = mesh.geometry;
  const { medium, distant: far } = source.userData;
  if (!far) return;
  const full = source.index.array;
  const farOffset = full.length + medium.length;
  const index = new Uint16Array(farOffset + far.length);
  index.set(full);
  index.set(medium, full.length);
  index.set(far, farOffset);
  const geometry = new THREE.BufferGeometry();
  for (const [key, attr] of Object.entries(source.attributes)) geometry.setAttribute(key, attr);
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  // Offsets identify the actual LOD selected by the draw callback.
  geometry.userData.detailOffsets = [0, full.length, farOffset];
  geometry.setDrawRange(0, full.length);
  mesh.geometry = geometry;
  const bounds = new THREE.Sphere(), eye = new THREE.Vector3();
  mesh.onBeforeRender = (renderer, scene, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    bounds.copy(mesh.boundingSphere).applyMatrix4(mesh.matrixWorld);
    // Project a 2 cm olive at the nearest side of this batch. A tight
    // lens or a Retina canvas can reveal the pits from farther away.
    const distance = Math.max(.001, bounds.distanceToPoint(eye));
    const pixels = .01 * renderer.domElement.height * camera.projectionMatrix.elements[5] / distance;
    if (pixels < 9) geometry.setDrawRange(farOffset, far.length);
    else if (pixels < 29) geometry.setDrawRange(full.length, medium.length);
    else geometry.setDrawRange(0, full.length);
  };
}

// Одинаковые детали всех упаковок рисуются одной командой.
export function stockMeshes(root, pieces, templates) {
  const batches = new Map();
  const refs = pieces.map(() => []);
  pieces.forEach((piece, index) => {
    for (const [id, { geometry, material, entries }] of pieceTemplate(templates, piece).batches) {
      // Keep transparent shells and brine near their contents. A single
      // giant batch spans the entire stand, even for one package in view.
      const key = geometry.userData.distant && material.transparent ? id + piece.type : id;
      if (!batches.has(key)) batches.set(key, { geometry, material, entries: [] });
      const batch = batches.get(key);
      entries.forEach(([matrix, tint]) => {
        refs[index].push({ batch, slot: batch.entries.length, matrix });
        batch.entries.push(tint);
      });
    }
  });

  const dirty = new Set();
  const combined = new THREE.Matrix4(), bounds = new THREE.Sphere();
  for (const batch of batches.values()) {
    const { geometry, material, entries } = batch;
    const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
    distanceDetail(mesh);
    mesh.renderOrder = material.userData.stockOrder ?? 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = !material.transparent && material.userData.castShadow !== false;
    mesh.receiveShadow = !material.transparent;
    entries.forEach((tint, index) => {
      if (tint !== 0xffffff) mesh.setColorAt(index, new THREE.Color(tint));
    });
    batch.mesh = mesh;
    root.add(mesh);
  }

  return {
    // Consumers that split a batch for rendering can retain the product
    // association without guessing from a slot, material or draw order.
    forEachInstance(index, visit) {
      for (const { batch, slot } of refs[index]) visit(batch.mesh, slot);
    },
    raycast(index, caster, hits) {
      // Test just this product's instances, using the current draw range.
      for (const { batch, slot } of refs[index]) {
        const { mesh } = batch;
        const part = batch.picker ??= new THREE.Mesh(mesh.geometry, mesh.material);
        mesh.getMatrixAt(slot, part.matrixWorld);
        part.matrixWorld.premultiply(mesh.matrixWorld);
        part.raycast(caster, hits);
      }
    },
    set(index, pose, preview = false) {
      for (const { batch, slot, matrix } of refs[index]) {
        const { mesh } = batch;
        combined.multiplyMatrices(pose, matrix);
        mesh.setMatrixAt(slot, combined);
        if (preview) mesh.boundingSphere.union(bounds.copy(mesh.geometry.boundingSphere).applyMatrix4(combined));
        dirty.add(mesh);
      }
    },
    update(rebuild = false) {
      for (const mesh of dirty) {
        mesh.instanceMatrix.needsUpdate = true;
        if (rebuild) mesh.computeBoundingSphere();
      }
      dirty.clear();
    },
  };
}

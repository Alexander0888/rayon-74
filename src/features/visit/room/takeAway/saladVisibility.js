import { Box3, Frustum, Group, InstancedMesh, Matrix4, Vector3 } from 'three';
import { caseProfile, saladShelves } from './shelves.js';
import { packageSize } from './saladSample.js';

export const stockBounds = new Box3();
for (const shelf of saladShelves) {
  stockBounds.expandByPoint(new Vector3(shelf.left, shelf.y, -shelf.back));
  stockBounds.expandByPoint(new Vector3(shelf.right, shelf.y+shelf.clearance, -shelf.front));
}
stockBounds.expandByScalar(.001);

// Restrict the draw batches, not the editor stock. The latter keeps all
// physical indices, part matrices and picking surfaces in their original order.
export function saladVisibility(root, stock, pieces) {
  const layer = new Group();
  root.add(layer);
  const batches = [], references = new Map();
  for (let i = 0; i < pieces.length; i++) {
    stock.forEachInstance(i, (mesh, slot) => {
      if (!mesh.geometry.userData.detailOffsets) return;
      if (!references.has(mesh)) references.set(mesh, []);
      references.get(mesh)[slot] = i;
    });
  }
  for (const [source, indices] of references) {
    const geometry = source.geometry;
    const stops = [...geometry.userData.detailOffsets, geometry.index.count];
    const filling = !!geometry.attributes.salad;
    const levels = [0,1,2].map(level => {
      // Share both the vertex and index buffers. The range is set at draw
      // time, exactly as in the original unsplit stock.
      const mesh = new InstancedMesh(geometry, source.material, indices.length);
      mesh.renderOrder = source.renderOrder;
      mesh.receiveShadow = source.receiveShadow;
      mesh.frustumCulled = false;
      mesh.onBeforeRender = () => geometry.setDrawRange(stops[level], stops[level+1]-stops[level]);
      mesh.count = 0;
      mesh.userData.slots = [];
      layer.add(mesh);
      return mesh;
    });
    source.visible = false;
    batches.push({ source, filling, indices, levels, revision: -1 });
  }

  const clip = new Matrix4(), toLocal = new Matrix4(), frustum = new Frustum();
  const eye = new Vector3(), position = new Vector3(), box = new Box3();
  const detail = new Int8Array(pieces.length), buried = new Uint8Array(pieces.length);
  const sizes = pieces.map(packageSize);
  let previousPositions;
  const decks = [...saladShelves, { y: caseProfile.diffuser, lip: caseProfile.fascia + .012 }];

  // Hide a bowl only if rays to its entire box cross a solid shelf.
  // A conservative, inscribed rectangle excludes both mitres and the niche.
  function underShelf() {
    for (const { y, lip } of decks) {
      if (eye.y <= y + .03 || box.max.y >= y - .001) continue;
      const t = (eye.y - y) / (eye.y - box.max.y);
      const s = (eye.y - y) / (eye.y - box.min.y);
      const at = (p, q) => Math.min(p + t * (q - p), p + s * (q - p));
      if (at(eye.x,box.min.x) > .415 && at(-eye.x,-box.max.x) > -5.68 &&
          at(-eye.z,-box.max.z) > lip+.003 && at(eye.z,box.min.z) > -caseProfile.rear + .003) return true;
    }
    return false;
  }

  function update(camera, bufferHeight, matrices, positions, hidden) {
    camera.updateMatrixWorld();
    toLocal.copy(root.matrixWorld).invert();
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(toLocal);
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(root.matrixWorld);
    frustum.setFromProjectionMatrix(clip);
    layer.visible = frustum.intersectsBox(stockBounds);
    if (!layer.visible) return;
    if (previousPositions !== positions) {
      previousPositions = positions;
      const top = new Map();
      for (const p of positions) top.set(p.slot, Math.max(top.get(p.slot) ?? 0, p.layer));
      positions.forEach((p,i) => { buried[i] = p.layer < top.get(p.slot); });
    }
    const pixels = .5 * bufferHeight * camera.projectionMatrix.elements[5];
    for (let i = 0; i < pieces.length; i++) {
      const size = sizes[i];
      // The pose contains a yaw and translation. Bound the actual tray
      // at this angle, including turned rectangular packs.
      const m = matrices[i].elements;
      const rx = (size.diameter || Math.abs(m[0])*size.width + Math.abs(m[8])*size.depth) / 2 + .001;
      const rz = (size.diameter || Math.abs(m[2])*size.width + Math.abs(m[10])*size.depth) / 2 + .001;
      const h = size.height + .001;
      position.setFromMatrixPosition(matrices[i]);
      box.min.set(position.x-rx,position.y-.001,position.z-rz);
      box.max.set(position.x+rx,position.y+h,position.z+rz);
      const width = size.width * pixels / Math.max(.001,eye.distanceTo(position)-.05);
      detail[i] = !frustum.intersectsBox(box) || underShelf() ? -1 : width > 258 ? 0 : width > 88 ? 1 : 2;
    }
    for (const batch of batches) {
      const { source, indices, levels, filling } = batch;
      const changed = batch.revision !== source.instanceMatrix.version;
      batch.revision = source.instanceMatrix.version;
      for (const mesh of levels) {
        // A pose changes at every detail level, including levels that
        // have no visible instances in this frame. Invalidate all of them.
        if (changed) mesh.userData.slots.length = 0;
        mesh.userData.previousCount = mesh.count;
        mesh.count = 0;
      }
      const src = source.instanceMatrix.array;
      for (let slot = 0; slot < indices.length; slot++) {
        const i = indices[slot];
        if (i === hidden || detail[i] < 0) continue;
        // A second cup hides the top but not the food seen through the side.
        // Only the opaque kraft wall permits the coarsest filling underneath.
        const level = filling && buried[i] && sizes[i].support === 'bowl' ? 2 : detail[i];
        const mesh = levels[level];
        const dst = mesh.count++;
        const previous = mesh.userData.slots;
        if (previous[dst] === slot) continue;
        previous[dst] = slot;
        const array = mesh.instanceMatrix.array;
        for (let k=0; k<16; k++) array[dst*16+k] = src[slot*16+k];
        mesh.instanceMatrix.needsUpdate = true;
        mesh.boundingSphere = null;
      }
      for (const mesh of levels) {
        if (mesh.userData.previousCount !== mesh.count) mesh.boundingSphere = null;
        mesh.visible = !!mesh.count;
      }
    }
  }
  function dispose() {
    layer.removeFromParent();
    for (const mesh of layer.children) mesh.dispose();
  }
  return { update, dispose };
}

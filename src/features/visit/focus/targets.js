import * as THREE from 'three';

// Wheel openings must stay transparent to a ray. The editor's broad
// footprints (including the cart's own) cannot establish visibility.
// Only run this on down/up after a real trigger triangle has been hit.
export function visibleObstruction(world, source, ray, distance, camera) {
  const caster = new THREE.Raycaster(), hits = [], sphere = new THREE.Sphere();
  caster.ray.copy(ray);
  caster.camera = camera;
  caster.near = camera.near;
  caster.far = distance - .0001;
  function blocks(node) {
    if (node === source || !node.visible) return false;
    if (node.isMesh && node.layers.test(camera.layers) && node.material.visible !== false &&
        node.material.depthWrite !== false) {
      const bounds = node.isInstancedMesh ? node : node.geometry;
      if (!bounds.boundingSphere) bounds.computeBoundingSphere();
      sphere.copy(bounds.boundingSphere).applyMatrix4(node.matrixWorld);
      if (ray.origin.distanceTo(sphere.center) < caster.far + sphere.radius && ray.intersectsSphere(sphere)) {
        node.raycast(caster, hits);
        if (hits.length) return true;
      }
    }
    return node.children.some(blocks);
  }
  return blocks(world);
}

// A multi-part target resolves to a stable selection (one per wheel),
// so a gesture must end on the same visible mechanism it started on.
export function createTargetPicker(objects, blocked) {
  const caster = new THREE.Raycaster(), hits = [];
  return function pick(ray) {
    caster.ray.copy(ray);
    let best = Infinity, result = null;
    for (const target of objects) {
      const { source, trigger, triggers, resolve } = target;
      if (!source.visible) continue;
      hits.length = 0;
      const surfaces = triggers ?? [trigger];
      for (const mesh of surfaces) {
        if (mesh.visible && mesh.material.visible) caster.intersectObject(mesh, false, hits);
      }
      const hit = hits[0];
      if (!hit || hit.distance >= best) continue;
      const selected = resolve ? resolve(hit) : target;
      if (!selected) continue;

      // The other instances in a shared batch (for example, price clips)
      // have already participated in nearest-surface ordering above.
      source.traverseVisible(mesh => {
        if (mesh.isMesh && !surfaces.includes(mesh) && mesh.material.visible && !mesh.userData.floorContact) {
          caster.intersectObject(mesh, false, hits);
        }
      });
      if (hits[0] !== hit || blocked(selected, ray, hit.distance)) continue;
      best = hit.distance;
      result = selected;
    }
    hits.length = 0;
    return result;
  };
}

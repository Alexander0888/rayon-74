import * as THREE from 'three';

// A trigger can be a single part of a much larger subject. Test its real
// triangles first. Only a hit needs occlusion checks against the rest.
export function createTargetPicker(objects, blocked) {
  const caster = new THREE.Raycaster(), hits = [];
  return function pick(ray) {
    caster.ray.copy(ray);
    let best = Infinity, result = null;
    for (const target of objects) {
      const { source, trigger } = target;
      if (!source.visible || !trigger.visible || !trigger.material.visible) continue;
      hits.length = 0;
      const [hit] = caster.intersectObject(trigger, false, hits);
      if (!hit || hit.distance >= best || blocked(target, ray, hit.distance)) continue;

      // The back plate, fruit and frame can hide the printed face.
      source.traverseVisible((mesh) => {
        if (mesh.isMesh && mesh !== trigger && mesh.material.visible) caster.intersectObject(mesh, false, hits);
      });
      if (hits[0].object !== trigger) continue;
      best = hit.distance;
      result = target;
    }
    hits.length = 0;
    return result;
  };
}

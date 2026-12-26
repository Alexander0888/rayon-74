import * as THREE from 'three';

export function createTargets(objects, camera, canvas, blocked) {
  const ray = new THREE.Ray(), point = new THREE.Vector3();
  const pick = new THREE.Raycaster(), hits = [];
  const entries = objects.map((target) => ({ target, button: null, shown: false }));

  // Only a projected point per object on the normal render path. Raycast
  // the actual visible meshes (including the tag) on a confirmed tap only.
  function project(enabled) {
    canvas.removeAttribute('data-pin');
    for (const entry of entries) {
      const { target, button } = entry;
      if (!button) continue;
      button.removeAttribute('data-hover');
      point.copy(target.anchor).applyMatrix4(target.source.matrixWorld);
      const distance = point.distanceTo(camera.position);
      let show = enabled && target.source.visible && distance < target.range;
      if (show) {
        ray.origin.copy(camera.position);
        ray.direction.subVectors(point, ray.origin).normalize();
        point.project(camera);
        show = Math.abs(point.x) < .93 && Math.abs(point.y) < .92 && Math.abs(point.z) < 1 &&
          !blocked(target, ray, distance - .04, true);
      }
      if (show) {
        entry.x = (1 + point.x) / 2;
        entry.y = (1 - point.y) / 2;
        button.style.left = entry.x * 100 + '%';
        button.style.top = entry.y * 100 + '%';
      }
      if (button.hidden === show) button.hidden = !show;
      entry.shown = show;
    }
  }

  function hover(event) {
    let over = false;
    for (const { button, shown, x, y } of entries) {
      if (!shown || !button) continue;
      const near = Boolean(event) && Math.hypot(event.offsetX - x * canvas.clientWidth, event.offsetY - y * canvas.clientHeight) < 23;
      button.toggleAttribute('data-hover', near);
      over ||= near;
    }
    canvas.toggleAttribute('data-pin', over);
  }

  function nearby(ray) {
    return objects.some((target) => {
      point.copy(target.anchor).applyMatrix4(target.source.matrixWorld);
      return ray.distanceSqToPoint(point) < target.radius ** 2;
    });
  }

  function select(ray, ndc) {
    const { clientWidth: width, clientHeight: height } = canvas;
    pick.ray.copy(ray);
    let best = Infinity, result;
    for (const { target, shown, x, y } of entries) {
      if (!target.source.visible) continue;
      point.copy(target.anchor).applyMatrix4(target.source.matrixWorld);
      if (ray.distanceSqToPoint(point) > target.radius ** 2) continue;
      if (shown && Math.hypot(((ndc.x + 1) / 2 - x) * width, ((1 - ndc.y) / 2 - y) * height) <= 21) {
        return target;
      }
      hits.length = 0;
      target.source.traverseVisible((mesh) => {
        if (mesh.isMesh) pick.intersectObject(mesh, false, hits);
      });
      const hit = hits[0];
      if (hit && hit.distance < best && !blocked(target, ray, hit.distance)) {
        result = target;
        best = hit.distance;
      }
    }
    return result;
  }
  return { entries, project, nearby, hover, select };
}

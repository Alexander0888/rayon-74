import * as THREE from 'three';
import { wheels } from '../assembly.js';

export function capPoint(assembly, id, camera, result) {
  const stock = assembly.stock;
  const { x,y,z } = wheels.find(w => w.id === id);
  const eye = stock.worldToLocal(camera.position.clone());
  const sign = eye.z > z ? 1 : -1;
  const depth = sign === Math.sign(z) ? .083 : .053;
  return result.set(x,y-stock.position.y,z+sign*depth);
}

function region(hit) {
  if (!hit) return;
  const { object, instanceId } = hit;
  const { parts, seats } = object.userData;
  if (seats?.[instanceId]) return seats[instanceId];
  const id = parts?.[instanceId];
  if (id?.startsWith('wheel/') && (id.endsWith('/hub') || id.endsWith('/fastener'))) {
    return id.split('/',2).join('/');
  }
}

// Exact depth-tested rays on both ends of a tap. Touch tolerance is
// measured in CSS pixels around the *visible cap*, not a wheel proxy.
export function surfacePicker({ model, view }) {
  const ray = new THREE.Raycaster(), hits = [];
  return function first(p) {
    hits.length = 0;
    ray.setFromCamera(p, view);
    model.traverseVisible(mesh => {
      if (mesh.isMesh && mesh.material.visible && (mesh.userData.parts || mesh.material.depthWrite)) {
        ray.intersectObject(mesh,false,hits);
      }
    });
    return hits[0] ?? null;
  };
}

export function hubPicker(subject, pin = new THREE.Vector3(), first = surfacePicker(subject)) {
  const {assembly,view} = subject;
  const point = new THREE.Vector3();
  function remember(id, hit) {
    // Flash on the visible metal, including the back flange seen through
    // the spokes. The exact centre of the inner bore is occupied by an axle.
    pin.copy(hit.point).lerp(view.position,.002/Math.max(.01,hit.distance));
    assembly.stock.worldToLocal(pin);
    return id;
  }
  return function pick(p, pointerType, { width, height }, hit = first(p)) {
    const exact = region(hit);
    if (exact) return remember(exact,hit);
    if (pointerType !== 'touch') return null;
    const owner = hit?.object.userData.parts?.[hit.instanceId];
    if (hit && !owner?.startsWith('wheel/')) return null;
    let best = 11, result = null;
    for (const {id} of wheels) {
      capPoint(assembly,id,view,point);
      assembly.stock.localToWorld(point).project(view);
      if (Math.abs(point.x)>1 || Math.abs(point.y)>1 || Math.abs(point.z)>1) continue;
      const d = Math.hypot((p.x-point.x)*width,(p.y-point.y)*height)/2;
      if (d >= best) continue;
      const cap = first(point);
      if (region(cap) !== id || (hit && !owner.startsWith(id+'/') && hit.distance < cap.distance)) continue;
      best = d;
      result = remember(id,cap);
    }
    return result;
  };
}

import * as THREE from 'three';
import { readCentre, wheelPlane } from '../explode/rim.js';

export const wheelNames = {
  'wheel/front-left': 'Roue avant gauche',
  'wheel/front-right': 'Roue avant droite',
  'wheel/rear-left': 'Roue arrière gauche',
  'wheel/rear-right': 'Roue arrière droite',
};
export const wheelIds = Object.keys(wheelNames);

// Only the directly owned hub and spoke surfaces travel with a wheel.
// The axle cap and shackle are still visible but no longer attached.
export function detachedPicker(subject, first) {
  const { assembly, view } = subject;
  const point = new THREE.Vector3(), centre = new THREE.Vector3();
  function owner(hit) {
    const part = hit?.object.userData.parts?.[hit.instanceId];
    if (!part?.startsWith('wheel/')) return null;
    const id = part.split('/',2).join('/');
    if (part === id+'/hub') return id;
    if (!part.startsWith(id+'/spoke/')) return null;
    assembly.stock.worldToLocal(point.copy(hit.point));
    readCentre(assembly,id,centre);
    return Math.hypot(point.x-centre.x,point.y-centre.y) < .373 ? id : null;
  }

  // Project a point on the actual inner shoulder, not a disk at the
  // original spindle. Check every proposed target against the whole cart.
  function samples(id,size,visit) {
    const plane = wheelPlane(subject,id,size);
    const eye = assembly.stock.worldToLocal(view.position.clone());
    const sign = eye.z > plane.centre.z ? 1 : -1;
    for (const [x,y] of [[0,1],[0,-1],[1,0],[-1,0],[.707,.707],[-.707,-.707]]) {
      point.copy(plane.centre);
      point.x += x*.038;
      point.y += y*.038;
      point.z += sign*.025;
      assembly.stock.localToWorld(point).project(view);
      if (Math.abs(point.x)>1 || Math.abs(point.y)>1) continue;
      if (visit(point,plane)) return id;
    }
    return null;
  }

  function pick(p,type,size,hit) {
    if (hit || type !== 'touch') return owner(hit);
    let result = null, best = 6.5;
    for (const id of wheelIds) {
      const plane = wheelPlane(subject,id,size);
      const px = plane.pixel(p);
      // Preserve a visibly open bore under magnification.
      if (plane.major > 58 || px.distanceTo(plane.project(0,0)) > 12) continue;
      samples(id,size,q => {
        const d = plane.pixel(q).distanceTo(px);
        if (d < best && owner(first(q)) === id) {
          best = d;
          result = id;
        }
      });
    }
    return result;
  }
  function keyboard(size, number) {
    const ids = number ? [wheelIds[number-1]] : wheelIds;
    for (const id of ids) {
      if (!id) continue;
      if (samples(id,size,p=>owner(first(p))===id)) return id;
      // A hub may be masked while several spokes remain accessible.
      for (let n=1;n<=14;n++) {
        const slots = assembly.nodes.get(id+'/spoke/'+n).instances;
        const shaft = slots.find(s=>s.mesh.geometry.name==='Rayon forgé');
        if (!shaft) continue;
        const m = new THREE.Matrix4();
        shaft.mesh.getMatrixAt(shaft.index,m);
        point.set(0,.205,0).applyMatrix4(m).applyMatrix4(shaft.mesh.matrixWorld).project(view);
        if (Math.abs(point.x)<1 && Math.abs(point.y)<1 && owner(first(point))===id) return id;
      }
    }
    return null;
  }
  return { pick, keyboard };
}

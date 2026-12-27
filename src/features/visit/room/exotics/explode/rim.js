import * as THREE from 'three';
import { wheels } from '../assembly.js';
import { spokeAngle } from './score.js';

const { clamp, smoothstep } = THREE.MathUtils;
const radius = .389;

// Read the live centre from the lathed tyre, independent of the recorded
// hub, sprung axle and the now possibly detached central fastener.
export function readCentre(assembly, id, point) {
  const {mesh,index} = assembly.nodes.get(id+'/rim').instances.find(slot=>slot.mesh.geometry.userData.tread);
  return point.fromArray(mesh.instanceMatrix.array,16*index+12);
}

// Exact projective map from the plane z=centre.z to canvas CSS pixels.
// The columns are the wheel's local X, Y and origin. Copy them once: the
// following move events must never consult a moving camera or spindle.
export function rimPlane(matrix, centre, width, height) {
  const a = matrix.clone().multiply(new THREE.Matrix4().makeTranslation(...centre.toArray())).elements;
  const H = new THREE.Matrix3().set(
    width/2*(a[0]+a[3]), width/2*(a[4]+a[7]), width/2*(a[12]+a[15]),
    height/2*(a[3]-a[1]), height/2*(a[7]-a[5]), height/2*(a[15]-a[13]),
    a[3], a[7], a[15],
  );
  const sign = Math.sign(H.determinant());
  const inverse = H.clone().invert();
  function project(angle, r = radius) {
    const v = new THREE.Vector3(r*Math.cos(angle),r*Math.sin(angle),1).applyMatrix3(H);
    return new THREE.Vector2(v.x/v.z,v.y/v.z);
  }
  function unproject(p) {
    const v = new THREE.Vector3(p.x,p.y,1).applyMatrix3(inverse);
    if (v.z <= 0) return null;
    return new THREE.Vector2(v.x/v.z,v.y/v.z);
  }
  const x = project(0).sub(project(Math.PI)).multiplyScalar(.5);
  const y = project(Math.PI/2).sub(project(-Math.PI/2)).multiplyScalar(.5);
  const sum = x.lengthSq()+y.lengthSq(), area = Math.abs(x.cross(y));
  const major = Math.sqrt(.5*(sum+Math.sqrt(Math.max(0,sum*sum-4*area*area))));
  const minor = area/major;
  const usable = a[15] > 0 && minor >= Math.max(6,major*.135);
  const pixel = p => new THREE.Vector2((1+p.x)*width/2,(1-p.y)*height/2);
  const ndc = p => new THREE.Vector2(2*p.x/width-1,1-2*p.y/height);
  return { project, unproject, sign, usable, major, minor, radius, width, height, pixel, ndc };
}

export function wheelPlane(subject,id,{width,height}) {
  const {assembly,view} = subject;
  const centre = readCentre(assembly,id,new THREE.Vector3());
  const clip = new THREE.Matrix4().multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)
    .multiply(assembly.stock.matrixWorld);
  return { ...rimPlane(clip,centre,width,height), id, centre };
}

function tyreId(hit,assembly) {
  if (!hit) return null;
  const owner=hit.object.userData.parts?.[hit.instanceId];
  if (!owner?.startsWith('wheel/')) return null;
  const id = owner.split('/',2).join('/');
  if (owner === id+'/rim') return id;
  if (!owner.includes('/spoke/')) return null;
  // Seat rivets are part of the spoke in the inventory, but are visible
  // on the rim. A spoke shaft further in must remain an orbit handle.
  const p = assembly.stock.worldToLocal(hit.point.clone());
  const c = readCentre(assembly,id,new THREE.Vector3());
  return Math.hypot(p.x-c.x,p.y-c.y) >= .373 ? id : null;
}

export function rimPicker(subject,first) {
  const { assembly } = subject;
  return function pick(p,type,size,hit) {
    const id = tyreId(hit,assembly);
    if (id) {
      const plane = wheelPlane(subject,id,size);
      return plane.usable ? plane : null;
    }
    // Tolerance is only around real, visible rubber. Never turn another
    // surface (including a loose bolt or the edge of a hole) into a dial.
    if (type !== 'touch' || hit) return null;
    const options = [];
    for (const wheel of wheels) {
      const plane = wheelPlane(subject,wheel.id,size);
      if (!plane.usable) continue;
      const px = plane.pixel(p), v = plane.unproject(px);
      if (!v || v.length() < .24) continue;
      let angle = Math.atan2(v.y,v.x);
      // Minimise true screen distance on an inclined ellipse.
      for (let i=0;i<3;i++) {
        const q=plane.project(angle), slope=plane.project(angle+.0005).sub(q).multiplyScalar(2000);
        angle += clamp(px.clone().sub(q).dot(slope)/Math.max(1,slope.lengthSq()),-.35,.35);
      }
      const point = plane.project(angle), d=point.distanceTo(px);
      if (d <= Math.min(5.5,.19*plane.major)) options.push({plane,point,d});
    }
    options.sort((a,b)=>a.d-b.d);
    for (const {plane,point} of options) {
      if (tyreId(first(plane.ndc(point)),assembly) === plane.id) return plane;
    }
    return null;
  };
}

// One immutable dial per pointer. Commit once to orbit or turn. A
// dead area through the centre breaks the angular chain instead of
// inventing half a revolution when the pointer crosses the axle.
export function rimDial(plane, start, gap, touch = false) {
  const origin = plane.unproject(start);
  if (!plane.usable || !origin || origin.length()<.19) return null;
  const angle = Math.atan2(origin.y,origin.x);
  const tangent = plane.project(angle+.004).sub(plane.project(angle-.004)).normalize();
  const threshold = touch ? 4 : 2.6;
  let last = origin, value = gap, mode = 'pending', committed = false;
  function move(pixel) {
    const delta = pixel.clone().sub(start);
    const length = delta.length();
    if (mode === 'pending') {
      if (length < threshold) return mode;
      const along = Math.abs(tangent.dot(delta)) / length;
      mode = along >= .714 ? 'turn' : 'orbit';
    }
    if (mode !== 'turn') return mode;
    const v = plane.unproject(pixel);
    if (!v || v.length() < radius*.24) { last=null; committed=true; return mode; }
    if (last) {
      const step = plane.sign*Math.atan2(last.cross(v),last.dot(v));
      const dx = v.x-last.x, dy = v.y-last.y;
      const t = clamp(-(last.x*dx+last.y*dy)/(dx*dx+dy*dy || 1),0,1);
      // Sparse events can straddle the dead area without landing in it.
      if (Math.abs(step) < Math.PI*.69 && Math.hypot(last.x+t*dx,last.y+t*dy) >= radius*.24) {
        // Initially feed in the travel absorbed by the slop region.
        // Thereafter every signed delta counts, including at the stops.
        const weight = committed ? 1 : smoothstep(length,threshold*.55,threshold*1.84);
        value = clamp((committed ? value : gap)+weight*step/spokeAngle,0,7);
        // PointerEvent client coordinates are floats on mobile. Ignore
        // sub-pixel round-off at the two stops only (no spoke snapping).
        if (value < 2e-6) value = 0;
        if (value > 7-2e-6) value = 7;
        if (weight < 1 && value>0 && value<7) return mode;
      }
    }
    last = v;
    committed = true;
    return mode;
  }
  return { plane, angle, startGap:gap, start, origin, touch, move,
    angleAt:g=>angle + plane.sign*(g-gap)*spokeAngle, get mode(){ return mode; }, get gap(){ return value; } };
}

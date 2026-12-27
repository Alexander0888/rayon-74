import * as THREE from 'three';
import { tau } from './tooling.js';

// All times are relative to the latch. Both passes sample the very same
// poses. Two-stage slides let the retaining rings lead the bearings.
const {smootherstep:ease,clamp} = THREE.MathUtils;
export const pairStart = i => 2.12 + i*.098;
export const duration = 5.96;
export const arrival = 1.42;
export const axial = (from,to,a,b,spin=0,second) => ({
  from,to,a,b,spin,second,
});
export const radial = pair => ({pair});

export function progress(part,t) {
  const {motion:m} = part;
  if (m.pair != null) {
    const start = pairStart(m.pair);
    const lift = ease(t,start,start+.29);
    const draw = ease(t,start+.124,start+1.12);
    return [.010*lift+.097*draw,0];
  }
  if (!m.b) return [0,0];
  const d = ease(t,m.a,m.b);
  const extra = m.second ? (m.second[0]-m.to)*ease(t,m.second[1],m.second[2]) : 0;
  // A small amount of free spin only after the running clearance
  // opens. Never twist the indexing tabs while they are in their seats.
  const angle = m.spin * tau * ease(t,m.a+(m.b-m.a)*.17,m.b+.19);
  return [((m.to-m.from)*d+extra)*.001,angle];
}

export function wheelRig({group,parts,dispose}) {
  const pending = new Set(), v = new THREE.Vector3(), work = new THREE.Matrix4();
  let last = 0;
  function sample(time) {
    const t = clamp(time,0,duration);
    if (t===last) return false;
    last = t;
    for (const p of parts.values()) {
      const [shift,angle] = progress(p,t);
      if (p.shift===shift && p.angle===angle) continue;
      p.shift = shift;
      p.angle = angle;
      v.fromArray(p.axis).multiplyScalar(shift);
      p.delta.makeRotationZ(angle).setPosition(v);
      for (const {mesh,index,rest} of p.slots) {
        if (angle || shift) {
          work.fromArray(rest,16*index).premultiply(p.delta);
          mesh.setMatrixAt(index,work);
        } else mesh.instanceMatrix.array.set(rest.subarray(index*16,index*16+16),index*16);
        pending.add(mesh);
      }
    }
    for (const mesh of pending) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = mesh.boundingBox = null;
    }
    pending.clear();
    return true;
  }
  return {group,parts,sample,get time(){return last;},dispose};
}

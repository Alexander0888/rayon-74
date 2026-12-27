import * as THREE from 'three';
import { wheels } from '../assembly.js';

// The lathed tyre encodes the entire current wheel transform, including
// both rotations (coasting after lift and any later manual drive).
export function wheelSource(subject,id) {
  const {assembly,view} = subject;
  const {stock,nodes} = assembly;
  const visible = new Set();
  stock.traverseVisible(m=>visible.add(m));
  const parts = new Map(), batches = new Map();
  const tyre = nodes.get(id+'/rim').instances.find(s=>visible.has(s.mesh) && s.mesh.geometry.userData.tread);
  const live = new THREE.Matrix4();
  tyre.mesh.getMatrixAt(tyre.index,live);
  live.multiply(new THREE.Matrix4().makeRotationX(-Math.PI/2));
  const home = new THREE.Matrix4().makeRotationY(wheels.find(w=>w.id===id).z < 0 ? Math.PI : 0);
  home.copyPosition(live);
  const roll = home.clone().invert().multiply(live);
  const phase = Math.atan2(roll.elements[1],roll.elements[0]);
  const inverse = live.clone().invert();
  for (const {mesh,index} of nodes.get(id).instances) {
    if (!visible.has(mesh)) continue;
    const part = mesh.userData.parts[index].slice(id.length+1);
    if (part!=='rim' && part!=='hub' && !part.startsWith('spoke/')) continue;
    if (!parts.has(part)) parts.set(part,[]);
    if (!batches.has(mesh)) batches.set(mesh,new Set());
    const pose = new THREE.Matrix4();
    mesh.getMatrixAt(index,pose);
    parts.get(part).push({ geometry:mesh.geometry, material:mesh.material, pose:pose.premultiply(inverse) });
    batches.get(mesh).add(index);
  }
  const origin = new THREE.Matrix4();
  function eye() {
    origin.multiplyMatrices(view.matrixWorldInverse,stock.matrixWorld).multiply(home);
    const matrix = origin.clone().invert();
    return {
      position:new THREE.Vector3().setFromMatrixPosition(matrix),
      orientation:new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(origin)),
      projection:view.projectionMatrix.clone(), near:view.near, far:view.far,
    };
  }
  // Compact only the draw ranges for one colour + shadow exposure. Do
  // not alter IDs, drive rest buffers or the matrices owned by the rig.
  function withoutWheel(draw) {
    const restore = [];
    try {
      for (const [mesh,skip] of batches) {
        const count = mesh.count, attributes = [mesh.instanceMatrix,mesh.instanceColor].filter(Boolean);
        let n = 0;
        for (let i=0;i<count;i++) if (!skip.has(i)) n++;
        restore.push(()=>{ mesh.count=count; });
        for (const attr of attributes) {
          const saved = attr.array.slice();
          restore.push(()=>{ attr.array.set(saved); attr.needsUpdate=true; });
          let next=0;
          for (let i=0;i<count;i++) {
            if (skip.has(i)) continue;
            const start = i*attr.itemSize;
            attr.array.set(saved.subarray(start,start+attr.itemSize),next++*attr.itemSize);
          }
          attr.needsUpdate = true;
        }
        mesh.count = n;
      }
      return draw();
    } finally {
      for (const undo of restore) undo();
    }
  }
  return {id,parts,phase,eye,withoutWheel};
}

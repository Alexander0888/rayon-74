import * as THREE from 'three';
import { wheels } from '../assembly.js';
import { deck } from '../layout.js';
import { seconds } from './score.js';

const { smootherstep: ease } = THREE.MathUtils;

// The inventory is batched. Only project the visible resolution and
// never use a spinning wheel's rectangular bounding box as a tyre.
export function clearance({ width,height,inset,top,bottom }) {
  const aspect = Math.max(1,height-top-bottom)/Math.max(1,width-inset.left);
  return THREE.MathUtils.clamp((aspect-.94)*3.33,0,2.28) - THREE.MathUtils.clamp((.78-aspect)*3.4,0,1);
}

export function cartProjection({ model, assembly, distance }) {
  const { stock } = assembly;
  const entries = [], p = new THREE.Vector3(), m = new THREE.Matrix4();
  const fit = { x:0, y:0, w:0, h:0, distance };
  const last = new THREE.Quaternion();
  let prior = -1, spacing = 0;
  stock.traverseVisible(mesh => {
    if (!mesh.isInstancedMesh) return;
    const indexes = [];
    mesh.userData.parts.forEach((id,i) => {
      if (!id.startsWith('wheel/') || id.endsWith('/fastener')) indexes.push(i);
    });
    if (!indexes.length) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    entries.push({ mesh, indexes, box:mesh.geometry.boundingBox });
  });
  const shift = model.position.clone().add(stock.position);
  const points = [];
  for (let i=0; i<48; i++) {
    const a = Math.PI*i/24;
    for (const z of [-.024,.024]) points.push([.405*Math.sin(a),.405*Math.cos(a),z]);
  }
  let left, right, top, bottom;
  function project(v,q) {
    v.add(shift).applyQuaternion(q);
    const scale = fit.distance / (fit.distance - v.z);
    left = Math.min(left,v.x*scale);
    right = Math.max(right,v.x*scale);
    top = Math.max(top,v.y*scale);
    bottom = Math.min(bottom,v.y*scale);
  }
  function frame(stroke, orientation, rig) {
    if (prior === stroke && last.equals(orientation) && spacing===rig.spacing) return fit;
    spacing = rig.spacing;
    prior = stroke;
    last.copy(orientation);
    const t = stroke * seconds;
    fit.distance = distance + Math.max(0,spacing)*.68*ease(t,1.04,3.63) + 4.62*ease(t,.62,3.51) + 1.48*ease(t,3.57,6.55);
    left=bottom=Infinity;
    right=top=-Infinity;
    for (const {mesh,indexes,box:{min,max}} of entries) {
      for (const i of indexes) {
        mesh.getMatrixAt(i,m);
        for (let k=0;k<8;k++) {
          p.set(k&1 ? min.x : max.x, k&2 ? min.y : max.y, k&4 ? min.z : max.z).applyMatrix4(m);
          project(p,orientation);
        }
      }
    }
    for (const {id,x,y,z} of wheels) {
      const pose = rig.tracks.get(id).world;
      for (const [u,v,w] of points) {
        p.set(x+u,y+v+deck-stock.position.y,z+w).applyMatrix4(pose);
        p.y -= deck;
        project(p,orientation);
      }
    }
    fit.x = (left+right)/2;
    fit.y = (bottom+top)/2;
    fit.w = right-left;
    fit.h = top-bottom;
    return fit;
  }
  return frame;
}

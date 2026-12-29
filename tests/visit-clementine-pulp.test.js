import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import { wedges, wedgeGrid, ring, bands } from '../src/features/visit/room/clementines/spiral/wedges.js';
import { openWedge, relax } from '../src/features/visit/room/clementines/spiral/opening.js';
import { duration, opening } from '../src/features/visit/room/clementines/spiral/rig.js';
import { measureGaps } from '../src/features/visit/room/clementines/spiral/separation.js';
import { pulpMap } from '../src/features/visit/room/clementines/spiral/pulp.js';

const radii = [.03265952955265992,.030635585128991474,.0326595297012179];

function segment(wedge) {
  const { position, index, left, rightSide } = wedgeGrid(wedge,radii);
  const g = new BufferGeometry();
  g.setIndex(new BufferAttribute(index,1));
  g.setAttribute('position',new BufferAttribute(position,3));
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[left,rightSide].map(raw=>new BufferAttribute(raw,3));
  return new Mesh(g);
}

function pose(mesh, i, time) {
  openWedge(wedges[i],time,mesh.matrix);
  mesh.morphTargetInfluences[0]=relax(i,0,time);
  mesh.morphTargetInfluences[1]=relax(i,1,time);
}

function volume(mesh) {
  const a=new Vector3(), b=new Vector3(), c=new Vector3();
  const points=mesh.geometry.attributes.position;
  const positions=new Float32Array(points.count*3);
  for (let i=0;i<points.count;i++) mesh.getVertexPosition(i,a).toArray(positions,i*3);
  const faces=mesh.geometry.index.array;
  let total=0;
  for (let k=0;k<faces.length;k+=3) {
    const vertex=(j,p)=>p.fromArray(positions,faces[k+j]*3);
    total+=vertex(0,a).dot(vertex(1,b).cross(vertex(2,c)));
  }
  return total/6;
}

test('pressure fills the flanks and rounds the shoulder without inflating the fruit', () => {
  for(const [i,wedge] of wedges.entries()) {
    const mesh=segment(wedge);
    const v=volume(mesh);
    const k=1+(bands/2-1)*ring;
    const width=()=>mesh.getVertexPosition(k+26,new Vector3())
      .distanceTo(mesh.getVertexPosition(k+ring-26,new Vector3()));
    const rest=width();
    for (const t of [opening,8.87,9.19,9.36,9.63,9.88,10.18,10.38]) {
      pose(mesh,i,t);
      assert.ok(Math.abs(volume(mesh)/v-1)<.02);
    }
    pose(mesh,i,duration);
    assert.ok(Math.abs(volume(mesh)/v-1)<1e-6);
    assert.ok(width()>rest);
    pose(mesh,i,0);
    assert.equal(width(),rest);
  }
});

test('the first slit transmits light from its top, before the opposite seam opens', () => {
  const fruit=wedges.map(segment), gaps=wedges.map(()=>new Vector3());
  const measure=measureGaps(fruit,gaps);
  const at=t=>{
    fruit.forEach((mesh,i)=>pose(mesh,i,t));
    measure();
    return gaps.map(v=>v.toArray());
  };
  const shut=at(0);
  assert.ok(shut.flat().every(n=>n===0));
  const slit=at(8.7);
  const [base,middle,top]=slit[0];
  assert.ok(base>0 && middle>base && top>middle);
  assert.deepEqual(slit[5],[0,0,0]);
  const free=at(duration);
  assert.ok(free.flat().every(v=>v>1));
  assert.deepEqual(at(8.7),slit);
  assert.deepEqual(at(0),shut);
  assert.deepEqual(at(duration),free);
});

test('each membrane has a repeatable, distinct field of juice sacs and branching fibres', () => {
  const n=wedges.length;
  const {data,depth,width,height}=pulpMap(n);
  assert.equal(depth,2*n);
  const stride=width*height*4;
  assert.equal(data.length,depth*stride);
  assert.deepEqual(pulpMap(n).data,data);
  const seen=new Set();
  for(let i=0;i<depth;i++) {
    const page=data.subarray(stride*i,stride*(i+1));
    let ridges=0,clear=0;
    for(let j=0;j<stride;j+=4){
      if(page[j+1]>96) ridges++;
      if(page[j]>140&&page[j+1]<20) clear++;
    }
    assert.ok(ridges>width*height*.01 && ridges<width*height*.24);
    assert.ok(clear>width*height*.23);
    seen.add(page.subarray(stride/2,stride/2+96).join(','));
  }
  assert.equal(seen.size,depth);
});

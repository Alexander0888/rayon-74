import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Matrix4, Vector3 } from 'three';
import { glands } from '../src/features/visit/room/clementines/macro/glands.js';
import { skinGrid } from '../src/features/visit/room/clementines/macro/surface.js';
import { drops, skinPoint } from '../src/features/visit/room/clementines/macro/dew.js';
import { bandAt, splitGrid, turnAt } from '../src/features/visit/room/clementines/spiral/chart.js';
import { laminate } from '../src/features/visit/room/clementines/spiral/wall.js';
import { duration, freeEdge, opening, stripRig } from '../src/features/visit/room/clementines/spiral/rig.js';
import { wedges, wedgeGrid } from '../src/features/visit/room/clementines/spiral/wedges.js';
import { bundle, onPeel, onWedge } from '../src/features/visit/room/clementines/spiral/residue.js';
import { bridges } from '../src/features/visit/room/clementines/spiral/bonds.js';
import { separation } from '../src/features/visit/room/clementines/spiral/foley.js';
import { rewind, stills } from '../src/features/visit/room/clementines/spiral/timeline.js';
import { shapeNormals } from '../src/features/visit/room/clementines/spiral/gradients.js';
import { openWedge, relax } from '../src/features/visit/room/clementines/spiral/opening.js';

const bytes = readFileSync(new URL('../src/features/visit/room/clementines/spiral/strip.bin',import.meta.url));
const rig = stripRig(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2));
const radii = [.03265952955265992,.030635585128991474,.0326595297012179];
const skin = skinGrid(radii,glands(.6629113556817172,3072));
const cut = splitGrid(skin);
const at = i => new Vector3().fromArray(cut.position,3*i);
const v3 = () => new Vector3();
const centres = drops.map(({u,v}) => skinPoint(skin,u,v));
const moments = [0,.31,.61,1.22,2.28,3.07,4.51,5.79,6.37,6.85,7.91,8.44,9.01,9.73,10.66,duration];

test('one tear with two terminals, four matched longitude crossings and two watertight margins', () => {
  const { edges,position,normal,uv,band,index,vertexCount } = cut;
  assert.equal(vertexCount,skin.position.length/3);
  assert.deepEqual(position.subarray(0,skin.position.length),skin.position);
  const neighbours = new Map();
  const id = k => Math.round(band[4*k]*1e7);
  const margin = drops.map(() => Infinity);
  for (const i of edges) {
    const a = at(i);
    assert.ok(a.equals(at(i+1)));
    for (const [arr,n] of [[normal,3],[uv,2]]) {
      for (let j=0;j<n;j++) assert.equal(arr[n*i+j],arr[n*i+j+n]);
    }
    assert.ok(Math.abs(band[4*i+4]-band[4*i]-1)<5e-7);
    neighbours.set(i,(neighbours.get(i)??0)+1);
    centres.forEach((c,k) => { margin[k] = Math.min(margin[k],a.distanceTo(c)*1000-drops[k].a); });
  }
  assert.ok(Math.min(...margin)>4.9);
  assert.ok([...neighbours.values()].every(k=>k===1||k===2));
  const ends = [...neighbours].filter(([,n]) => n===1).map(([i])=>i).sort((a,b)=>id(a)-id(b));
  assert.equal(ends.length,10);
  assert.ok(id(ends[0])<0 && id(ends.at(-1))>44e6);
  for (let k=1;k<ends.length-1;k+=2) {
    assert.equal(id(ends[k]),id(ends[k+1]));
    assert.ok(at(ends[k]).distanceTo(at(ends[k+1]))<1e-8);
  }
  const turn = k => Math.max(1,Math.min(4.4,band[4*index[k]]));
  let largest = 0;
  for (let i=0;i<index.length;i+=3) {
    const a=turn(i), b=turn(i+1), c=turn(i+2);
    largest=Math.max(largest,Math.max(a,b,c)-Math.min(a,b,c));
  }
  assert.ok(largest<.0011);
  const { inside,wall } = laminate(cut);
  const stride = wall.position.length/(position.length-3*vertexCount);
  // Tear quads are not planar. Even their diagonals must coincide.
  for (let k=0;k<wall.index.length;k+=12*(stride-1)) {
    for(let j=0;j<stride-1;j++){
      const h=k+j*6, high=h+6*(stride-1);
      for (const [lo,hi] of [[0,0],[1,2],[2,1],[3,3],[4,5],[5,4]]) {
        assert.equal(wall.index[high+hi]-wall.index[h+lo],stride);
      }
    }
  }
  for (let k=vertexCount;k<position.length/3;k++) {
    const h = v3().fromArray(inside,3*k), j=3*(k-vertexCount)*stride;
    assert.ok(at(k).equals(v3().fromArray(wall.position,j)));
    assert.ok(h.equals(v3().fromArray(wall.position,j+3*(stride-1))));
    assert.ok(h.distanceTo(at(k))>.00149 && h.distanceTo(at(k))<.00229);
  }
});

test('a closed oriented volume for every membrane and a delayed local opening', () => {
  assert.equal(new Set(wedges.map(w=>w.id)).size,10);
  const identity = new Matrix4();
  for (const wedge of wedges) {
    const { position,index } = wedgeGrid(wedge,radii);
    const edges = new Set();
    const key = (i,j) => i*65536+j;
    function connect(i,j) {
      assert.ok(i!==j && i<position.length/3);
      if (!edges.delete(key(j,i))) {
        assert.ok(!edges.has(key(i,j)));
        edges.add(key(i,j));
      }
    }
    let volume=0;
    const a=v3(), b=v3(), c=v3();
    for(let k=0;k<index.length;k+=3) {
      const [i,j,l]=[index[k],index[k+1],index[k+2]];
      connect(i,j); connect(j,l); connect(l,i);
      volume+=a.fromArray(position,3*i).dot(b.fromArray(position,3*j).cross(c.fromArray(position,3*l)))/6;
    }
    assert.equal(edges.size,0);
    assert.ok(volume>6e-6 && volume<15e-6);
    assert.ok(openWedge(wedge,opening).equals(identity));
    assert.equal(openWedge(wedge,opening+.088).equals(identity),wedge.index!==0);
    assert.ok(Math.abs(openWedge(wedge,duration).determinant()-1)<1e-12);
  }
});

test('the material frame can be evaluated out of order and backwards for ten cycles', () => {
  function snapshot(t) {
    rig.setTime(t);
    const points=centres.map((p,k) => rig.deform(p.clone(),turnAt(drops[k].u,drops[k].v)).applyMatrix4(rig.carrier));
    return {
      table:rig.table.slice(), carrier:rig.carrier.elements.slice(), fold:{...rig.buckle},
      lip:freeEdge(skin,rig), points, segments:wedges.map(w=>openWedge(w,t)),
    };
  }
  const poses = moments.map(snapshot);
  let order=[12,7,0,14,4,11,2,13,1,10,6,5,3,9,8,15];
  for(let k=0;k<10;k++) {
    for (const i of order) assert.deepEqual(snapshot(moments[i]),poses[i]);
    order = moments.map((_,i)=>i);
    if(k%2===0) order.reverse();
  }
  assert.deepEqual(snapshot(0).points,centres);
  assert.ok(poses[5].points[0].distanceTo(centres[0])>.006);
  assert.ok(poses[3].points[0].equals(centres[0]));
  assert.equal(poses[0].lip.u,.805-.104);
});

test('monitor longitudinal strain on the neutral surface at 60 stations per turn', () => {
  const points = Array.from({length:205},(_,i) => Array.from({length:9},(_,j) => {
    const {u,v}=bandAt(1+i/60,j/8);
    const p=skinPoint(skin,u,v);
    return p.setLength(p.length()-.00095);
  }));
  for (const t of moments) {
    rig.setTime(t);
    let diff=0, total=0,peak=0;
    for (let i=1;i<points.length;i++) for (let j=0;j<9;j++) {
      const p=points[i-1][j], q=points[i][j];
      const interval = p.distanceTo(q);
      const moved = rig.deform(p.clone(),1+(i-1)/60).distanceTo(rig.deform(q.clone(),1+i/60));
      const strain = Math.abs(moved-interval);
      diff+=strain;
      total+=interval;
      peak=Math.max(peak,strain/interval);
    }
    assert.ok(diff/total<.026 && peak<.19,JSON.stringify({t,mean:diff/total,peak}));
  }
});

test('two real roots for every filament and the same recoil at the same pose', () => {
  const core=bundle(), sections=wedges.map(w=>shapeNormals(wedgeGrid(w,radii)));
  const {inside,wall}=laminate(cut);
  const bonds=bridges({skin,sections,core,cut,inside,wall},rig);
  const all=[core,onPeel(skin),...wedges.map((w,i)=>onWedge(w,sections[i]))];
  for (const data of all) {
    for (const a of Object.values(data)) assert.ok(a.every(Number.isFinite));
  }
  assert.equal(bonds.links.length,47);
  function frame(t) {
    rig.setTime(t);
    bonds.update(t);
    for (const {a,b,time} of bonds.links) {
      const gap=a.path.at(-1).point.distanceTo(b.path.at(-1).point);
      assert.ok(a.path[0].point.distanceTo(a.p)<1e-11 && b.path[0].point.distanceTo(b.p)<1e-11);
      if(t<=time) assert.ok(gap<1e-11);
      if(t>time+.3) assert.ok(gap>0);
    }
    return bonds.geometry.position.slice();
  }
  const times=stills.concat([.529,.535,1.217,2.97,3.015,3.18,6.481,8.86,9.921,10.7,0]);
  const reference=times.map(frame);
  for (const i of [11,2,4,7,1,8,12,3,9,13,6,0,10,5]) assert.deepEqual(frame(times[i]),reference[i]);
  for(let k=times.length-1;k>=0;k--) assert.deepEqual(frame(times[k]),reference[k]);
  const {position}=bonds.geometry;
  assert.ok(position.every(Number.isFinite));
});

test('wet footprints keep the original chart as the carrier turns away', () => {
  const strip=new Matrix4(),axis=v3();
  for (const time of moments) {
    rig.setTime(time);
    const reference=rig.crownAt(time,new Matrix4());
    rig.matrixAt(1,strip).premultiply(rig.carrier);
    assert.ok(strip.elements.every((v,i)=>Math.abs(v-reference.elements[i])<1e-7));
    for (const [i,d] of drops.entries()) {
      const s=turnAt(d.u,d.v);
      rig.matrixAt(s,strip);
      assert.ok(Math.abs(strip.determinant()-1)<.003);
      axis.copy(centres[i]).normalize().transformDirection(strip);
      const local=centres[i].clone().setLength(centres[i].length()+.001);
      const surfaceAxis=rig.deform(local,s).sub(rig.deform(centres[i].clone(),s)).normalize();
      assert.ok(axis.angleTo(surfaceAxis)<1e-6);
      const a=rig.deform(centres[i].clone(),s);
      assert.ok(a.distanceTo(centres[i].clone().applyMatrix4(strip))<1e-9);
      for (const sign of [-1,1]) {
        const u=d.u+sign*d.a/153, v=d.v+sign*d.b/92;
        assert.ok(Math.abs(turnAt(u,v)-s)<.015);
      }
    }
  }
});

test('return uses exact endpoints, no step backwards in the clock, and contact pairs unload together', () => {
  assert.equal(rewind(0),0);
  assert.equal(rewind(1),1);
  assert.ok(rewind(.0001)<1e-8 && 1-rewind(.9999)<1e-8);
  let last=-1;
  for (let i=0;i<=600;i++) {
    const f=rewind(i/600);
    assert.ok(f>last);
    last=f;
    for(let j=0;j<10;j++) {
      const t=opening+(duration-opening)*f;
      assert.equal(relax(j,0,t),relax((j+9)%10,1,t));
    }
  }
});

test('peel and damp separation have bounded transients and silence at the intact peeled pose', () => {
  const rate=44100;
  const a=separation(rate);
  assert.deepEqual(separation(rate),a);
  assert.ok(a.every(x=>Math.abs(x)<.035));
  assert.ok(a.subarray(0,6.96*rate).some(x=>Math.abs(x)>.009));
  assert.ok(a.subarray(6.96*rate,8.02*rate).every(x=>x===0));
  assert.ok(a.subarray(8.02*rate).some(x=>Math.abs(x)>.007));
  assert.ok(a.subarray(11.08*rate).every(x=>x===0));
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { fixture, playback, snapshot } from './fixtures/charrette.js';
import { wheels } from '../src/features/visit/room/exotics/assembly.js';
import { wheelAngle } from '../src/features/visit/room/exotics/inspection.js';
import { bowls, deck, rim } from '../src/features/visit/room/exotics/layout.js';
import { piles } from '../src/features/visit/room/exotics/piles.js';
import { jointSamples } from '../src/features/visit/room/exotics/sound.js';
import { explosionRig } from '../src/features/visit/room/exotics/explode/rig.js';
import { openingFor } from '../src/features/visit/room/exotics/explode/produce.js';
import { capPoint, hubPicker } from '../src/features/visit/room/exotics/explode/hubs.js';
import { cartProjection, clearance } from '../src/features/visit/room/exotics/explode/projection.js';
import { wheelOrder } from '../src/features/visit/room/exotics/explode/mechanism.js';
import { beatAt, boundaries, crossCues, cues, opening, openingTime, openingSeconds, returning, returnSeconds, seconds, settleSeconds,
  strokeAtGap, timeToSeat, wheelStarts } from '../src/features/visit/room/exotics/explode/score.js';

const near = (a,b,eps = 1e-6) => assert.ok(Math.abs(a-b) < eps, a + ' ≠ ' + b);
test('seven spoke gaps address a reversible continuous mechanism, independent of the return clock', () => {
  assert.equal(boundaries.length,8);
  for (let i=0;i<8;i++) {
    near(strokeAtGap(i),boundaries[i]);
    assert.equal(beatAt(boundaries[i]),Math.min(i,6));
  }
  let prev=-1;
  for(let i=0;i<=1000;i++) {
    const u = i/1000;
    const left = timeToSeat(u);
    assert.ok(left > prev);
    near(returning(left),u,1e-8);
    near(opening(openingTime(u)),u,1e-10);
    prev=left;
  }
  near(seconds,9.2);
  // The outbound clock follows the original poses directly. Only the
  // final seating beat on the way back gives the screws additional time.
  near(openingSeconds,9.2);
  near(returnSeconds+settleSeconds,8);
  near(openingSeconds-openingTime(boundaries[2]),9.2-2.30);
  near(returnSeconds-timeToSeat(boundaries[2]),7.13-1.30-.85);
  assert.equal(returning(-2),0);
  assert.equal(returning(returnSeconds+1),1);
});

test('all 4,131 addresses have one writer and restart exactly from a moving airborne pose', () => {
  const { source,subject,assembly,rig } = fixture(.034);
  const shop = snapshot(source), air = snapshot(subject.model);
  assert.equal(assembly.nodes.size,1035);
  const claimed = new Set();
  for (const { slots } of rig.tracks.values()) for(const {mesh,index} of slots) {
    claimed.add(mesh.uuid+'/'+index);
  }
  assert.equal(claimed.size,4131);
  assert.equal([...rig.tracks.values()].reduce((n,t)=>n+t.slots.length,0),claimed.size);
  assert.ok(subject.wheelSpeed()>0 && wheelAngle(1)<wheelAngle(2));
  const checkpoints = boundaries.flatMap((v,i)=>i ? [(v+boundaries[i-1])*.5,v] : [0]);
  const expected = checkpoints.map(t=>{rig.sample(t);return snapshot(subject.model)});
  for (let lap=0;lap<10;lap++) {
    for(let i=0;i<checkpoints.length;i++) {
      const index = lap%2 ? (7*i+3)%checkpoints.length : checkpoints.length-1-i;
      rig.sample(checkpoints[index]);
      assert.ok(expected[index].equals(snapshot(subject.model)), 'stroke '+checkpoints[index]);
    }
    rig.restore();
    assert.ok(air.equals(snapshot(subject.model)));
    assert.ok(shop.equals(snapshot(source)));
  }
  rig.sample(.64);
  const revisions = [...rig.tracks.values()].flatMap(track=>track.slots.map(({mesh})=>mesh.instanceMatrix.version));
  assert.equal(rig.sample(.64),false);
  assert.deepEqual([...rig.tracks.values()].flatMap(track=>track.slots.map(({mesh})=>mesh.instanceMatrix.version)),revisions);
  subject.dispose();
});

test('fruit exits crown first, spreads above its bowl and retains every package and stem in both LODs', () => {
  const { subject,rig,assembly,sample } = fixture();
  const current = new THREE.Matrix4(), baseline = new THREE.Matrix4(), delta = new THREE.Matrix4();
  const up = new THREE.Matrix4().makeTranslation(0,deck,0);
  const down = new THREE.Matrix4().makeTranslation(0,-deck,0);
  let inspected=0;
  for(const bowl of bowls) {
    const id='bowl/'+bowl.type, batch=piles[bowl.type];
    const {first} = openingFor(bowl);
    const sorted = batch.map((p,i)=>i).sort((a,b)=>batch[a][1]-batch[b][1]);
    sample(first+.072);
    const lowest = rig.tracks.get(id+'/fruit/'+sorted[0]);
    const highest = rig.tracks.get(id+'/fruit/'+sorted.at(-1));
    const height = track => {
      const centre = new THREE.Vector3(...assembly.nodes.get(track.id).anchor);
      return centre.clone().applyMatrix4(track.local).y - centre.y;
    };
    near(height(lowest),0);
    assert.ok(height(highest) > .0003,bowl.type);
    sample(first+.495);
    assert.ok(lowest.local.elements[13] > rim, bowl.type);
    sample(2.30);
    near(rig.tracks.get(id+'/wire').local.elements[13],0);
    assert.ok(lowest.local.elements[13] > .43);
    if (bowl.raised) {
      sample(3.60);
      const wire = rig.tracks.get(id+'/wire').world;
      const stand = rig.tracks.get(id+'/stand').world;
      assert.ok(wire.elements[13] - stand.elements[13] > .1,bowl.type);
    }
  }
  for(const time of [1.194,1.743,2.84,5.6,9.2]) {
    sample(time);
    for (const [id,track] of rig.tracks) {
      if(!id.includes('/fruit/')) continue;
      inspected++;
      delta.multiplyMatrices(down,track.world).multiply(up);
      for(const {mesh,index,rest} of track.slots) {
        mesh.getMatrixAt(index,current);
        baseline.fromArray(rest,index*16).premultiply(delta);
        for(let i=0;i<16;i++)near(current.elements[i],baseline.elements[i]);
      }
    }
  }
  assert.equal(inspected,723*5);
  const mangosteen = assembly.nodes.get('bowl/mangosteen');
  assert.equal(mangosteen.support.length,2);
  assert.equal(assembly.nodes.get('edge/lemongrass/5').support.length,2);
  const fruit = type => [...rig.tracks.values()].filter(t=>t.id.startsWith('bowl/'+type+'/fruit/'));
  function spread(type) {return Math.max(...fruit(type).map(t=>Math.hypot(t.local.elements[12],t.local.elements[14])))}
  assert.equal(fruit('kumquat').length,238);
  assert.equal(fruit('coconut').length,7);
  assert.ok(spread('kumquat') < spread('coconut'));
  subject.dispose();
});

test('spring saddles and locks clear all four rims before they slide, and the boards have room to fan', () => {
  const { subject,assembly,rig,sample,shift } = fixture();
  const { nodes,stock } = assembly;
  const seen = new Set();
  stock.traverseVisible(mesh => seen.add(mesh));
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  function bounds(id, skip) {
    const box = new THREE.Box3();
    for (const {mesh,index} of nodes.get(id).instances) {
      if (!seen.has(mesh) || skip && mesh.userData.parts[index].endsWith(skip)) continue;
      mesh.getMatrixAt(index,m);
      const p = mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i++) box.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(m));
    }
    return box;
  }
  for(const {id} of wheels) {
    const order = wheelOrder(id);
    assert.equal(new Set(order).size,4);
    const r = explosionRig(assembly,id,0);
    r.sample((wheelStarts[0]+.14)/seconds);
    for(const [i,key] of order.entries()) assert.equal(Math.abs(r.tracks.get(key).world.elements[14]) > .001, i===0);
    r.restore();
  }
  sample(4.90);
  for(const {id} of wheels) {
    near(shift(id).z,0);
    near(shift(id).y,-.163);
    assert.ok(Math.abs(shift(id+'/fastener').z)>1);
  }
  for(const t of [4.915,5.03,5.29,5.58,5.89,6.05,6.269,6.30,8.12,9.2]) {
    sample(t);
    for(const {id,x,y,z} of wheels) {
      const side = z>0 ? 'front' : 'rear';
      const wheel = bounds(id,'/fastener'), spring = bounds('spring/'+side);
      const cap = bounds(id+'/fastener');
      const outside = z>0 ? spring.min.z-wheel.max.z : wheel.min.z-spring.max.z;
      assert.ok(outside>.16, id+' '+outside);
      assert.ok(!spring.intersectsBox(cap));
      assert.ok(!wheel.intersectsBox(bounds('rail/'+side)));
      assert.ok(wheel.max.y < bounds('cross/2').min.y);
      const spokes=[...nodes.keys()].filter(k=>k.startsWith(id+'/spoke/'));
      assert.equal(spokes.length,14);
      const centre = new THREE.Vector3(x,y+deck-stock.position.y,z).applyMatrix4(rig.tracks.get(id).world);
      near(centre.x,x);
      near(centre.y,y+deck-stock.position.y-.163);
      if(t>=6.30) {
        const axle = bounds('axle/'+(x<0?'left':'right'));
        assert.ok(z>0 ? wheel.min.z-axle.max.z>.53 : axle.min.z-wheel.max.z>.53);
      }
    }
  }
  const up = new THREE.Vector3(0,1,0), normal = new THREE.Vector3(0,0,1);
  for (let j=0; j<=160; j++) {
    const t = 6.3 + j*.01;
    sample(t);
    // Oriented support planes of consecutive planks. Their long edges
    // are allowed to cross in projection, never through the same volume.
    const boards=Array.from({length:7},(_,i)=>{
      const id='deck/'+(i+1), transform=rig.tracks.get(id).world;
      const centre=new THREE.Vector3(...nodes.get(id).anchor).applyMatrix4(transform);
      const axes=[new THREE.Vector3(1,0,0),up.clone(),normal.clone()].map(a=>a.transformDirection(transform));
      const radius=n=>Math.abs(axes[0].dot(n))*1.02+Math.abs(axes[1].dot(n))*.022+Math.abs(axes[2].dot(n))*.0745;
      return {centre,axes,radius};
    });
    for (let i=1;i<7;i++) {
      const a=boards[i-1], b=boards[i], gap=b.centre.clone().sub(a.centre);
      assert.ok([...a.axes,...b.axes].some(n=>Math.abs(n.dot(gap))>a.radius(n)+b.radius(n)),t+' / '+i);
    }
  }
  sample(9.2);
  for (let i=1;i<=7;i++) {
    const board=bounds('deck/'+i);
    assert.ok(board.max.y < bounds('crate/left').min.y);
    assert.ok(board.min.y > bounds('cross/2').max.y);
    if(i>1)assert.ok(board.min.z>bounds('deck/'+(i-1)).max.z);
  }
  subject.dispose();
});

test('seven separate wood impacts, four axle seats and one final seal follow the return path exactly once', () => {
  const played=[];
  let last=1;
  for (let frame=0; frame<=Math.ceil(returnSeconds*60)+1; frame++) {
    const next=returning(returnSeconds-frame/60);
    crossCues(last,next,(kind,i)=>played.push([kind,i,frame]));
    crossCues(next,next,()=>assert.fail('pause repeated a cue'));
    last=next;
  }
  const signature=played.filter(([kind])=>['board','wheel','seal'].includes(kind));
  assert.deepEqual(signature.map(([kind])=>kind),[...Array(7).fill('board'),...Array(4).fill('wheel'),'seal']);
  assert.deepEqual(signature.slice(0,7).map(e=>e[1]),[6,5,4,3,2,1,0]);
  assert.ok(signature.slice(1).every((s,i)=>s[2]-signature[i][2]>=8));
  const partial=[];
  crossCues(.55,.03,kind=>partial.push(kind));
  assert.deepEqual(partial,cues.back.filter(([at])=>at/seconds<.55 && at/seconds>=.03).map(c=>c[1]));
  for(const [,kind,index] of [[0,'latch'],...cues.out,...cues.back]) {
    const data=jointSamples(48000,kind,index);
    near(data[0],0);near(data.at(-1),0);
    assert.ok(data.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
    assert.ok(data.some(v=>Math.abs(v)>.004),kind);
  }
});

test('four visible centre assemblies, a rear cap through a gap, strict obstruction and small touch tolerance', () => {
  const { subject,position,assembly } = fixture();
  const pick = hubPicker(subject), size={width:366,height:295};
  const { stock }=assembly, view=subject.view;
  const toScreen = p=>stock.localToWorld(p).project(view);
  const cap=id=>toScreen(capPoint(assembly,id,view,new THREE.Vector3()));
  const centres = new Set();
  let through = false, tolerance = false;
  for (const yaw of [-.58,.46,Math.PI+.46,Math.PI-.56,1.17]) {
    const orientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(.245,yaw,0));
    position({...size,orientation});
    for (const {id,z} of wheels) {
      const pt = cap(id);
      if (!through && z*Math.cos(yaw)<0) {
        // The shaft hides the centre of the inner bore. Shoot the
        // exposed flange through the opening, not through the axle.
        const lip = capPoint(assembly,id,view,new THREE.Vector3());
        lip.z += Math.sign(z)*.029;
        for(const d of [-.036,.036]) {
          const ring = toScreen(lip.clone().add(new THREE.Vector3(0,d,0)));
          if(pick(ring,'mouse',size)===id) through=true;
        }
      }
      if(pick(pt,'mouse',size)!==id) continue;
      centres.add(id);
      for (const dx of [-9,9]) {
        const n = pt.clone();n.x+=dx*2/size.width;
        if(!pick(n,'mouse',size) && pick(n,'touch',size)===id)tolerance=true;
      }
    }
  }
  assert.equal(centres.size,4);
  assert.ok(through);
  assert.ok(tolerance);
  position(size);
  const centre=cap('wheel/front-right');
  const obstacle=new THREE.InstancedMesh(new THREE.BoxGeometry(.22,.18,.056),new THREE.MeshBasicMaterial(),1);
  obstacle.userData.parts=['rail/front'];
  const hit = capPoint(assembly,'wheel/front-right',view,new THREE.Vector3());
  const eye = stock.worldToLocal(view.position.clone());
  obstacle.setMatrixAt(0,new THREE.Matrix4().setPosition(hit.lerp(eye,.012)));
  stock.add(obstacle);subject.pivot.updateMatrixWorld(true);
  assert.equal(pick(centre,'touch',size),null);
  assert.equal(pick(centre,'mouse',size),null);
  obstacle.removeFromParent();obstacle.geometry.dispose();obstacle.material.dispose();obstacle.dispose();
  for(const p of [[0,deck,.548],[-.84,.989,.374],[.498,.578,.39],[.59,.145,.39],[0,1.25,.2]]) {
    const xy=toScreen(new THREE.Vector3(...p).addScaledVector(new THREE.Vector3(0,1,0),-stock.position.y));
    assert.ok(!pick(xy,'mouse',size));
  }
  subject.dispose();
});

test('the exploded overview clears portrait, landscape and fullscreen insets from above, below and around', () => {
  const { subject,position,rig,assembly } = fixture();
  const project=cartProjection(subject), p=new THREE.Vector3(),m=new THREE.Matrix4();
  for(const stroke of [.26,.39,.47,.595,.746,.86,1]) {
    rig.sample(stroke);
    for(const [width,height,top,bottom,left] of [[1374,686,0,0,0],[366,295,0,0,0],
      [320,568,62,63,0],[844,390,62,65,0],[390,844,62,310,0],[1024,680,0,0,250]]) {
      rig.sample(stroke,clearance({width,height,top,bottom,inset:{left}}));
      for(const [a,b] of [[.26,-.48],[.01,1.57],[.34,3.45],[1.54,.023],[-1.53,.44],[-.78,.96]]) {
        const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(a,b,0));
        const action = { cart:true,amount:1,fit:project(stroke,q,rig),pin:p };
        position({width,height,top,bottom,inset:{left,bottom:0},orientation:q,action});
        const bounds=new THREE.Box3();
        const {view}=subject;
        assembly.stock.traverseVisible(mesh=>{
          if(!mesh.isInstancedMesh)return;
          const pts=mesh.geometry.attributes.position;
          for(let i=0;i<mesh.count;i++) {
            mesh.getMatrixAt(i,m);
            m.premultiply(mesh.matrixWorld);
            // Include samples on the true circular rim, never its rotating AABB.
            const stride=Math.max(1,Math.floor(pts.count/16));
            for(let k=0;k<pts.count;k+=stride)bounds.expandByPoint(p.fromBufferAttribute(pts,k).applyMatrix4(m).project(view));
          }
        });
        const {min,max}=bounds;
        assert.ok(min.x>-1+2*left/width && max.x<1 && min.y>-1+2*bottom/height && max.y<1-2*top/height,
          JSON.stringify({stroke,a,b,width,height,min,max}));
      }
    }
  }
  subject.dispose();
});

test('a pause, partial return or emergency exit can start in every beat without leaking cues or changing the next rest pose', () => {
  const {subject,events,launch,action,step,advance,controls}=playback();
  const initial=snapshot(subject.model);
  for(const fast of [false,true]) for(let i=0;i<7;i++) {
    events.length=0;
    launch();
    advance(openingTime(strokeAtGap(i+.56)));
    assert.equal(action.state.beat,i);
    assert.equal(action.state.phase,'opening');
    action.pause();
    const stopped=snapshot(subject.model);
    const count=events.length;
    controls.revision++;
    controls.orientation.setFromAxisAngle(new THREE.Vector3(0,1,0),1.47);
    const chosen=controls.orientation.clone();
    for(let j=0;j<4;j++)assert.equal(step(.1).moving,false);
    assert.ok(controls.orientation.equals(chosen));
    assert.equal(events.length,count);
    assert.ok(stopped.equals(snapshot(subject.model)));
    action.gather(fast);
    action.gather(fast);
    assert.ok(stopped.equals(snapshot(subject.model)));
    // An underside view first backs out (.68 s), then the carriage
    // starts from rest (.134 s) and completes the final pullback.
    advance(fast ? 1.85 : timeToSeat(strokeAtGap(i+.56)) + .68 + .134 + settleSeconds + .05);
    assert.equal(action.active,false);
    assert.ok(initial.equals(snapshot(subject.model)));
    if(fast)assert.ok(events.slice(count).every(([kind])=>kind==='stop'));
    controls.orientation.copy(subject.hero);
  }
  launch();advance(openingTime(4.31/seconds));
  action.gather();advance(.38);
  action.pause();
  const still=snapshot(subject.model);
  step(.25);assert.ok(still.equals(snapshot(subject.model)));
  action.gather(true);advance(1.7);
  assert.equal(action.active,false);
  assert.ok(initial.equals(snapshot(subject.model)));
  subject.dispose();
});

test('macro framing backs out before moving, user input wins, reduced motion is immediate', () => {
  const {subject,action,controls,step,advance,launch,events}=playback();
  const initial=snapshot(subject.model);
  controls.pan.set(3.7,-6); controls.zoom=30;
  launch();step(0);near(controls.zoom,30);
  advance(.35);
  assert.ok(controls.zoom>1 && controls.zoom<30);
  assert.ok(initial.equals(snapshot(subject.model)));
  advance(.39);near(controls.zoom,1);near(controls.pan.length(),0);
  advance(.63);near(controls.zoom,1);near(controls.pan.length(),0);
  controls.revision++;
  const selected=controls.orientation.clone();
  advance(2.2);assert.ok(controls.orientation.equals(selected));
  controls.pan.set(-7,3.2);controls.zoom=30;
  const still=snapshot(subject.model);
  action.gather();advance(.36);
  assert.ok(still.equals(snapshot(subject.model)));
  advance(8);assert.equal(action.active,false);
  assert.ok(initial.equals(snapshot(subject.model)));
  events.length=0;
  launch(true);assert.equal(step(0,true).moving,false);
  assert.equal(action.state.phase,'open');
  assert.ok(!initial.equals(snapshot(subject.model)));
  action.gather();assert.equal(step(0,true),null);
  assert.equal(action.active,false);
  assert.ok(initial.equals(snapshot(subject.model)));
  assert.deepEqual(events.map(([k])=>k),['latch','stop']);
  subject.dispose();
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { fixture, playback, snapshot } from './fixtures/charrette.js';
import { turntableAngles } from '../src/features/visit/focus/controls.js';
import { wheels } from '../src/features/visit/room/exotics/assembly.js';
import { strokeAtGap, openingTime } from '../src/features/visit/room/exotics/explode/score.js';
import { surfacePicker } from '../src/features/visit/room/exotics/explode/hubs.js';
import { wheelPlane } from '../src/features/visit/room/exotics/explode/rim.js';
import { detachedPicker, wheelIds } from '../src/features/visit/room/exotics/wheel/selection.js';
import { wheelSource } from '../src/features/visit/room/exotics/wheel/source.js';
import { wheelModel } from '../src/features/visit/room/exotics/wheel/model.js';
import { finishes } from '../src/features/visit/room/exotics/wheel/finish.js';
import { duration, pairStart } from '../src/features/visit/room/exotics/wheel/motion.js';
import { transfer, rotation, wheelFraming, overview, applyFrame, distance, inspectionNear } from '../src/features/visit/room/exotics/wheel/lens.js';
import { wheelSounds } from '../src/features/visit/room/exotics/wheel/audio.js';
import { director } from '../src/features/visit/room/exotics/wheel/director.js';
import { cartSound, jointSamples } from '../src/features/visit/room/exotics/sound.js';

const near = (a,b,tol=1e-7) => assert.ok(Math.abs(a-b)<tol, a+' ≠ '+b);
const front='wheel/front-right';
const size={width:1374,height:686,top:0,bottom:0};
const point = (x,y,z) => new THREE.Vector3(x,y,z);

function specimen(id=front, side=1) {
  const f=fixture();
  f.rig.engage(id,side);
  f.rig.sample(strokeAtGap(5.37));
  f.position();
  const source=wheelSource(f.subject,id), metal=finishes();
  const model=wheelModel(source,metal,side);
  const parts=new Map([...model.parts.values()].map(p=>[p.key,p]));
  return {...f,model,parts,source,close(){
    model.dispose();
    metal.dispose();
    f.subject.dispose();
  }};
}

test('loose wheel entry checks the fractional stroke, stopped state and both kinds of capture', () => {
  const {action,subject,controls,size,launch,advance,step}=playback();
  launch();advance(openingTime(strokeAtGap(5.37)));
  assert.ok(!action.canInspect);
  action.pause();assert.ok(action.canInspect);
  action.engage(null,size,false,controls);
  for(const g of [4.99,4.999,5,5.37,7]){
    action.seek(g,100*g);step(0);
    assert.ok(!action.canInspect);
    action.release();
    assert.equal(action.canInspect,g>=5);
    action.engage(null,size,false,controls);
  }
  action.release();
  action.gather();advance(.34);
  assert.ok(!action.canInspect);
  action.pause();
  assert.ok(action.canInspect);
  action.gather(true);
  assert.ok(!action.canInspect);
  action.dispose();subject.dispose();
});

test('visible shafts and hub bodies select the right wheel through gaps on both sides', () => {
  const {subject,assembly,rig,position}=fixture();
  rig.sample(strokeAtGap(5.37));
  const first=surfacePicker(subject), choose=detachedPicker(subject,first);
  const small={width:366,height:295};
  const found=new Set(), sides=new Set(), edge=new Set();
  let occluded=0, empty=0, through=0, touched=0;
  const m=new THREE.Matrix4();
  for(const yaw of [-.532,Math.PI-.532,1.13,0]){
    position({...small,orientation:rotation(yaw ? .26:0,yaw),zoom:yaw ? 1:.65});
    for(const {id,z} of wheels){
      const plane=wheelPlane(subject,id,small);
      function sample(p,type='mouse'){
        const uv=plane.ndc(p), hit=first(uv);
        return {hit, selected:choose.pick(uv,type,small,hit), owner:hit?.object.userData.parts?.[hit.instanceId]};
      }
      for(let j=1;j<=14;j++){
        const shaft=assembly.nodes.get(id+'/spoke/'+j).instances.find(s=>s.mesh.geometry.name==='Rayon forgé');
        shaft.mesh.getMatrixAt(shaft.index,m);
        const aim=(r)=>plane.pixel(point(0,r,0).applyMatrix4(m).applyMatrix4(shaft.mesh.matrixWorld).project(subject.view));
        const v=sample(aim(.199));
        if (v.owner?.startsWith(id+'/spoke/') || v.owner===id+'/hub') {
          assert.equal(v.selected,id);
          found.add(id);
          sides.add(id+'/'+plane.sign);
          if(Math.sign(z)===plane.sign)through++;
        } else if(v.hit){
          assert.notEqual(v.selected,id);
          occluded++;
        }
        const rim=sample(aim(.384),'touch');
        const at=rim.hit && assembly.stock.worldToLocal(rim.hit.point.clone()).sub(plane.centre);
        // When almost edge-on, aiming through the tyre's centre plane
        // can actually hit the shaft first. Use the visible point.
        if(rim.owner?.startsWith(id+'/') && Math.hypot(at.x,at.y)>=.373) {
          assert.equal(rim.selected,null);
          edge.add(id);
        }
        const gap=sample(plane.project(j*.45,.219));
        if(!gap.hit){assert.equal(gap.selected,null);empty++}
      }
      const centre=sample(plane.project(0,0),'touch');
      if(!centre.hit && centre.selected===id)touched++;
      if (!yaw) {
        // At phone scale a finger may land a couple of pixels beside
        // the hub in a genuine opening between the spokes.
        for (let n=0;n<14;n++) {
          const v=sample(plane.project(n*Math.PI/7,.073),'touch');
          if(!v.hit && v.selected===id)touched++;
        }
      }
    }
  }
  assert.equal(found.size,4); assert.equal(sides.size,8);assert.equal(edge.size,4);
  assert.ok(occluded>0 && through>0 && empty>0 && touched>0, JSON.stringify({occluded,through,empty,touched}));
  // With a large clear bore a touch in free space must stay a miss.
  position({orientation:rotation(0,0),zoom:3});
  const p=wheelPlane(subject,front,size);
  const centre=p.ndc(p.project(0,0));
  assert.equal(choose.pick(centre,'touch',size,null),null);
  for (const part of [front+'/fastener','axle/right','spring/front','deck/3']){
    const {mesh,index}=assembly.nodes.get(part).instances[0];
    assert.equal(choose.pick(centre,'touch',size,{object:mesh,instanceId:index}),null);
  }
  subject.dispose();
});

test('temporary extraction keeps the exact phase, off-axis projection and all original instances', () => {
  const {subject,position,rig,assembly} = fixture();
  const size={width:1080,height:641,top:56,bottom:56};
  for (const [i,id] of wheelIds.entries()){
    rig.engage(id,i%2 ? -1 : 1);
    rig.sample(strokeAtGap(5.6-i*.11));
    position({...size,orientation:rotation(-.43,.89*i),zoom:2.1,pan:new THREE.Vector2(.24,-.35)});
    const before=snapshot(subject.model), original=wheelSource(subject,id);
    assert.equal(original.parts.size,16);
    assert.ok(!original.parts.has('fastener'));
    const camera=new THREE.PerspectiveCamera(30,1,.24,32);
    const source=original.eye();
    transfer(camera,source,{position:point(0,0,2),q:rotation(0,0),focal:340,x:0,y:0},0,size);
    for(const n of [1,6,9,13]){
      const s=assembly.nodes.get(id+'/spoke/'+n).instances.find(s=>s.mesh.geometry.name==='Rayon forgé');
      const m=new THREE.Matrix4();s.mesh.getMatrixAt(s.index,m);
      const actual=point(0,.241,0).applyMatrix4(m).applyMatrix4(s.mesh.matrixWorld).project(subject.view);
      const rec=original.parts.get('spoke/'+n).find(p=>p.geometry===s.mesh.geometry);
      const local=point(0,.241,0).applyMatrix4(rec.pose).applyAxisAngle(point(0,0,1),original.phase).project(camera);
      near(actual.x,local.x,2e-6);
      near(actual.y,local.y,2e-6);
    }
    const counts=new Map();
    assembly.stock.traverseVisible(o=>{if(o.isInstancedMesh)counts.set(o,o.count)});
    assert.throws(()=>original.withoutWheel(()=>{
      let removed=0;
      for(const [mesh,n] of counts){
        const kept=mesh.userData.parts.filter(p=>!p.startsWith(id+'/')||p===id+'/fastener');
        assert.equal(mesh.count,kept.length);
        removed+=n-mesh.count;
      }
      assert.equal(removed,[...original.parts.values()].flat().length);
      throw Error('interrupted exposure');
    }),/interrupted exposure/);
    assert.ok(snapshot(subject.model).equals(before));
    for(const [mesh,n] of counts)assert.equal(mesh.count,n);
  }
  subject.dispose();
});

test('the complete wheel inventory is reversible, including seven pairs and opposing thrust cages', () => {
  const {source,model,parts,subject,close}=specimen();
  const parent=snapshot(subject.model), rest=snapshot(model.group);
  assert.equal(parts.size,59);
  const seen=new Set();
  for(const p of parts.values()){
    assert.ok(p.label && p.id.startsWith(source.id+'/'));
    near(Math.hypot(...p.axis),1);
    assert.ok(p.anchor.every(Number.isFinite) && p.slots.length>0);
    assert.ok(!p.id.includes('/fastener'));
    for(const {mesh,index} of p.slots){
      const address=mesh.uuid+'/'+index;
      assert.ok(!seen.has(address));
      seen.add(address);
      assert.equal(mesh.userData.parts[index],p.id);
    }
  }
  assert.equal(seen.size,model.group.children.reduce((n,m)=>n+m.count,0));
  const poses=[0,.12,.84,1.42,2.1,2.45,2.85,3.04,3.8,4.6,4.92,5.4,duration];
  const sequence=poses.map(t=>{model.sample(t);return snapshot(model.group)});
  for(let i=0;i<7;i++){
    const a=parts.get('spoke/'+(i+1)), b=parts.get('spoke/'+(i+8));
    model.sample(pairStart(i));
    near(a.shift,0);
    assert.ok(parts.get('rim/inner').shift<-.3 && parts.get('rim/outer').shift>.15);
    assert.ok(parts.get('rim/tyre').shift<-.21);
    model.sample(pairStart(i)+.08);
    near(a.shift,b.shift);assert.ok(a.shift>0);
    a.axis.forEach((n,j)=>near(n,-b.axis[j]));
    if(i<6)near(parts.get('spoke/'+(i+2)).shift,0);
  }
  for (const t of [0,3,4.68,5.2,duration]) {
    model.sample(t);
    for (const side of ['outer','inner']) {
      const p=id=>parts.get('hub/'+side+'/'+id);
      const r=p('cage-in'), l=p('cage-out');
      for(let n=1;n<=12;n++){
        const b=p('ball/'+n);
        near(Math.hypot(b.anchor[0],b.anchor[1]),.02635);
        near(b.angle,r.angle); near(b.angle,l.angle);
        near(b.anchor[2]+b.shift,p('ball/1').anchor[2]+p('ball/1').shift);
        if (side==='inner') { near(b.shift,r.shift); near(b.shift,l.shift); }
        else if (t===duration) { assert.ok(b.shift>r.shift+.052 && l.shift>b.shift+.052); }
      }
    }
  }
  for(let i=poses.length-1;i>=0;i--) {
    model.sample(poses[i]);
    assert.ok(sequence[i].equals(snapshot(model.group)));
    assert.equal(model.sample(poses[i]),false);
  }
  assert.ok(snapshot(model.group).equals(rest));
  assert.ok(snapshot(subject.model).equals(parent));
  let freed=false;
  source.parts.get('spoke/1').find(s=>s.geometry.name==='Rayon forgé').geometry.addEventListener('dispose',()=>freed=true);
  model.dispose();
  assert.equal(freed,false);
  close();
});

test('the actual tyre, caps, balls, retainers and sleeves leave an uninterrupted 37 mm nominal bore', () => {
  const {model,close}=specimen();
  const under = new THREE.Raycaster(point(0,0,1),point(0,0,-1));
  for(const t of [0,.45,1.9,3.15,4.5,5.12,duration]){
    model.sample(t);
    model.group.updateMatrixWorld(true);
    for(let i=0;i<12;i++){
      const a=Math.PI*i/6;
      const r=i===0 ? 0 : .0184;
      under.ray.origin.set(r*Math.cos(a),r*Math.sin(a),1);
      const hits=under.intersectObject(model.group,true);
      assert.equal(hits.length,0,hits[0]?.object.geometry.name);
    }
    under.ray.origin.set(.0197,0,1);
    assert.ok(under.intersectObject(model.group,true).length>0);
  }
  close();
});

test('inspection zoom changes the focal length without moving the eye inside the mechanism', () => {
  const camera = new THREE.PerspectiveCamera(40,1,inspectionNear,32);
  const bounds = [size, {width:390,height:844,top:118,bottom:62}, {width:1920,height:480,top:0,bottom:34}];
  for (const side of [1,-1]) {
    const {model,close}=specimen(front,side);
    const frame=wheelFraming(model);
    for (const t of [0, 2.5, duration]) {
      model.sample(t);
      for (const view of bounds) {
        for (const q of [rotation(...overview(side,view)), rotation(0,0), rotation(0,Math.PI)]) {
          applyFrame(camera,frame(q,view),view);
          const eye=camera.matrixWorld.clone();
          const focal=camera.projectionMatrix.elements[5];
          applyFrame(camera,frame(q,view,36,new THREE.Vector2(-2.2,1.3)),view);
          assert.ok(camera.matrixWorld.equals(eye));
          near(camera.position.length(),distance);
          near(camera.projectionMatrix.elements[5],36*focal);
          near(camera.near,.24);
          near(camera.far,32);
        }
      }
    }
    close();
  }
});

test('paired spokes and bearings have bounded, interruptible mechanical voices', () => {
  const cues=[];
  let stops=0;
  const audio=wheelSounds({cue:(...c)=>cues.push(c),stop:()=>stops++});
  for (let i=0;i<7;i++) {
    const t=pairStart(i)+.074;
    audio.mechanism(t-.01,t);
    audio.mechanism(t,t+.01);
  }
  assert.deepEqual(cues.map(([name,n])=>[name,n]),Array.from({length:7},(_,i)=>['tang',i]));
  for(const [, ,a,b] of cues) near(a,-b);
  cues.length=0;
  audio.mechanism(0,duration);
  const contacts=cues.splice(0);
  assert.equal(contacts.filter(c=>c[0]==='bearing').length,2);
  assert.equal(contacts.filter(c=>c[0]==='rollers').length,1);
  audio.mechanism(duration,0);
  assert.deepEqual(cues.map(t=>t.slice(0,2)),contacts.map(t=>t.slice(0,2)).reverse());
  cues.length=0;
  audio.closing(duration,0);
  assert.equal(cues.filter(c=>c[0]==='companion').length,3);
  contacts.push(...cues.splice(0));
  assert.equal('air' in audio,false);
  audio.stop();
  audio.stop();
  assert.equal(stops,2);
  for (const [name,index] of contacts) {
    const data=jointSamples(44100,name,index);
    assert.ok(data.length<44100 && data.every(Number.isFinite));
    const peak=data.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
    assert.ok(peak>.02 && peak<.4);
    near(data[0],0);near(data.at(-1),0);
  }
});

test('stopping the shared audio context also cancels the queued opposite spoke', () => {
  const audio=globalThis.AudioContext, page=globalThis.document;
  const voices=[], pans=[];
  let contexts=0;
  try {
    globalThis.document={hidden:false};
    globalThis.AudioContext=class {
      constructor(){contexts++}
      state='running';
      currentTime=10;
      sampleRate=44100;
      createBuffer(){return {copyToChannel() {}}}
      createStereoPanner(){
        const pan={value:0};pans.push(pan);
        return {pan,connect(){},disconnect(){}};
      }
      createBufferSource(){
        const node={
          start(t){node.at=t??10},
          stop(){node.stopped=true},
          connect(dest){return dest},
          disconnect(){},
        };
        voices.push(node);
        return node;
      }
      close(){return Promise.resolve()}
    };
    const bus=cartSound(true);
    const wheel=wheelSounds(bus,n=>n<=7 ? .72 : -.64);
    bus.play();
    wheel.stop();
    const u=pairStart(3);
    wheel.mechanism(u,u+.091);
    assert.equal(voices.length,3);
    near(voices[2].at-voices[1].at,.016);
    assert.ok(pans[0].value>0 && pans[1].value<0);
    wheel.stop();
    assert.ok(voices.every(v=>v.stopped));
    wheel.mechanism(u+.091,u);
    assert.ok(pans[2].value<0 && pans[3].value>0);
    bus.toggle();
    wheel.mechanism(0,duration);
    assert.equal(voices.length,5);
    assert.ok(voices.every(v=>v.stopped));
    assert.equal(contexts,1);
    bus.dispose();
  } finally {
    if (audio) globalThis.AudioContext=audio; else delete globalThis.AudioContext;
    if (page) globalThis.document=page; else delete globalThis.document;
  }
});

test('manual inspection preserves the azimuth at either pole and a partly reset pose', () => {
  const {model,close}=specimen();
  model.sample(duration);
  const frame=wheelFraming(model);
  const camera=new THREE.PerspectiveCamera(32,1,inspectionNear,32);
  for (const pitch of [Math.PI/2,-Math.PI/2,.42]) for (const yaw of [.16,.93,1.57,2.213,3.56]) {
    const q=rotation(pitch,yaw);
    const [elevation,azimuth]=turntableAngles(q);
    near(elevation,pitch); near(Math.cos(azimuth),Math.cos(yaw)); near(Math.sin(azimuth),Math.sin(yaw));
    if(pitch===.42) q.slerp(rotation(-.81,-.48),.29);
    const pan=new THREE.Vector2(-2.3,1.8);
    const view=frame(q,size,7,pan);
    applyFrame(camera,view,size);
    near(camera.quaternion.angleTo(q.clone().invert()),0);
    near(camera.position.length(),distance);
    const before=camera.matrixWorld.clone();
    const lens=camera.projectionMatrix.clone();
    applyFrame(camera,frame(q,size,7,pan),size);
    assert.ok(camera.matrixWorld.equals(before));
    assert.ok(camera.projectionMatrix.equals(lens));
  }
  close();
});

test('the local clock yields to the hand, rests when open and closes from the live pose', () => {
  const {source,model,close}=specimen();
  const camera=new THREE.PerspectiveCamera(32,1,inspectionNear,32);
  const input={
    orientation:rotation(.064,-.096),zoom:1,pan:new THREE.Vector2(),revision:0,
    beginShot(){
      return {start:this.orientation.clone(),pan:this.pan.clone(),zoom:this.zoom,revision:this.revision};
    },
    compose(shot,q,zoom,pan) {
      if (shot.revision!==this.revision) return;
      this.orientation.copy(q);this.zoom=zoom;this.pan.copy(pan);
    },
    setHome() {},
  };
  const cues=[];
  const sound=wheelSounds({cue:(...args)=>cues.push(args),stop:()=>{}});
  const run=director(model,source,input,camera,1,sound,()=>{});
  const tick=seconds=>{
    const n=Math.ceil(seconds*30);
    let state;
    for(let i=0;i<n;i++) state=run.step(seconds/n,size,false);
    return state;
  };
  tick(2.54);
  assert.equal(run.state.phase,'unfold');
  run.pause();
  const midway=snapshot(model.group),key=run.time,heard=cues.length;
  tick(2);
  assert.equal(run.time,key);
  assert.ok(snapshot(model.group).equals(midway));
  assert.equal(cues.length,heard);
  assert.ok(run.canMove && !run.moving);
  input.revision++;
  const q=rotation(-.54,2.61);
  input.orientation.copy(q); input.zoom=3.15; input.pan.set(-.7,.9);
  run.pause();
  tick(5.24);
  assert.ok(run.canMove && !run.moving);
  assert.equal(run.state.phase,'open');
  assert.ok(input.orientation.equals(q));
  const normal=camera.matrixWorld.clone();
  const lens=camera.projectionMatrix.clone();
  for (const key of ['canFly','flightTime','traverse','pass']) assert.equal(key in run,false);
  const settled=snapshot(model.group), count=cues.length;
  tick(6);
  assert.equal(run.state.phase,'open');
  assert.equal(run.time,duration);
  assert.equal(cues.length,count);
  assert.ok(snapshot(model.group).equals(settled));
  assert.ok(camera.matrixWorld.equals(normal));
  assert.ok(camera.projectionMatrix.equals(lens));
  run.fold();
  tick(4.5);
  assert.equal(run.state.phase,'assembled');
  assert.equal(run.time,0);
  run.repeat();
  tick(2.73);
  const original=snapshot(model.group);
  run.leave();
  assert.ok(snapshot(model.group).equals(original));
  let prev=run.time;
  for(let n=0;n<72;n++){
    const state=tick(1/30);
    assert.ok(run.time<=prev);
    prev=run.time;
    if(state.done)break;
  }
  assert.equal(run.time,0);
  assert.equal(run.state.phase,'return');
  assert.ok(tick(.2).done);
  close();
});

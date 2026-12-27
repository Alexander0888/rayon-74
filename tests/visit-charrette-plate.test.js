import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { fixture, playback, snapshot } from './fixtures/charrette.js';
import { deck } from '../src/features/visit/room/exotics/layout.js';
import { bite, bore, oakFace, pitch, plateLift, plateZ, screws, screwTurns, seatZ, shank, turns }
  from '../src/features/visit/room/exotics/plateMount.js';
import { crossCues, openingTime, returnSeconds, seconds, timeToSeat }
  from '../src/features/visit/room/exotics/explode/score.js';

const near = (a,b,eps=1e-7) => assert.ok(Math.abs(a-b)<eps, a+' ≠ '+b);
const identity = new THREE.Matrix4();
const pivot = (rig,id,x,z) => new THREE.Vector3(x,deck,z).applyMatrix4(rig.tracks.get(id).world);

// Test the triangles themselves, including the two backings below the
// lettering. A black decal or hidden solid behind a hole must fail.
function exposed(assembly,id) {
  const visible = new Set();
  assembly.stock.traverseVisible(m => visible.add(m));
  return assembly.nodes.get(id).instances.filter(({mesh,index}) =>
    visible.has(mesh) && mesh.userData.parts[index]===id);
}

function faces(assembly,id) {
  const slots = exposed(assembly,id);
  const probe = new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  return (x,y=0) => {
    const hits = [], ray = new THREE.Raycaster(new THREE.Vector3(x,y,.84),new THREE.Vector3(0,0,-1));
    for (const {mesh,index} of slots) {
      const part = new THREE.Mesh(mesh.geometry,probe);
      mesh.getMatrixAt(index,part.matrixWorld);
      ray.intersectObject(part,false,hits);
    }
    return hits;
  };
}

test('two real bores through the entire plaque open onto blind pilots in the oak', () => {
  const {assembly,subject,rig,sample} = fixture();
  const plate = faces(assembly,'plate'), oak = faces(assembly,'side/front');
  near(oak(.012)[0].point.z,oakFace);
  near(plate(.012).at(-1).point.z,oakFace);
  for (const {id,x} of screws) {
    const s = assembly.nodes.get(id);
    assert.equal(s.parent,'plate');
    assert.deepEqual(s.support,['plate','side/front']);
    assert.deepEqual(s.axis,[0,0,1]);
    assert.deepEqual(s.anchor,[x,deck,seatZ]);
    assert.equal(rig.tracks.get(id).parent,false);
    assert.equal(exposed(assembly,id).length,5);
    const screw = faces(assembly,id);
    assert.ok(screw(x)[0].point.z > seatZ);
    assert.ok(screw(x).at(-1).point.z < oakFace-.005);
    assert.ok(oak(x+.00001)[0].point.z < seatZ-shank);
    for (let i=0;i<16;i++) {
      const a = i*Math.PI/8;
      for (const r of [0,.001315,bore-.000015]) {
        assert.equal(plate(x+r*Math.cos(a),r*Math.sin(a)).length,0);
      }
      near(plate(x+.00188*Math.cos(a),.00188*Math.sin(a))[0].point.z,seatZ);
    }
    sample(plateLift);
    assert.equal(screw(x).length,0);
    assert.equal(plate(x).length,0);
    assert.ok(oak(x)[0].point.z < oakFace-.006);
    rig.restore();
  }
  subject.dispose();
});

test('each slot turns counterclockwise on withdrawal, by exactly one revolution per thread pitch', () => {
  const {assembly,subject,rig,sample} = fixture();
  for (const spec of screws) {
    const {id,x,start,free} = spec;
    const slots = exposed(assembly,id);
    const head = slots.find(s=>s.mesh.geometry.name==='Tête fendue');
    const thread = slots.find(s=>s.mesh.geometry.name==='Filet droit');
    const m = new THREE.Matrix4();
    const slot = () => {
      head.mesh.getMatrixAt(head.index,m);
      return Math.atan2(m.elements[1],m.elements[0]);
    };
    // Fit the helical lead from vertices of one crest, independent of
    // the winding curve driving the instance.
    const p = thread.mesh.geometry.attributes.position;
    const point = i => new THREE.Vector3().fromBufferAttribute(p,i);
    const a=point(6*90+2), b=point(6*150+2);
    const angle = 2*Math.PI + Math.atan2(a.x*b.y-a.y*b.x,a.x*b.x+a.y*b.y);
    near((b.z-a.z)*2*Math.PI/angle,pitch,1e-9);
    near(Math.hypot(a.x,a.y),.00131);
    assert.ok(Math.hypot(a.x,a.y)<bore);
    let prev=slot(), spun=0;
    for (let i=0;i<=128;i++) {
      const t=start+(free-start)*i/128;
      sample(t);
      const c=pivot(rig,id,x,seatZ);
      const next=slot(), da=Math.atan2(Math.sin(next-prev),Math.cos(next-prev));
      assert.ok(da>=-1e-7 && da<.28);
      spun+=da;
      near(spun/(Math.PI*2),screwTurns(t,spec));
      near(c.x,x); near(c.y,deck);
      near(c.z-seatZ,pitch*spun/(Math.PI*2),1e-9);
      assert.ok(rig.tracks.get('plate').world.equals(identity));
      prev=next;
    }
    near(spun/(Math.PI*2),turns);
    near(pivot(rig,id,x,seatZ).z-shank,oakFace);
    near(bite,pitch*turns);
    rig.restore();
  }
  subject.dispose();
});

test('points clear axially before drifting, both screws park before the plate leaves and the path reverses exactly', () => {
  const {subject,rig} = fixture();
  const rest = snapshot(subject.model);
  const parked = screws.map(s => {
    rig.sample(s.parked/seconds);
    return rig.tracks.get(s.id).world.clone();
  });
  for (const spacing of [-1,0,2.28]) {
    for (let j=0;j<=920;j++) {
      const t=j/100;
      rig.sample(t/seconds,spacing);
      const plate = rig.tracks.get('plate').world;
      const side = rig.tracks.get('side/front').world;
      const centre = pivot(rig,'plate',0,plateZ);
      assert.equal(plate.equals(identity),t<=plateLift);
      for (const [i,s] of screws.entries()) {
        const tip = pivot(rig,s.id,s.x,seatZ-shank);
        const head = pivot(rig,s.id,s.x,seatZ);
        if (t <= s.clear) {
          near(head.x,s.x); near(tip.x,s.x);
          near(head.y,deck); near(tip.y,deck);
        } else {
          assert.ok(tip.z>plateZ+.0017);
          assert.ok(tip.z>oakFace+side.elements[14]+.006);
        }
        if (t>=s.parked && t<=3.54) assert.ok(rig.tracks.get(s.id).world.equals(parked[i]));
        if (t>plateLift) {
          // Even when the plate passes the screws in depth its entire
          // 68 mm width is inside the space left between them.
          assert.ok(Math.min(Math.abs(tip.x),Math.abs(head.x)) > .034+.0023);
          assert.ok(centre.z>plateZ+side.elements[14]);
        }
      }
    }
  }
  const poses=[0,.10,.141,.222,.331,.387,.42,.47,.53,.555,plateLift,.603,.68,.763,.82,1.8,4.1,9.2];
  const images=poses.map(t=>{ rig.sample(t/seconds); return snapshot(subject.model); });
  for (let i=poses.length-1; i>=0; i--) {
    rig.sample(poses[i]/seconds);
    assert.ok(images[i].equals(snapshot(subject.model)));
    assert.equal(rig.sample(poses[i]/seconds),false);
  }
  assert.ok(rest.equals(snapshot(subject.model)));
  subject.dispose();
});

test('the two contacts and the last turn sound only when their own pose is crossed, in either direction', () => {
  const signature=(from,to) => {
    const hits=[];
    for(let j=0;j<360;j++){
      const x=from+(to-from)*j/360, y=from+(to-from)*(j+1)/360;
      crossCues(x/seconds,y/seconds,(kind,i)=>hits.push([kind,i]));
      crossCues(y/seconds,y/seconds,()=>assert.fail('stopped pose emitted audio'));
    }
    return hits;
  };
  const out=signature(0,.8), back=signature(.8,0);
  assert.deepEqual(out.filter(([k])=>k!=='thread'),[
    ['loosen',0],['loosen',1],['collar',0],['collar',1],['release',0],
  ]);
  assert.deepEqual(back.filter(([k])=>k!=='thread'),[
    ['press',0],['collar',1],['collar',0],['tighten',1],['seal',0],
  ]);
  for(const i of [0,1])for(const list of [out,back]){
    assert.equal(list.filter(([k,id])=>k==='thread' && id===i).length,3);
  }
  assert.ok(timeToSeat(plateLift/seconds)-timeToSeat(screws[1].parked/seconds)>.08);
  near(openingTime(screws[0].free/seconds)-openingTime(screws[0].start/seconds),.206);
});

test('a partial return starts from the wide shot and a manual release has no forced camera or drift', () => {
  const {subject,controls,action,size,advance,launch,step}=playback();
  const air=snapshot(subject.model);
  launch();
  advance(openingTime(.37/seconds));
  action.pause();
  const zoom=controls.zoom, q=controls.orientation.clone(), pan=controls.pan.clone();
  const before=snapshot(subject.model);
  near(zoom,1);near(pan.length(),0);
  action.gather();step(0);
  near(zoom,controls.zoom); near(q.angleTo(controls.orientation),0);
  near(pan.distanceTo(controls.pan),0);
  assert.ok(before.equals(snapshot(subject.model)));
  step(.04);
  assert.ok(controls.zoom>=1 && controls.zoom<1.01);
  advance(.23);
  const held=action.gap;
  action.engage(null,size,false,controls);
  action.seek(held-.014,340);step(.016);
  action.release();
  const manual=snapshot(subject.model), view=controls.orientation.clone();
  advance(1.5);
  near(action.gap,held-.014);
  assert.ok(manual.equals(snapshot(subject.model)));
  action.pause();step(0);near(action.gap,held-.014);
  advance(.66);
  assert.ok(action.gap>held && view.equals(controls.orientation));
  action.gather(true);
  advance(1.8);
  assert.ok(!action.active && air.equals(snapshot(subject.model)));
  subject.dispose();
});

test('only the final seating moves the lens, then it backs away before the last screw stops', () => {
  for (const [width,height,top,bottom] of [[366,295,0,0],[390,844,62,62],[844,390,62,62],[1600,900,0,0]]) {
    const {subject,assembly,controls,action,position,size,launch,step,events}=playback();
    const slots=['plate',...screws.map(s=>s.id)].flatMap(id=>exposed(assembly,id));
    const p=new THREE.Vector3(), m=new THREE.Matrix4();
    Object.assign(size,{width,height,top,bottom});
    launch();
    for (let i=1;i<=92;i++) {
      const frame=step(.1);
      near(frame.time,i*.1);
      near(controls.zoom,1);
      near(controls.pan.length(),0);
      if (i<=2) near(controls.orientation.angleTo(subject.hero),0);
    }
    assert.ok(!events.some(([k])=>['loosen','thread','collar'].includes(k)));
    step(.01);
    assert.equal(action.state.phase,'open');
    action.gather();
    let previous=returnSeconds, peak=0, maxWidth=0;
    for (let i=80;i>=0;i--) {
      const t=i*.02;
      const remaining=timeToSeat(t/seconds);
      const frame=step(previous-remaining);
      previous=remaining;
      near(frame.time,t);
      position({width,height,top,bottom,action:frame,zoom:controls.zoom,pan:controls.pan,orientation:controls.orientation});
      if (i===80) near(controls.zoom,1);
      peak=Math.max(peak,controls.zoom);
      if (i===21) assert.ok(controls.zoom>5 && controls.zoom<=12);
      if (i===10) {
        assert.ok(screwTurns(t,screws[0])>0);
        assert.ok(controls.zoom<peak*.85);
      }
      if (i===0) assert.ok(controls.zoom<1.06);
      const face=frame.mount[0];
      const screenX=x=>p.set(x,face.y,oakFace+face.z)
        .applyMatrix4(assembly.stock.matrixWorld).project(subject.view).x;
      maxWidth=Math.max(maxWidth, Math.abs(screenX(.034)-screenX(-.034))/2);
      for (const {mesh,index} of slots) {
        mesh.getMatrixAt(index,m);
        m.premultiply(mesh.matrixWorld);
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const {min,max}=mesh.geometry.boundingBox;
        for (let k=0;k<8;k++) {
          p.set(k&1 ? min.x : max.x, k&2 ? min.y : max.y, k&4 ? min.z : max.z);
          p.applyMatrix4(m).project(subject.view);
          const y=(1-p.y)*height/2;
          assert.ok(Math.abs(p.x)<.965 && y>top+4 && y<height-bottom-4, width+' / '+i+' / '+mesh.geometry.name);
        }
      }
    }
    // On short landscape windows the available height limits the shot.
    const target=Math.min(.2,.48*(height-top-bottom)/width);
    assert.ok(maxWidth>target*.75 && maxWidth<target*1.18, width+' / '+maxWidth);
    step(.15);
    assert.ok(!action.active);
    near(controls.zoom,1);
    near(controls.pan.length(),0);
    action.dispose();
    subject.dispose();
  }
});

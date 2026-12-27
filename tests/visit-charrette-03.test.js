import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { scalePointer } from '../src/features/visit/focus/rimScale.js';
import { fixture, playback, snapshot } from './fixtures/charrette.js';
import { wheels } from '../src/features/visit/room/exotics/assembly.js';
import { jointSamples } from '../src/features/visit/room/exotics/sound.js';
import { surfacePicker } from '../src/features/visit/room/exotics/explode/hubs.js';
import { ratchet } from '../src/features/visit/room/exotics/explode/ratchet.js';
import { readCentre, rimDial, rimPicker, rimPlane, wheelPlane } from '../src/features/visit/room/exotics/explode/rim.js';
import { beats, gapAtStroke, openingTime, seconds, spokeAngle, strokeAtGap } from '../src/features/visit/room/exotics/explode/score.js';

const near = (a,b,eps=1e-8) => assert.ok(Math.abs(a-b)<eps, a+' ≠ '+b);
const turn = (pitch,yaw) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,0));
const size = { width:366, height:295 };
const front = 'wheel/front-right', rear = 'wheel/rear-left';

test('each physical spoke gap selects one unequal beat, in either direction', () => {
  for (const [i,t] of beats.entries()) {
    near(gapAtStroke(t/seconds),i);
    near(strokeAtGap(i)*seconds,t);
  }
  for (let i=0;i<=7000;i++) near(gapAtStroke(strokeAtGap(i/1000)),i/1000);
  near(strokeAtGap(Math.PI/2/spokeAngle)*seconds,4.25);
  near(strokeAtGap(4.5)*seconds,5.60);
  near(7*spokeAngle,Math.PI);
  assert.equal(gapAtStroke(-1),0);
  assert.equal(gapAtStroke(1.01),7);
});

function projection(yaw,pitch=0,width=960,height=680) {
  const lens = new THREE.PerspectiveCamera(51,width/height,.04,85);
  const world = new THREE.Matrix4().makeRotationFromQuaternion(turn(pitch,yaw)).setPosition(.26,-.23,-2.47);
  return rimPlane(lens.projectionMatrix.multiply(world),new THREE.Vector3(),width,height);
}

test('a clockwise turn through the angle seam drives the same half-turn from either side of an inclined wheel', () => {
  for (const yaw of [0,1.12,Math.PI,Math.PI+.92,-.92]) {
    const p = projection(yaw,.41);
    assert.ok(p.usable);
    assert.equal(p.sign,-Math.sign(Math.cos(yaw)));
    const start = .981*Math.PI*p.sign;
    const at = (g,r) => p.project(start+p.sign*spokeAngle*g,r);
    const dial = rimDial(p,at(0),0);
    for (let i=1;i<=70;i++) {
      const g = i/10;
      dial.move(at(g));
      if (i>6) near(dial.gap,g);
    }
    assert.equal(dial.mode,'turn');
    assert.equal(dial.gap,7);
    dial.move(at(7.8));
    assert.equal(dial.gap,7);
    dial.move(at(7.796));
    near(dial.gap,6.996);
    for (let i=77;i>=0;i--) dial.move(at(i/10));
    assert.equal(dial.gap,0);
    dial.move(at(.003));
    near(dial.gap,.003);
    // The marker starts at the hand irrespective of the starting beat.
    const regrip = rimDial(p,at(4.35),4.35);
    near(p.project(regrip.angleAt(4.35)).distanceTo(at(4.35)),0);
    near(p.project(regrip.angleAt(2.18)).distanceTo(at(2.18)),0);
  }
});

test('taps, small shake, radial drags, edge views and crossing the bore cannot inject an angular jump', () => {
  const p = projection(0);
  const start = p.project(Math.PI/2);
  const tap = rimDial(p,start,2.7,true);
  assert.equal(tap.move(start.clone().add(new THREE.Vector2(3.5,1))),'pending');
  assert.equal(tap.move(p.project(Math.PI/2,.31)),'orbit');
  assert.equal(tap.move(p.project(0)),'orbit');
  near(tap.gap,2.7);
  const d = rimDial(p,start,2.7,true);
  assert.equal(d.move(p.project(Math.PI/2-spokeAngle)),'turn');
  near(d.gap,3.7);
  d.move(p.project(1,.02));
  d.move(p.project(-2));
  near(d.gap,3.7);
  d.move(p.project(Math.PI-2));
  near(d.gap,3.7);
  d.move(p.project(Math.PI-2-.1*spokeAngle,.46));
  near(d.gap,3.8);
  const edge = projection(Math.PI/2);
  assert.ok(!edge.usable);
  assert.equal(rimDial(edge,start,2.3),null);
});

test('live tread picking respects real depth, the inner rim, empty holes, spokes and a detached fastener', () => {
  const {subject,position,rig,assembly} = fixture();
  const first = surfacePicker(subject), rim = rimPicker(subject,first);
  const visible = new Set(), inner = new Set();
  let outside, shaft, air, occluded, hiddenRim;
  for (const yaw of [-.58,Math.PI-.58,1.21]) {
    position({...size,orientation:turn(.245,yaw)});
    for (const {id,z} of wheels) {
      const p = wheelPlane(subject,id,size);
      if (!p.usable) continue;
      assert.equal(rim(p.ndc(p.project(0,0)),'mouse',size,first(p.ndc(p.project(0,0)))),null);
      for (let i=0;i<24;i++) {
        const angle = Math.PI*i/12;
        const xy = p.project(angle), uv = p.ndc(xy);
        const hit = first(uv);
        const picked = rim(uv,'mouse',size,hit);
        if (picked?.id === id) {
          visible.add(id);
          if (p.sign === Math.sign(z)) inner.add(id);
          if (!outside) {
            const beyond = p.ndc(xy.clone().add(xy.clone().sub(p.project(0,0)).setLength(5)));
            if (!first(beyond) && rim(beyond,'touch',size,null)?.id === id) outside = true;
          }
        } else if (hit && !picked && !rim(uv,'touch',size,hit)) occluded = true;
        else if (picked && picked.id!==id) hiddenRim = true;
        if (air && shaft) continue;
        const gap = p.ndc(p.project(angle,.226)), inside = first(gap);
        if (!inside && !rim(gap,'touch',size,null)) air = true;
        if (inside?.object.userData.parts?.[inside.instanceId]?.includes('/spoke/')) {
          assert.equal(rim(gap,'touch',size,inside),null);
          shaft = true;
        }
      }
    }
  }
  assert.equal(visible.size,4);
  assert.equal(inner.size,4);
  assert.ok(air && shaft && outside && occluded && hiddenRim);
  const old = readCentre(assembly,front,new THREE.Vector3());
  rig.sample(1);
  const live = readCentre(assembly,front,new THREE.Vector3());
  assert.ok(live.distanceTo(old)>.6);
  position({...size,orientation:turn(-.37,-.61)});
  const p = wheelPlane(subject,front,size);
  near(p.centre.distanceTo(live),0);
  const fastener = assembly.nodes.get(front+'/fastener').instances[0];
  const centre = new THREE.Vector3().fromArray(fastener.mesh.instanceMatrix.array,16*fastener.index+12);
  const cap = assembly.stock.localToWorld(centre).project(subject.view);
  const hit = first(cap);
  assert.equal(hit.object.userData.parts[hit.instanceId],front+'/fastener');
  assert.equal(rim(cap,'touch',size,hit),null);
  subject.dispose();
});

test('the input replaces only spoke rotation, with no double turn during the wheel exit or drift over ten cycles', () => {
  const {subject,source,assembly,rig} = fixture();
  const rest = snapshot(subject.model), shop = snapshot(source);
  const gaps = Array.from({length:15},(_,i)=>i/2);
  const centre = () => readCentre(assembly,front,new THREE.Vector3());
  const fastener = () => rig.tracks.get(front+'/fastener').world;
  const reference = gaps.map(g => {
    rig.sample(strokeAtGap(g));
    return {c:centre(),m:fastener().clone()};
  });
  rig.restore();
  for (let lap=0;lap<10;lap++) {
    const sign = lap%2 ? -1 : 1;
    rig.engage(front,sign);
    const poses = [];
    for (const g of gaps) {
      rig.sample(strokeAtGap(g));
      near(rig.tracks.get(front).angle,sign*g*spokeAngle);
      near(centre().distanceTo(reference[g*2].c),0,1e-6);
      assert.ok(fastener().equals(reference[g*2].m));
      poses.push(snapshot(subject.model));
    }
    for (const g of gaps.toReversed()) {
      rig.sample(strokeAtGap(g));
      assert.equal(rig.sample(strokeAtGap(g)),false);
      assert.ok(poses.pop().equals(snapshot(subject.model)));
    }
    rig.restore();
    assert.ok(rest.equals(snapshot(subject.model)));
    assert.ok(shop.equals(snapshot(source)));
  }
  subject.dispose();
});

test('pause, a takeover while rolling, a different wheel, continue, reverse and the zero stop share a single pose', () => {
  const {subject,action,size,controls,advance,launch,step,events} = playback(.021);
  const rest = snapshot(subject.model);
  const marker = () => subject.assembly.stock.getObjectByName('Repère de la jante');
  let time=0;
  function take(id) {
    const p = wheelPlane(subject,id,size);
    const d = rimDial(p,p.project(.83),action.gap);
    const before = snapshot(subject.model);
    action.engage(d,size,false,controls,time+=120);
    step();
    assert.ok(action.held && marker().visible);
    assert.ok(before.equals(snapshot(subject.model)));
    return d;
  }
  const seek = g => {
    action.seek(g,time+=110);
    step();
    near(action.gap,g);
  };
  launch();
  advance(openingTime(5.32/seconds));
  const initial = action.gap, q = controls.orientation.clone();
  assert.ok(initial>4 && initial<5);
  const d = take(front);
  seek(initial+.31);
  near(marker().rotation.z,d.angle+d.plane.sign*.31*spokeAngle);
  const live = snapshot(subject.model), count=events.length;
  for (let i=0;i<200;i++) assert.equal(step(.04).changed,false);
  assert.equal(events.length,count);
  assert.ok(live.equals(snapshot(subject.model)));
  action.release();
  assert.ok(!action.held && !marker().visible);
  advance(.53);
  near(action.gap,initial+.31);
  assert.ok(controls.orientation.equals(q));
  take(rear);
  seek(5.17);
  action.release();
  action.pause();
  advance(.18);
  assert.ok(action.gap>5.17);
  assert.ok(controls.orientation.equals(q));
  advance(4);
  assert.equal(action.state.phase,'open');
  action.gather();
  advance(2.54);
  action.pause();
  const stopped=action.gap;
  advance(.52);
  near(action.gap,stopped);
  action.pause();
  advance(.24);
  assert.ok(action.gap<stopped);
  take(front);
  seek(4.36);
  seek(.001);
  const end = marker().rotation.z;
  seek(0);
  near(Math.abs(marker().rotation.z-end),.001*spokeAngle,1e-7);
  assert.ok(action.held && rest.equals(snapshot(subject.model)));
  seek(.002);
  seek(0);
  action.release();
  assert.equal(action.state,null);
  assert.ok(rest.equals(snapshot(subject.model)));
  action.dispose();
  assert.equal(marker(),undefined);
  subject.dispose();
});

test('reduced motion honours manual scrubbing at either endpoint, then uses the explicit automatic command', () => {
  const {subject,action,size,controls,launch,step} = playback();
  launch(true);
  step(0,true);
  assert.equal(action.state.phase,'open');
  action.engage(null,size,true,controls);
  action.seek(3.5,128);
  near(step(.4,true).time,4.25);
  action.release();
  near(step(.4,true).time,4.25);
  action.pause();
  near(step(.4,true).time,9.20);
  action.engage(null,size,true,controls);
  action.seek(4.5,250);
  near(step(0,true).time,5.6);
  action.release();
  action.gather();
  assert.equal(step(.04,true),null);
  assert.ok(!action.active);
  assert.equal(action.gap,0);
  const p = wheelPlane(subject,front,size);
  action.engage(rimDial(p,p.project(.76),action.gap),size,true,controls,470);
  action.seek(.54,599);
  near(step(.023,true).time,.54*.8);
  action.seek(0,690);
  action.release();
  assert.equal(action.state,null);
  action.dispose();
  subject.dispose();
});

test('the pawl is silent at rest and under chatter, rate-limits a fling and retains individual slow seats', () => {
  const heard=[];
  const r = ratchet((kind,index)=>heard.push([kind,index]));
  let g=.95, now=0;
  function move(to,dt=120) {
    r.travel(strokeAtGap(g),strokeAtGap(to),now+=dt);
    g=to;
  }
  move(1.001);
  for (let i=0;i<9;i++) { move(.992); move(1.002); }
  assert.deepEqual(heard,[['notch',1]]);
  move(1.13); move(.95);
  assert.deepEqual(heard,[['notch',1],['brush',0],['notch',1]]);
  heard.length=0;
  r.reset();
  move(7);
  for (let i=0;i<40;i++) move(i%2 ? 7 : 0,1);
  assert.deepEqual(heard,[['stop',7]]);
  for (let i=7000;i>=0;i--) move(i/1000,18);
  const seats = name=>heard.filter(([kind])=>kind===name).map(([,i])=>i);
  assert.deepEqual(seats('board'),[6,5,4,3,2,1,0]);
  assert.deepEqual(seats('wheel'),[3,2,1,0]);
  assert.deepEqual(seats('seal'),[0]);
  assert.deepEqual(seats('notch'),[6,5,4,3,2,1]);
  const n = heard.length;
  for(let i=0;i<100;i++) move(0);
  assert.equal(heard.length,n);
  for (const name of ['grip','notch','stop']) {
    const signal=jointSamples(48000,name);
    assert.ok(signal.every(Number.isFinite));
    assert.ok(signal.some(v=>Math.abs(v)>.05));
    assert.ok(signal.every(v=>Math.abs(v)<.22));
    near(signal.at(-1),0);
  }
});

test('engaging just after the hub tap cannot unwind an extra spoke at the lock', () => {
  const {subject,action,size,controls,launch,step} = playback(.025);
  launch();
  step(.017);
  const p = wheelPlane(subject,front,size);
  const d = rimDial(p,p.project(.86),action.gap);
  action.engage(d,size,false,controls,34);
  step(0);
  const mark = subject.assembly.stock.getObjectByName('Repère de la jante');
  const before = mark.rotation.z;
  action.seek(0,110);
  const pose = step(.015);
  assert.ok(Math.abs(before-mark.rotation.z)<.024);
  assert.equal(pose.lift,0);
  action.release();
  action.dispose();
  subject.dispose();
});

test('the backup track keeps the thumb under the finger and can trim a single pixel without drift', () => {
  const r={left:34,width:140};
  const p=scalePointer({clientX:109,clientY:650,pointerId:17},r,3.5);
  assert.equal(p.id,17);
  near(p.move(109,650),3.5);
  near(p.move(129,633),4.5);
  assert.equal(p.fine,false);
  near(p.move(129,485),4.5);
  assert.equal(p.fine,true);
  near(p.move(130,485),4.5+.05/64);
  near(p.move(129,485),4.5);
  near(p.move(129,650),4.5);
  near(p.move(109,650),3.5);
  const point=scalePointer({clientX:71,clientY:16,pointerId:1},r,6.3);
  near(point.move(71,16),1.85);
  near(point.move(205,16),7);
  near(point.move(-2,160),0);
});

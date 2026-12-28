import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createRecorder, summarize } from '../src/features/visit/benchmark/metrics.js';
import { stageAt, stageById, duration, placeCamera, stages, phaseAt, shotAt } from '../src/features/visit/benchmark/route.js';
import { comparable, conditions, difference, groupValue } from '../src/features/visit/benchmark/comparison.js';
import { createGpuTimer, watchDetail } from '../src/features/visit/benchmark/probes.js';
import { room, roomViews } from '../src/features/visit/room/plan.js';
import { positions as citrus } from '../src/features/visit/room/agrumes/layout.js';
import { positions as orchard } from '../src/features/visit/room/verger/layout.js';
import { rackCratePose } from '../src/features/visit/carrot/layout.js';
import { flightDuration } from '../src/features/visit/room/verger/galaxy/landmarks.js';
import { settledAt, gatheringSeconds } from '../src/features/visit/room/verger/galaxy/motion.js';
import { openingSeconds, returnSeconds, settleSeconds } from '../src/features/visit/room/exotics/explode/score.js';

test('one continuous route with distinct display, effects and stress budgets', () => {
  const totals = {hall:0,effect:0,stress:0};
  const views = roomViews();
  assert.equal(stages.length,26);
  assert.equal(new Set(stages.map(s=>s.id)).size,26);
  for (const [i,s] of stages.entries()) {
    assert.equal(stages[i-1]?.end ?? 0,s.start);
    assert.equal(stageAt(s.start),s);
    assert.equal(s.keys[0][0],s.start);
    assert.ok(views[s.referenceView]);
    for (const [at,...key] of s.keys) {
      assert.deepEqual(shotAt(at),key);
      for (const t of [at-.0001,at+.0001]) {
        const pose=shotAt(t);
        assert.ok(Math.hypot(...pose.slice(0,3).map((p,j)=>p-key[j]))<.001);
        assert.ok(Math.abs(pose[3]-key[3])<.015);
      }
    }
    for (const phase of s.phases??[]) assert.equal(phaseAt(s,phase.start).id,phase.id);
    totals[s.kind]+=s.end-s.start;
  }
  assert.equal(stages.at(-1).end,duration);
  assert.deepEqual(totals,{hall:106,effect:67,stress:4});
  const {planet,galaxy}=stageById;
  assert.equal(planet.end-planet.start,flightDuration);
  assert.ok(Math.abs(galaxy.phases[2].start-galaxy.phases[1].start-settledAt)<1e-7);
  const back = stageById['golden-return'], cart=stageById['cart-mechanism'];
  assert.ok(Math.abs(back.phases[1].start-back.start-gatheringSeconds)<1e-7);
  assert.ok(Math.abs(cart.phases[2].start-cart.phases[1].start-openingSeconds)<1e-7);
  assert.ok(cart.end-cart.phases[2].start>returnSeconds+settleSeconds+.94);
});

test('all 20 close-up targets fit in landscape and portrait throughout their inspection windows', () => {
  const checks=stages.flatMap(s=>s.closeUpCheck?[s.closeUpCheck]:[]);
  assert.equal(checks.length,20);
  const p=new THREE.Vector3();
  for(const aspect of [16/9,16/10,4/3,9/16,19.5/9,9/19.5]) {
    const camera=new THREE.PerspectiveCamera(60,aspect,.023,68);
    for(const {target,point,from,to} of checks){
      for(let i=Math.round(from*100);i<=Math.round(to*100);i++){
        placeCamera(camera,i/100);
        p.fromArray(point).project(camera);
        assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.9 && p.z>0 && p.z<1,target+' '+i/100+' '+aspect);
      }
    }
  }
});

test('measures actual detail changes on the Navel and Golden approaches', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60,1.5,.023,68);
  for(const [stand,positions,name,thresholds] of [
    ['citrus',citrus,'navelFeuilles-agrumes:2:3',[1.32]],
    ['pear-stand',orchard,'blush-16',[1.04,1.99]],
  ]) {
    const [x,z,yaw]=room.stands[stand];
    const p=rackCratePose({x,z,yaw,slope:.35,y:.68},positions,
      {slot:positions.findIndex(s=>s.productId===name)},.0045);
    const lod=new THREE.LOD();
    lod.name=name; lod.position.set(p.x,p.y,p.z);
    for(const distance of [0,...thresholds])lod.addLevel(new THREE.Mesh(),distance);
    scene.add(lod);
  }
  scene.updateMatrixWorld();
  const probe=watchDetail(scene,camera);
  for(const [stage,expected] of [[stageById.oranges,['far','near','far']],[stageById.apples,['far','middle','near','middle']]]){
    const actual=[];
    for(let i=stage.start*100;i<stage.end*100;i++){
      placeCamera(camera,i/100);
      probe.reset(stage.id);
      scene.children.forEach(lod=>lod.update(camera));
      assert.equal(probe.sample(stage.id),null);
      scene.children.forEach(lod=>lod.levels[lod.getCurrentLevel()].object.onAfterRender(null,scene,camera));
      const d=probe.sample(stage.id);
      if(d.level!==actual.at(-1))actual.push(d.level);
    }
    assert.deepEqual(actual,expected);
  }
  probe.dispose();
});

const metadata = {display:{width:1280,height:800,cadence:60},device:{},graphics:{},build:{}};
function simulation() {
  const recorder=createRecorder();
  // Synthetic clock. A 200 ms frame straddles overview / 4M. The two
  // portions of the route deliberately run at different rates.
  for(let ms=0;ms<duration*1000;){
    const sample=recorder.frame(ms/1000);
    Object.assign(sample,{calls:10,triangles:100,cpu:4});
    if(sample.stage==='oranges')sample.detail={level:ms<66000?'far':'near',distance:ms<66000?2:.7};
    ms+=ms===2900?200:ms>=173000?100:stageAt(ms/1000).kind==='effect'?20:10;
  }
  return recorder.finish(duration,metadata);
}
test('the slow boundary belongs to its starting pose once, stress never dilutes the main FPS', () => {
  const report=simulation(), {hall,effect,normal,stress}=report.summary;
  assert.equal(report.stages[0].peak,200);
  assert.equal(report.stages[0].peakAt,2.9);
  assert.equal(report.stages[1].peak,10);
  assert.equal(hall.elapsed,106000);
  assert.equal(effect.fps,50);
  assert.equal(stress.fps,10);
  assert.equal(normal.elapsed,173000);
  assert.equal(normal.frames,hall.frames+effect.frames);
  assert.ok(Math.abs(normal.fps-normal.frames/173)<.001);
  assert.equal(report.stages.find(s=>s.id==='oranges').lod.switches[0].t,66);
  assert.deepEqual(report.series.find(s=>s[0]===2.75),[2.75,10,200,2.9]);
  assert.ok(report.series.length<=708);
  assert.ok(JSON.stringify(report).length<110000);
});

test('sparse and interrupted runs cannot produce misleading percentiles or completed reports', () => {
  const few = summarize([{t:0,ms:100},{t:.1,ms:20}]);
  assert.equal(few.p95,null);assert.equal(few.low,null);assert.equal(few.gpu,null);
  const many = summarize(Array.from({length:500},(_,i)=>({ms:i<5?50:10,t:i})));
  assert.equal(many.low,20);
  assert.equal(many.p95,10);
  assert.equal(many.peak,50);
  const partial = createRecorder();
  partial.frame(0);
  assert.throws(()=>partial.finish(120,metadata),/incomplet/);
  const skipped = createRecorder();skipped.frame(0);
  assert.throws(()=>skipped.finish(177,metadata),/manquant/);
});

test('comparisons disclose changed conditions and exclude incompatible sections',()=>{
  const a=simulation(),b=structuredClone(a);
  assert.deepEqual(conditions(a,b).warnings,[]);
  b.display.width=2000;b.route='2.0';b.stages[1].revision=2;
  assert.equal(conditions(a,b).warnings.length,2);
  assert.equal(conditions(a,b).matchRoute,false);
  assert.equal(comparable(a,b,'four-m'),false);
  assert.equal(comparable(a,b,'apples'),true);
  assert.deepEqual(groupValue([10,40,20]),{value:20,min:10,max:40});
  assert.deepEqual(difference(20,15,true),{delta:-5,percent:-25,better:true});
  assert.equal(difference(null,10),null);
});

test('GPU timer queries are asynchronous, missing or disjoint values stay absent',()=>{
  assert.equal(createGpuTimer({getExtension:()=>null}),null);
  const ext={TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2};
  let ready=false,disjoint=false,deleted=0;
  const gl={QUERY_RESULT_AVAILABLE:3,QUERY_RESULT:4,getExtension:()=>ext,createQuery:()=>({}),
    beginQuery(){},endQuery(){},deleteQuery(){deleted++;},
    getQueryParameter(_,key){if(key===3)return ready;assert.ok(ready);return 1.25e6;},
    getParameter(){return disjoint;}};
  const timer=createGpuTimer(gl),a={},b={};
  timer.begin(a);timer.end();timer.poll();assert.equal(a.gpu,undefined);
  ready=true;timer.poll();assert.equal(a.gpu,1.25);
  timer.begin(b);timer.end();disjoint=true;timer.poll();
  assert.equal(b.gpu,undefined);assert.equal(deleted,2);
  timer.dispose();
});

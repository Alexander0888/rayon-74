import * as THREE from 'three';
import { createSubject } from '../../src/features/visit/focus/subject.js';
import { createTargetPicker } from '../../src/features/visit/focus/targets.js';
import { exoticCart } from '../../src/features/visit/room/exotics/display.js';
import { cartTarget } from '../../src/features/visit/room/exotics/inspection.js';
import { explosionRig } from '../../src/features/visit/room/exotics/explode/rig.js';
import { seconds } from '../../src/features/visit/room/exotics/explode/score.js';

export function fixture(elapsed = 3) {
  const keys = ['oak','pine','wire','steel','iron','brass','dark','plain','net','produce','mesh','film','sachet','ink'];
  const m = Object.fromEntries(keys.map(key => [key,new THREE.MeshStandardMaterial()]));
  const source = exoticCart(m,{});
  source.updateMatrixWorld();
  const target = createTargetPicker([cartTarget(source,'Charrette')],()=>false)(
    new THREE.Ray(new THREE.Vector3(.498,.398,2),new THREE.Vector3(0,0,-1)));
  const camera = new THREE.PerspectiveCamera(41.6,2,.023,68);
  camera.position.set(.11,1.672,2.86);
  camera.lookAt(.266,.734,.035);
  camera.updateMatrixWorld();
  const subject = createSubject(target,camera,new AbortController().signal);
  const { assembly, hero } = subject;
  function position(options = {}) {
    subject.place({ width:1374,height:686,inset:{left:0,bottom:0},progress:1,zoom:1,orientation:hero,
      phase:'inspect',bob:0,reduced:false,settings:target.profile.settings,dt:elapsed,...options });
    subject.pivot.updateMatrixWorld(true);
    subject.view.updateMatrixWorld();
  }
  position();
  const rig = explosionRig(assembly,target.wheel,subject.wheelSpeed());
  const sample = t => rig.sample(t/seconds);
  const shift = id => new THREE.Vector3().setFromMatrixPosition(rig.tracks.get(id).world);
  return { source,target,subject,position,rig,sample,shift,assembly };
}

export function snapshot(root) {
  const groups = [];
  root.traverse(node => { if (node.isInstancedMesh) groups.push(Buffer.from(node.instanceMatrix.array.buffer)); });
  return Buffer.concat(groups);
}

export function playback(elapsed) {
  const scene = fixture(elapsed);
  const {target,subject}=scene;
  const events=[];
  const action=target.createAction(subject,()=>{},{
    cue:(kind,i)=>events.push([kind,i]), stop:()=>events.push(['stop']), forget() {},
  });
  const controls = {
    orientation:subject.hero.clone(), zoom:1, pan:new THREE.Vector2(), revision:0,
    takeControl() { this.revision++; },
    beginShot() {
      return { revision:this.revision, start:this.orientation.clone(), zoom:this.zoom, pan:this.pan.clone() };
    },
    compose(shot,q,scale,offset) {
      if(shot.revision!==this.revision)return;
      this.orientation.copy(q);
      this.zoom=scale;
      this.pan.copy(offset);
    },
  };
  const size = {width:1374,height:686,inset:{left:0,bottom:0},top:0,bottom:0,settings:target.profile.settings};
  const step=(dt=.05,reduced=false)=>action.update(dt,size,controls.orientation.clone(),reduced);
  function advance(duration) {
    for(let i=0;i<Math.ceil(duration/.05)&&action.active;i++)step(Math.min(.05,duration-i*.05));
  }
  return {...scene,size,events,controls,action,step,advance,launch:(reduced=false)=>
    action.launch(target.wheel,size,reduced,controls)};
}

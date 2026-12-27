import * as THREE from 'three';
import { inspectionControls } from '../../../focus/controls.js';
import { wheelSource } from './source.js';
import { wheelNames } from './selection.js';
import { wheelModel } from './model.js';
import { finishes, illumination } from './finish.js';
import { wheelSounds } from './audio.js';
import { director } from './director.js';
import { inspectionNear, sideYaw } from './lens.js';
import { surroundings } from './surround.js';

export function inspectWheel({id,parent,renderer,canvas,redraw,motion,notify,size,close,done}) {
  const source = wheelSource(parent.subject,id);
  const front = source.eye().position.z>0 ? 1 : -1;
  const scene = new THREE.Scene();
  scene.name = 'Atelier de la roue';
  const camera = new THREE.PerspectiveCamera(32,1,inspectionNear,32);
  const materials = finishes(), lights = illumination(scene);
  const model = wheelModel(source,materials,front);
  scene.add(model.group);
  const surround = surroundings(renderer,scene);
  const controller = new AbortController();
  const tip = new THREE.Vector3();
  const sound = wheelSounds(parent.sound,n=>{
    const p = model.parts.get(id+'/spoke/'+n);
    tip.fromArray(p.axis).multiplyScalar(.346+p.shift);
    return tip.applyMatrix4(model.group.matrixWorld).project(camera).x;
  });
  sound.stop();
  let action, needsCapture=true, first=true, running=false;
  const controls = inspectionControls(canvas,[.064,sideYaw(front)-.096,0],{
    maxZoom:36, turntable:true, motion,signal:controller.signal,
    close,redraw,ready:()=>action.canMove,active:()=>true,
    shortcut(key) { if (key === ' ') action.pause(); },
  });
  action = director(model,source,controls,camera,front,sound,notify);
  // Keep the last complete cart on screen while the driver prepares
  // the metal shader. There is no clock to catch up and Back works
  // before the first wheel exposure, even on a cold mobile GPU.
  let preparing = renderer.extensions.has('KHR_parallel_shader_compile');
  function ready() {
    if (controller.signal.aborted) return;
    preparing=false;
    redraw();
  }
  if (preparing) void renderer.compileAsync(scene,camera).then(ready,ready);
  const waiting = () => preparing && !action.state.leaving;
  const stacks=['outer','inner'].map(side=>
    ['race-in','cage-in','cage-out','race-out'].map(key=>model.parts.get(id+'/hub/'+side+'/'+key)));
  function updateReflections() {
    for (const [i,stack] of stacks.entries()) {
      const position = i ? materials.bearingIn : materials.bearingOut;
      for (let j=0;j<stack.length;j++) position.value.setComponent(j,stack[j].anchor[2]+stack[j].shift);
      materials.cageAngle.value.setComponent(i,source.phase+stack[1].angle);
    }
  }
  function draw(dt) {
    if (waiting()) return false;
    const current=size();
    const shifting=action.canMove && controls.update(dt,false);
    // Resume from the last displayed pose without spending time that elapsed while idle.
    const frame=action.step(running ? dt : 0,current,motion.matches);
    running=action.moving;
    if (frame.done) { done(); return true; }
    if (needsCapture) {
      surround.capture(parent,source);
      needsCapture=false;
      first=true;
    }
    if (first || frame.moved) updateReflections();
    surround.place(frame.fade,frame.shade,current);
    renderer.shadowMap.needsUpdate = first || frame.moved;
    first=false;
    renderer.render(scene,camera);
    return action.moving || shifting;
  }
  function dispose() {
    controller.abort();
    sound.stop();
    surround.dispose();
    lights.dispose();
    model.dispose();
    materials.dispose();
  }
  return {
    controls,camera,model,action,draw,dispose,
    get state(){return {...action.state,id,label:wheelNames[id]};},
    get needsCapture() {return needsCapture;},
    get waiting() {return waiting();},
    resize(){controls.cancel();needsCapture=true;},
    command(name) {
      if (name==='assemble') action.fold();
      else if (name==='repeat') action.repeat();
      else if (name==='back') action.leave();
    },
  };
}

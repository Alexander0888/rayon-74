import * as THREE from 'three';
import { turntableAngles } from '../../../focus/controls.js';
import { arrival, duration } from './motion.js';
import { transfer, applyFrame, wheelFraming, overview, rotation, sideYaw } from './lens.js';

const {smootherstep:ease} = THREE.MathUtils;
const linear = u => u<.16 ? .16*(u/.16)**3*(1-.5*u/.16)/.84
  : u>.84 ? 1-linear(1-u) : (u-.08)/.84;
const frontal = side => [.064,sideYaw(side)-.096,0];

// This clock owns only the isolated wheel. The entire parent drive
// (including any residual rotations learned from other rims) is idle.
export function director(model,source,controls,camera,front,sound,changed) {
  const frame = wheelFraming(model);
  const q=new THREE.Quaternion(), pan = new THREE.Vector2();
  let phase='enter', paused=false, leaving=false;
  let arrivalTime=0, t=0, facing=front;
  let start, length, from, elapsed;
  const side = () => Math.cos(turntableAngles(controls.orientation)[1])<0 ? -1 : 1;
  const running = () => !['assembled','open'].includes(phase);
  const resetGoal = size => controls.setHome(t<3.65 ? frontal(facing) : overview(facing,size));

  function begin() {
    start=controls.beginShot();
    facing=side();
    t=0;
    phase='unfold';
    paused=false;
  }
  function assemble(out) {
    start=controls.beginShot();
    facing=side();
    from=t;
    elapsed=0;
    length=out ? Math.min(2.14,.19+.45*t) : Math.min(4.37,.25+.77*t);
    phase='fold';
    paused=false;
  }
  function depart() {
    start=controls.beginShot();
    phase='return';
    elapsed=0;
    length=Math.max(.18,arrivalTime*.77);
    from=arrivalTime;
    paused=false;
  }
  let shot=controls.beginShot();
  function leave() {
    if (leaving) return;
    leaving=true;
    sound.stop();
    if (!arrivalTime) {
      phase='return';elapsed=0;length=.01;from=0;
    } else if (t>0) assemble(true);
    else depart();
    changed();
  }
  function fold() {
    if (leaving || !['open','unfold'].includes(phase)) return;
    sound.stop();
    assemble(false);
    changed();
  }
  function repeat() {
    if (phase!=='assembled' || leaving) return;
    begin();
    shot=start;
    changed();
  }
  function pause() {
    if (leaving || !running()) return;
    paused=!paused;
    if (paused) sound.stop();
    changed();
  }
  const stage={shade:0,fade:1,done:false};
  function step(dt,size,minimal) {
    const delta=paused ? 0 : dt;
    const prev=t, was=phase;

    if (phase==='enter') {
      arrivalTime=minimal ? arrival : Math.min(arrival,arrivalTime+delta);
      if (arrivalTime===arrival) phase='unfold';
    }
    if (phase==='unfold') {
      t=minimal ? duration : Math.min(duration,t+(was==='enter'?0:delta));
      // A shallow turn exposes the axial gaps. Come square to the
      // spokes exactly as the first pair clears its open sockets.
      const align=ease(t,0,1.27);
      q.slerpQuaternions(shot.start,rotation(.177,sideYaw(facing)-.535),align);
      q.slerp(rotation(0,sideYaw(facing)),ease(t,1.31,2.925));
      q.slerp(rotation(...overview(facing,size)),ease(t,3.62,5.81));
      controls.compose(shot,q,shot.zoom**(1-align),pan.copy(shot.pan).multiplyScalar(1-align));
      if (t>=duration) phase='open';
    } else if (phase==='fold') {
      elapsed+=delta;
      const u=minimal ? 1 : Math.min(1,elapsed/length);
      t=from*(1-linear(u));
      const align=ease(u,0,.72);
      const zoom=start.zoom**(1-align);
      q.slerpQuaternions(start.start,rotation(...frontal(facing)),ease(u,0,.92));
      controls.compose(start,q,zoom,pan.copy(start.pan).multiplyScalar(
        Math.abs(start.zoom-1)<.0001 ? 1-align : (zoom-1)/(start.zoom-1)));
      if (u===1) {
        phase='assembled';
        if (leaving) depart();
      }
    }
    if (phase==='return') {
      elapsed+=delta;
      arrivalTime=from*(1-(minimal ? 1 : Math.min(1,elapsed/length)));
      if (!arrivalTime) stage.done=true;
    }
    if (was!==phase) changed();
    if (!minimal && !paused && !leaving && t!==prev) sound.mechanism(prev,t);
    if (leaving && !minimal && prev>t) {
      sound.closing(prev,t);
      if (!t) sound.seat();
    }
    stage.moved=model.sample(t);
    resetGoal(size);
    stage.shade=ease(arrivalTime,0,.72);
    stage.fade=ease(arrivalTime,0,.206);
    const target=frame(controls.orientation,size,controls.zoom,controls.pan);
    const u=ease(arrivalTime,.206,arrival-.13);
    if (u<1) transfer(camera,source.eye(),target,u,size);
    else applyFrame(camera,target,size);
    return stage;
  }

  return {
    step, fold, repeat, pause, leave,
    get moving() { return running() && !paused; },
    get canMove() { return !leaving; },
    get state() { return {phase, paused, leaving, side:facing}; },
    get time() { return t; },
  };
}

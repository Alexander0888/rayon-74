import * as THREE from 'three';
import { plateZ } from '../plateMount.js';
import { deck } from '../layout.js';
import { seconds } from './score.js';

const { smootherstep: ease, clamp } = THREE.MathUtils;
const view = (pitch,yaw) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,0));

export function direction(subject) {
  const side = Math.sign(subject.angle[1]);
  const market = view(.408,.375*side), carriage = view(.124,.733*side);
  const planks = view(.394,.424*side), overview = view(.262,.477*side);
  const signature = view(.135,-.26), thread = view(.245,-.42);
  const close = new THREE.Quaternion();
  const initial = subject.frame(subject.hero);
  const q = new THREE.Quaternion(), point = new THREE.Vector3(), pan = new THREE.Vector2();
  let shot, controls, lead, automatic;
  function start(input, assembling, fast, reduced) {
    controls = input;
    shot = controls.beginShot();
    const under = shot.start.angleTo(subject.hero) > 1.14;
    automatic = assembling || !under;
    const wide = Math.abs(shot.zoom-1) > .001 || shot.pan.lengthSq() > .0001;
    const backOut = clamp(.22+.185*Math.abs(Math.log(shot.zoom)),.22,.74);
    lead = reduced ? 0 : wide ? (fast ? .37 : backOut) : assembling && under ? (fast ? .29 : .68) : 0;
    return lead;
  }

  // Ease off the current macro view around the very same point. Returning
  // from underneath first backs away, then turns the whole mechanism.
  function prepare(elapsed, assembling, reduced) {
    const u = reduced || !lead ? 1 : ease(elapsed,0,lead);
    const zoom = shot.zoom ** (1-u);
    const fraction = Math.abs(shot.zoom-1) < .0001 ? 1-u : (zoom-1)/(shot.zoom-1);
    pan.copy(shot.pan).multiplyScalar(fraction);
    q.copy(shot.start);
    if (assembling && lead) q.slerp(overview,ease(u,.37,1));
    controls.compose(shot,q,zoom,pan);
  }

  function advance(t, elapsed, assembling, fast, remaining, size, plate) {
    if (controls.revision !== shot.revision || !automatic) return;
    pan.set(0,0);
    // The outbound shot stays on the whole cart, including the release
    // of the plaque. The lens and target only move in for final seating.
    if (!assembling) {
      q.copy(shot.start).slerp(market,ease(t,.26,2.55))
        .slerp(carriage,ease(t,2.61,5.65)).slerp(planks,ease(t,5.72,7.95))
        .slerp(overview,ease(t,7.69,seconds));
      return controls.compose(shot,q,1,pan);
    }
    q.copy(lead ? overview : shot.start);
    if (fast) {
      q.slerp(subject.hero,ease(elapsed,0,.63));
      return controls.compose(shot,q,1,pan);
    }

    const enter = ease(elapsed,0,.94);
    q.slerp(planks,enter * ease(t,5.55,7.39));
    q.slerp(carriage,enter * ease(t,3.32,5.22) * (1-ease(t,5.72,7.64)));
    q.slerp(market,enter * (1-ease(t,2.56,4.69)));
    const approach = enter * (1-ease(t,.56,1.65));
    if (approach > 0) {
      close.copy(signature).slerp(thread,ease(t,.17,.44));
      q.slerp(close,approach);
    }
    // Begin widening before the last two heads are tight. For a short
    // partial return, start exactly at the current orbit and avoid a lunge.
    const retreat = .99;
    q.slerp(subject.hero,1-ease(remaining,0,Math.min(retreat,elapsed+remaining)));
    // The mechanical clock changes speed as the last fruit settles.
    // Ease the lens in real seconds so it never races through that join.
    const push = enter * (1-ease(remaining,1.64,2.60)) * ease(remaining,0,retreat);
    let zoom = 1;
    if (push > 0) {
      const {width,height,inset,top,bottom,settings} = size;
      const box = subject.frame(q), w = width-inset.left, h = height-top-bottom;
      const scale = Math.min(settings.size*Math.min(w/initial.w,h/initial.h),
        .92*w/box.w, .91*h/(box.h+2*settings.amplitude));
      // A steady frame around the oak rail, about one fifth of the
      // available width for the real 68 mm plate. No second push-in.
      const sizeOnScreen = Math.min(.2*w,.48*h);
      zoom = clamp(sizeOnScreen/(.068*scale),2.6,12) ** push;
      point.set(0,deck,plateZ).applyMatrix4(plate);
      point.y += subject.assembly.stock.position.y-deck-.046*(point.z-plateZ);
      point.z = plateZ + .43*(point.z-plateZ);
      point.add(subject.model.position).applyQuaternion(q);
      const k = subject.distance/(subject.distance-point.z);
      const focus = 1-(1-push)**4;
      pan.set((box.x-point.x*k)*2/width,(box.y-point.y*k)*2/height)
        .multiplyScalar(focus*scale*zoom);
    }
    controls.compose(shot,q,zoom,pan);
  }
  // Complete the lens move exactly, even when the last integration step
  // straddles the end time. A manually interrupted shot is never applied.
  function settle() {
    controls.compose(shot,subject.hero,1,pan.set(0,0));
  }
  return { start, prepare, advance, settle };
}

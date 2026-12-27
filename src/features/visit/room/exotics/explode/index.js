import * as THREE from 'three';
import { wheels } from '../assembly.js';
import { oakFace, screws, seatZ } from '../plateMount.js';
import { deck } from '../layout.js';
import { wheelOrder } from './mechanism.js';
import { capPoint, hubPicker, surfacePicker } from './hubs.js';
import { readCentre, rimDial, rimPicker } from './rim.js';
import { brassWitness } from './witness.js';
import { ratchet } from './ratchet.js';
import { detachedPicker } from '../wheel/selection.js';
import { direction } from './camera.js';
import { explosionRig } from './rig.js';
import { cartProjection, clearance } from './projection.js';
import { beatAt, crossCues, gapAtStroke, opening, openingTime, returning, seconds, settleSeconds, strokeAtGap, timeToSeat } from './score.js';

const { smoothstep, smootherstep: ease } = THREE.MathUtils;

// One clock and one writer while the action owns the airborne assembly.
// The shop, the lift clock and the user-controlled camera stay independent.
export function automaticCart(subject, notify, sound) {
  const touch = new THREE.Vector3(), origin = new THREE.Vector3();
  let order;
  const first = surfacePicker(subject);
  const findHub = hubPicker(subject,touch,first), findRim = rimPicker(subject,first);
  const detached = detachedPicker(subject,first);
  const canInspect = () => !fast && !held && (phase==='open' || paused) && gapAtStroke(stroke)>=5;
  const clicks = ratchet(strike);
  let manual = false, held = false, guide = null, mark, anchor, guided = true;
  const camera = direction(subject);
  const frame = { cart:true, pin:new THREE.Vector3(),
    mount: [new THREE.Vector3(), ...screws.map(() => new THREE.Vector3())],
  };
  let phase = null, paused = false, fast = false, controls, rig, projection;
  let lead = 0, elapsed = 0, stroke = 0, brake = 0, left = 0, rate = 1, seated = 0, beat = 0;
  let fadeStart = 0, fadeEnd = 0, reduced = false, restart = 0;

  function stereo(position) {
    return subject.assembly.stock.localToWorld(position).project(subject.view).x;
  }
  function strike(kind, index) {
    // Avoid stacking ten miniature contacts on the wide shot. Keep
    // the latch and plate release, and the full detail for hand and return.
    if (phase === 'opening' && (kind === 'loosen' || kind === 'thread' || kind === 'collar')) return;
    const id = kind === 'board' || kind === 'lift' ? 'deck/' + (index+1)
      : kind === 'wheel' || kind === 'roll' ? order[index]
      : kind === 'release' || kind === 'press' ? 'plate'
      : ['thread','collar','loosen','tighten','seal'].includes(kind) ? screws[index].id : null;
    if (guide && (kind === 'grip' || kind === 'notch' || kind === 'stop')) {
      readCentre(subject.assembly,guide.plane.id,origin);
      return sound.cue(kind,index,stereo(origin));
    }
    if (!id) return sound.cue(kind,index);
    // Sample the actual projected contact, not an assumed left/right
    // sequence. Turning the cart also turns the sound field.
    origin.fromArray(subject.assembly.nodes.get(id).anchor).applyMatrix4(rig.tracks.get(id).world);
    origin.y -= deck;
    sound.cue(kind,index,stereo(origin));
  }

  function bind(id, size, minimal, input, byHand) {
    clicks.reset();
    manual = byHand;
    guided = !byHand;
    controls = input;
    paused = fast = false;
    reduced = minimal;
    frame.lift = stroke = elapsed = seated = beat = 0;
    frame.pin.copy(touch);
    order = wheelOrder(id);
    rig = explosionRig(subject.assembly,id,byHand || size.paused ? 0 : subject.wheelSpeed());
    projection = cartProjection(subject);
  }
  function launch(id, size, minimal, input) {
    if (phase || !id) return;
    sound.cue('latch',0,stereo(origin.copy(touch)));
    bind(id,size,minimal,input,false);
    lead = camera.start(controls,false,false,minimal);
    phase = 'opening';
    notify();
  }
  function engage(dial, size, minimal, input, now) {
    if (fast || held || (!phase && !dial)) return;
    input.takeControl();
    if (!manual) {
      sound.stop();
      // Preserve the current levitation offset. Restore the airborne
      // value on the way back to zero, before releasing the wheel.
      fadeStart = phase ? frame.lift : 0;
      fadeEnd = Math.min(.38,stroke*seconds);
    }
    if (!phase) bind(dial.plane.id,size,minimal,input,true);
    guided = false;
    held = manual = paused = true;
    lead = elapsed = brake = seated = 0;
    phase = 'manual';
    guide = dial;
    anchor = null;
    if (dial) {
      const {id,sign} = dial.plane;
      dial.initialTurn = rig.tracks.get(id).angle ?? 0;
      rig.engage(id,sign);
      if (size.zoom > 1.12) {
        anchor = {
          dial, point: new THREE.Vector3(), pan: input.pan.clone(),
          revision: input.revision, follow: input.follow,
        };
      }
      mark ??= brassWitness(subject.assembly);
      mark.fit(dial.plane.major);
      clicks.grip(now);
    }
    notify();
  }
  function seek(gap, now) {
    if (!held || fast || !Number.isFinite(gap)) return;
    const next = strokeAtGap(gap);
    if (next === stroke) return;
    clicks.travel(stroke,next,now);
    stroke = next;
    return true;
  }
  function release() {
    if (!held) return;
    sound.forget();
    held = false;
    if (stroke === rig.stroke) anchor = null;
    guide = null;
    mark?.place(null);
    if (stroke===0) return finish();
    paused = stroke<1;
    phase = paused ? 'manual' : 'open';
    notify();
  }
  function resume() {
    if (held || phase !== 'manual') return;
    rig.disengage();
    lead = brake = seated = 0;
    elapsed = openingTime(stroke);
    fadeStart = frame.lift;
    guided = manual = paused = false;
    phase = 'opening';
    notify();
  }
  function gather(urgent = false) {
    if (!phase || fast || (phase === 'gather' && !urgent)) return;
    if (held) release();
    if (!phase) return;
    sound.stop();
    rig.disengage();
    guided = true;
    manual = false;
    fast = urgent;
    fadeStart = frame.lift ?? 0;
    lead = camera.start(controls,true,fast,reduced);
    brake = phase === 'opening' && !paused && !lead && stroke > .025 && stroke < .98 ? .13 : 0;
    phase = 'gather';
    seated = elapsed = 0;
    paused = false;
    left = timeToSeat(stroke);
    restart = fast || stroke > .98 ? .134 : 0;
    rate = fast ? Math.max(1,left/1.13) : 1;
    notify();
  }
  function finish() {
    if (guided && !fast && !reduced) camera.settle();
    held = manual = false;
    guide = null;
    mark?.place(null);
    anchor = frame.anchor = null;
    rig.restore();
    rig = projection = null;
    stroke = elapsed = beat = 0;
    phase = null;
    paused = false;
    notify();
    return null;
  }
  function update(dt, size, orientation, minimal) {
    const previous = phase, returnTrip = phase === 'gather';
    reduced = minimal;
    const delta = paused || manual ? 0 : dt;
    const prior = stroke;
    const before = elapsed;
    elapsed += delta;
    const run = Math.max(0,elapsed - lead);
    const step = Math.min(run,delta);
    if (manual) {
      // Only seek() advances a hand-driven pose, including reduced motion.
    } else if (minimal && !paused) {
      if (returnTrip) return finish();
      if (guided && phase !== 'open') camera.prepare(lead,false,true);
      stroke = 1;
      paused = false;
      phase = 'open';
    } else if (phase === 'opening') {
      stroke = opening(run);
      if (stroke === 1) phase = 'open';
    } else if (returnTrip) {
      if (brake > 0) {
        // Ease the old velocity to zero before reversing a moving joint.
        const a = Math.min(1,before/brake), b = Math.min(1,elapsed/brake);
        const integral = u => u - u**3 + .5*u**4;
        stroke = opening(openingTime(stroke) + brake*(integral(b)-integral(a)));
        left = timeToSeat(stroke);
        if (elapsed >= brake) brake = 0;
      } else if (left > 0 && step > 0) {
        // Partial returns leave a stop with zero velocity. The complete
        // cycle already begins at the flat end of the final chassis pose.
        const speed = smoothstep(restart + step*.5, 0, .134);
        restart += step;
        left = Math.max(0,left-step*rate*speed);
        stroke = returning(left);
      } else if (left === 0 && elapsed >= lead) {
        seated += delta;
        if (fast || seated >= settleSeconds) return finish();
      }
    }
    if (!manual && !fast && !minimal && !paused && (stroke < prior || !returnTrip)) {
      crossCues(prior,stroke,strike);
    }
    const changed = rig.sample(stroke,clearance(size));
    const t = stroke*seconds;
    // Contact lighting samples the same transformed parts as the lens.
    // All three positions are relative to the oak face at assembly.
    frame.mount[0].set(0,deck,oakFace).applyMatrix4(rig.tracks.get('plate').world);
    screws.forEach(({x,id},i) => frame.mount[i+1].set(x,deck,seatZ).applyMatrix4(rig.tracks.get(id).world));
    for (const point of frame.mount) {
      point.y -= deck;
      point.z -= oakFace;
    }
    if (guide) {
      const id = guide.plane.id;
      const rotation = rig.tracks.get(id).angle ?? 0;
      mark.place(id,guide.angle+rotation-guide.initialTurn);
    }
    frame.anchor = null;
    if (anchor && manual && controls.revision === anchor.revision) {
      // Track the original point of contact in the non-rotating wheel
      // plane. This is only for framing. The dial is fixed in CSS pixels.
      const {dial,point} = anchor;
      readCentre(subject.assembly,dial.plane.id,point);
      point.x += dial.origin.x;
      point.y += dial.origin.y;
      subject.pivot.worldToLocal(subject.assembly.stock.localToWorld(point));
      frame.anchor = anchor;
      if (!held) anchor = null;
    }
    const remaining = left+settleSeconds-seated;
    if (guided && !minimal) {
      if (elapsed < lead) camera.prepare(elapsed,returnTrip,false);
      else if (phase !== 'open' || previous !== 'open') {
        camera.advance(t,run,returnTrip,fast,remaining,size,rig.tracks.get('plate').world);
      }
    }
    orientation.copy(controls.orientation);
    frame.fit = projection(stroke,orientation,rig);
    frame.time = t;
    frame.amount = ease(t,.565,1.215);
    frame.spread = .31*ease(t,.6,2.59) + .146*ease(t,2.52,4.97) + .177*Math.max(0,rig.spacing)*ease(t,.88,3.64);
    frame.dim = .64*ease(t,.34,2.28);
    frame.freeLight = ease(t,.18,.683);
    frame.wood = ease(t,.646,1.017);
    frame.rim = ease(t,.75,2.01);
    if (manual) frame.lift = fadeEnd ? fadeStart*smoothstep(t,0,fadeEnd) : 0;
    else if (minimal) frame.lift = 1;
    else if (returnTrip) frame.lift = fast ? fadeStart : fadeStart*ease(remaining,0,Math.min(.43,remaining+run));
    else frame.lift = guided ? smoothstep(elapsed,0,.38) : fadeStart;
    frame.pin.copy(touch);
    if (Math.abs(touch.z) > .445) {
      frame.pin.z += Math.sign(touch.z)*.007*Math.sin(Math.PI*smoothstep(t,0,.445))**2;
    }
    frame.pulse = guided && !minimal && phase === 'opening'
      ? .77*smoothstep(elapsed,0,.061)*(1-smoothstep(elapsed,.084,.413)) : 0;
    frame.moving = !manual && phase !== 'open' && !paused;
    frame.changed = changed;
    const at = beatAt(stroke);
    if (phase !== previous || at !== beat) {
      beat = at;
      notify();
    }
    return frame;
  }
  return {
    cart:true,
    get active() { return Boolean(phase); },
    get paused() { return paused; },
    get state() { return phase && { phase, paused, beat, held, done:phase === 'open' }; },
    get gap() { return gapAtStroke(stroke); },
    get guide() { return guide; },
    get held() { return held; },
    get canInspect() { return canInspect(); },
    selectWheel(size,number) { return canInspect() && detached.keyboard(size,number); },
    engage, seek, release,
    keyboard(size) {
      if (phase) return;
      const v = new THREE.Vector3();
      for (const { id } of wheels) {
        capPoint(subject.assembly,id,subject.view,v);
        subject.assembly.stock.localToWorld(v).project(subject.view);
        if (Math.abs(v.x)<1 && Math.abs(v.y)<1 && findHub(v,'keyboard',size) === id) return id;
      }
    },
    pick(p,type,size,down=false) {
      if (fast || held) return null;
      if (!down && !phase) return findHub(p,type,size);
      if (!down && !canInspect()) return null;
      const hit = first(p);
      const plane = findRim(p,type,size,hit);
      if (plane && !down) return null;
      if (plane) return rimDial(plane,plane.pixel(p),gapAtStroke(stroke),type==='touch');
      if (phase) return canInspect() ? detached.pick(p,type,size,hit) : null;
      return findHub(p,type,size,hit);
    },
    launch, gather, update,
    pause() {
      if (!phase || fast || held || phase === 'open') return;
      if (phase === 'manual') return resume();
      paused = !paused;
      if (paused) sound.stop();
      notify();
    },
    dispose() { mark?.dispose(); rig = projection = null; },
  };
}

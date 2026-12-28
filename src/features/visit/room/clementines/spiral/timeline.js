import { MathUtils } from 'three';
import { duration, opening } from './rig.js';
import { framing } from './frame.js';

const { clamp, smootherstep: ease, smoothstep: smooth } = MathUtils;
export const stills = [.84, 3.14, 4.91, 6.48, 7.88, 8.82, 10.54, duration];

export function rewind(t) {
  // Integrate a smooth acceleration and deceleration around a longer
  // cruise. Zero velocity both when leaving the paused pose and when
  // pressing the two lips home. Preserve a short beat on the dew.
  // Exact endpoints also switch the original geometry back on.
  if (t<=0) return 0;
  if (t>=1) return 1;
  const a=.084, b=.136, area=1-(a+b)*.5;
  const start=x=>x*x*x*(1-x*.5);
  const clock=t<a ? a*start(t/a) : t>1-b ? area-b*start((1-t)/b) : t-a*.5;
  const x=clock/area;
  return x+.037*smooth(x,.08,.57)-.044*smooth(x,.612,.869)+.007*smooth(x,.88,1);
}

// Clock and camera are clients of setPose. No integrator state lives
// in the material, the attachments or the ten segment transforms.
export function timeline(asset, detail, subject, controls, shot, notify, track) {
  const compose = framing(detail);
  const lead = .482+.289*Math.min(1,shot.start.angleTo(subject.hero))+.193*Math.abs(Math.log(shot.zoom));
  let seconds = 0, previous = -1, align = 0, paused = false, reduced = false, still = -1;
  let reverse, phase = 'approach', finished = false, first = true;
  function goTo(index) {
    align = 1;
    seconds = stills[index];
    still = index;
    track?.stop();
    notify();
  }
  function update(dt,size,small) {
    if (small && !asset && !reverse) return null;
    if (first) { dt=0; first=false; }
    if (small!==reduced) {
      reduced = small;
      if (small && !reverse) goTo(Math.max(0,stills.findIndex(s => s>=seconds)));
      else if (!small) { still=-1; notify(); }
    }
    if (reverse && (reduced || !paused)) {
      reverse.elapsed += dt;
      const t = reduced ? 1 : clamp(reverse.elapsed/reverse.span,0,1);
      seconds = reverse.start*(1-rewind(t));
      if (reverse.start===0) align = reverse.align*(1-ease(t,0,1));
      finished = t===1;
    } else if (!reduced && !paused) {
      if (align<1) align = Math.min(1,align+dt/lead);
      else if (asset) seconds = Math.min(duration,seconds+dt);
    }
    const changed = previous!==seconds;
    if (changed && asset) asset.setPose(seconds/duration);
    const stage = reverse ? 'gather' : align<1 ? 'approach' : seconds<7.1 ? 'peel'
      : seconds<opening ? 'whole' : seconds<duration ? 'open' : 'portrait';
    if (stage!==phase) { phase=stage; notify(); }
    const fade = reverse && reverse.start>0 ? ease(seconds,0,Math.min(reverse.start,1.46)) : 1;
    const amount = ease(align,0,1);
    const fit = compose(size,subject,controls,shot,seconds,amount,fade,asset);
    if (asset && !reverse && !paused && !reduced && align===1) track?.play(seconds);
    previous = seconds;
    if (finished) controls.setHome(subject.angle);
    const moving = !paused && !reduced && (reverse ? !finished : align<1 || (asset && seconds<duration));
    return {
      lens:fit.aperture>.00003 ? asset.lens : null,
      fruit:true, moving, changed, fit, amount:amount*fade, finished,
      spread:.153*smooth(seconds,.61,2.61)+.399*smooth(seconds,5.57,8.52),
      lift:amount*fade, dim:.094*amount*fade, paused, seconds, directed:controls.revision===shot.revision,
    };
  }
  function gather(fast) {
    if (reverse && !fast) return;
    track?.stop();
    paused = false;
    phase = 'gather';
    still = -1;
    reverse = {
      start:seconds, elapsed:0, align,
      span:fast ? .16+.664*(seconds/duration)**.78 : .52+6.64*(seconds/duration)**.88,
    };
    notify();
  }
  function pause() {
    if (reduced || (!reverse && seconds===duration)) return;
    paused = !paused;
    if (paused) { controls.halt(); track?.stop(); }
    notify();
  }
  return {
    update,gather,pause,
    attach(ready) { asset=ready; first=true; },
    nextView() { if (reduced && !reverse) goTo((still+1)%stills.length); },
    get paused() { return paused; },
    get state() { return { phase,paused,done:phase==='portrait',still:still<0?null:still,count:stills.length }; },
  };
}

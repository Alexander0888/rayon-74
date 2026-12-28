import { Vector3, Matrix4, Quaternion, MathUtils } from 'three';
import { opening } from './rig.js';

const { smoothstep: smooth, smootherstep: ease } = MathUtils;
const { sin, cos, exp, max } = Math;
const vertical = new Vector3(0,1,0);

// Two fronts leave the same septum. At first the opposite side of
// each of the two leading wedges slides along its still-closed neighbour.
const delays = [0,.39,.52,.74,.835,.91,.789,.625,.47,.102];
const wedgesCount = delays.length;
const tilt = [.967,.671,.802,1.043,.716,.852,.643,.971,.77,.883];
const extra = [2.3,1.84,3.62,1.63,2.3,2.82,3.61,2.37,1.56,3.4];
// When the two membranes cease to press against each other, each
// flank can recover its own shallow convexity. Both sides of a contact
// use the same timing, even on the advancing pair of leading wedges.
export function relax(index, side, time) {
  const neighbour = (index+(side===0 ? 9 : 1))%wedgesCount;
  const first = Math.min(delays[index],delays[neighbour]);
  const last = Math.max(delays[index],delays[neighbour]);
  return ease(time-opening,.56+first,1.48+last);
}

const pivot = new Vector3(), axis = new Vector3(), destination = new Vector3();
const q = new Quaternion(), twist = new Quaternion();

export function coreRelease(side,time) {
  return side===0 ? ease(time,8.67,10.12) : ease(time,9.57,11.24);
}

export function openWedge({ index: i, angle, span, seed }, time, out = new Matrix4()) {
  const t = time - opening - delays[i];
  if (t<=0) return out.identity();
  const split = smooth(t,0,.63);
  const spread = ease(t,.26,1.775+seed*.193);
  const detach = ease(t,.89,2.023+seed*.237);
  const elapsed = max(0,t-1.49-seed*.187);
  const kick = sin(elapsed*(7.8+seed*1.84))*exp(-3.22*elapsed)
    * smooth(elapsed,0,.24)*(1-smooth(time,11.54,12.26));
  const lift = .071*split + spread*(tilt[i]-.071) + kick*.058;
  const skew = (i===0 ? .411 : i===9 ? -.354 : .097*sin(i*4.8))*span*(1-smooth(t,.32,1.41));
  const a = angle+skew;
  axis.set(cos(a),0,-sin(a));
  const curl = (.069*sin(13*seed)+.021*cos(i))*detach;
  q.setFromAxisAngle(axis,lift).premultiply(twist.setFromAxisAngle(vertical,curl));
  axis.set(sin(angle),0,cos(angle));
  q.premultiply(twist.setFromAxisAngle(axis,.141*cos(i*4.33)*detach+.015*kick));
  pivot.set(.0018*sin(angle),-.02663,.0018*cos(angle));
  const radial = .00094*split + .00316*spread + (.0046+extra[i]*.0011)*detach + .0013*kick;
  destination.copy(pivot).applyQuaternion(q).negate().add(pivot)
    .addScaledVector(axis,radial);
  destination.y += (.0034+.0045*sin(i*3.78)+.003*seed)*detach - .00073*kick;
  return out.makeRotationFromQuaternion(q).setPosition(destination);
}

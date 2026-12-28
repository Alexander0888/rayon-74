import { Vector3, Matrix4, Quaternion, MathUtils } from 'three';
import { opening } from './rig.js';

const { smoothstep: smooth, smootherstep: ease } = MathUtils;
const { sin, cos, exp, max } = Math;
const vertical = new Vector3(0,1,0);

// Two fronts leave the same septum. At first the opposite side of
// each of the two leading wedges slides along its still-closed neighbour.
const delays = [0,.39,.52,.74,.835,.91,.789,.625,.47,.102];
const tilt = [.912,.749,.85,.945,.761,.827,.773,.915,.796,.884];
const extra = [2.3,1.84,3.62,1.63,2.3,2.82,3.61,2.37,1.56,3.4];
const pivot = new Vector3(), axis = new Vector3(), destination = new Vector3();
const q = new Quaternion(), twist = new Quaternion();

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
  const curl = (.045*sin(13*seed)+.011*cos(i))*detach;
  q.setFromAxisAngle(axis,lift).premultiply(twist.setFromAxisAngle(vertical,curl));
  axis.set(sin(angle),0,cos(angle));
  q.premultiply(twist.setFromAxisAngle(axis,.091*cos(i*4.33)*detach+.015*kick));
  pivot.set(.0018*sin(angle),-.02663,.0018*cos(angle));
  const radial = .00094*split + .00316*spread + (.0062+extra[i]*.001)*detach + .0013*kick;
  destination.copy(pivot).applyQuaternion(q).negate().add(pivot)
    .addScaledVector(axis,radial);
  destination.y += (.0027+.0034*sin(i*3.78)+.002*seed)*detach - .00073*kick;
  return out.makeRotationFromQuaternion(q).setPosition(destination);
}

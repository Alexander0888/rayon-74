import { Vector2, Vector3, Quaternion, Euler, MathUtils } from 'three';
import { skinPoint, drops } from '../macro/dew.js';
import { freeEdge } from './rig.js';
import { turnAt } from './chart.js';
import { ring, bands } from './wedges.js';

const { smoothstep: smooth, smootherstep: ease, lerp } = MathUtils;
const z = new Vector3(0,0,1);
const point = new Vector3(), look = new Vector3(), pan = new Vector2();
const pose = new Quaternion(), screen = new Quaternion(), angles = new Euler(0,0,0,'ZXY');

function viewAt(t,portrait) {
  const up = .252-.103*ease(t,.55,1.93)-.466*ease(t,1.96,3.64)+.436*ease(t,3.82,5.79)
    -.083*ease(t,5.64,6.95)+.322*ease(t,6.99,8.04)+1.058*ease(t,8.23,10.49)-.681*ease(t,10.79,12.47);
  const yaw = 1.247+.131*ease(t,.43,1.69)-.223*ease(t,1.69,3.69)-.553*ease(t,3.77,5.99)
    +.486*ease(t,5.91,8.57)-.201*ease(t,8.66,11.94);
  const roll = -.068-.067*ease(t,1.26,3.64)+.217*ease(t,3.64,5.84)-.157*ease(t,5.85,7.97)+.031*ease(t,9.75,12.34)
    +portrait*(.314*ease(t,3.4,5.31)-1.127*ease(t,6.395,8.632)-.206*ease(t,10.69,12.43));
  const arc = portrait*.463*ease(t,3.94,5.69)*(1-ease(t,6.29,8.56));
  return pose.setFromEuler(angles.set(up,yaw-arc,roll));
}

// An envelope in physical space shared by the directed shot and by
// manual orbit. Only optical magnification changes. No scaled pieces.
export function framing(detail) {
  const { skin, lenses, foliage, crown, sprig } = detail.parts;
  const outline = [], hull = [];
  const drop = turnAt(drops[0].u,drops[0].v);
  for (let i=0;i<36;i++) for (let j=0;j<=20;j++) {
    const u = i/36, v = j/20;
    outline.push({ p:skinPoint(skin,u,v), s:turnAt(u,v) });
  }
  for (let row=1;row<bands;row+=9) {
    for (const k of [0,26,40,58,76,90]) hull.push(1+(row-1)*ring+k);
  }
  let last, lens, manualDistance;
  return function frame({ width, height, inset, top, bottom, settings }, subject, control, shot, t, align, fade, asset) {
    const moving = t>0 && asset;
    const rig = moving ? asset.rig : null;
    const aspect = width/height, portrait = 1-smooth(aspect,.54,1.1);
    const directed = control.revision === shot.revision;
    viewAt(t,portrait);
    control.setHome(angles.toArray());
    if (fade<1) pose.slerp(subject.hero,1-fade);
    if (align<1) pose.slerp(shot.start,1-align);
    screen.setFromAxisAngle(z,subject.roll).multiply(directed ? pose : control.orientation);
    const w = Math.max(1,width-inset.left), h = Math.max(1,height-top-bottom);
    const blend = align*fade;
    // A manual turn revokes the dolly as well as the scripted angles.
    // At high magnification keep the exact optical centre and lens as
    // the action progresses. Zooming back out restores whole-object fit.
    if (!directed) manualDistance ??= last?.distance ?? subject.distance;
    const distance = directed ? lerp(subject.distance,.54,blend*ease(t,2.32,6.57))
      : lerp(subject.distance,manualDistance,fade);
    if (directed || control.zoom<=1.001) lens=null;
    else lens ??= last;
    let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity;
    function project(p) {
      p.applyQuaternion(screen);
      p.multiplyScalar(distance/(distance-p.z));
      left = Math.min(left,p.x); right = Math.max(right,p.x);
      low = Math.min(low,p.y); high = Math.max(high,p.y);
    }
    for (const { p,s } of outline) {
      point.copy(p);
      if (rig) rig.deform(point,s).applyMatrix4(rig.carrier);
      project(point);
    }
    if (moving) for (const mesh of asset.fruit) {
      for (const k of hull) project(point.fromBufferAttribute(mesh.geometry.attributes.position,k).applyMatrix4(mesh.matrix));
    }
    for (const { vertices, mesh } of foliage) {
      const step = Math.max(1,Math.floor(vertices.count/104));
      for (let i=0;i<vertices.count;i+=step) {
        project(point.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrix).applyMatrix4(sprig.matrix).applyMatrix4(crown.matrix));
      }
    }
    const fit = { w:right-left+.004, h:high-low+.004, x:(right+left)*.5, y:(high+low)*.5, distance };
    if (lens) {
      const lock=smooth(control.zoom,1.,1.21);
      for (const k of ['x','y','w','h']) fit[k]=lerp(fit[k],lens[k],lock);
    }
    last = fit;
    const unit = Math.min(w/fit.w,h/fit.h)*Math.min(.93,settings.size*1.073);
    if (directed) {
      const follow = ease(t,1.09,2.79);
      const back = ease(t,3.28,5.41);
      const hold = ease(t,6.96,7.863)*(1-ease(t,8.83,10.236));
      const whole = hold*(1-.97*portrait);
      const lens = look.copy(lenses[0].center);
      if (rig) rig.deform(lens,drop).applyMatrix4(rig.carrier);
      point.set(-.006,.023,.003).lerp(lens,follow);
      point.y -= .003*follow;
      project(point);
      const shoulder = rig ? freeEdge(skin,rig).position.applyQuaternion(screen).z : .015;
      const dropZ = lens.applyQuaternion(screen).z+.00052;
      fit.focal = lerp(lerp(shoulder,dropZ,ease(t,.99,2.24)),.014,ease(t,3.74,5.21));
      fit.focal = lerp(fit.focal,.023,hold);
      fit.aperture = blend*.00356*(1-.43*back+.18*hold)*smooth(t,0,.27)*(1-smooth(t,9.24,11.65));
      const reveal = .31*ease(t,.72,1.72)*(1-ease(t,1.86,2.62));
      const approach = Math.max(unit,(1-reveal)*Math.min(w/lerp(.055,.069,follow),h/lerp(.043,.054,follow))*settings.size/.85);
      const full = Math.max(unit,Math.min(w/lerp(.146,.112,portrait),h/.099));
      const ratio = unit * (approach/unit)**(1-back) * (full/unit)**whole;
      const x = lerp(lerp(point.x,fit.x,back),lerp(-.0225,-.0125,portrait),whole);
      const y = lerp(lerp(point.y,fit.y,back),.001+.035*portrait,whole);
      const zoom = (ratio/unit)**blend * shot.zoom**(1-align);
      pan.set((fit.x-x)*unit*zoom*2/width,(fit.y-y)*unit*zoom*2/height)
        .multiplyScalar(blend).addScaledVector(shot.pan,(1-align)*(zoom-1)/(shot.zoom-1||1));
      control.compose(shot,pose,zoom,pan);
    }
    return { ...fit, unit };
  };
}

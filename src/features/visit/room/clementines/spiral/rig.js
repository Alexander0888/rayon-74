import { Matrix4, Quaternion, Vector3, MathUtils } from 'three';
import { turns, pitch, crease, seam, thickness } from './chart.js';
import { peelStart } from '../macro/surface.js';
import { skinPoint } from '../macro/dew.js';

const { PI, sin, cos, exp, max, min, floor } = Math;
const { smoothstep: smooth, smootherstep: ease } = MathUtils;
export const duration = 12.48, opening = 8.14;
export const density = 60, stations = 205, divisions = 4;
export const columns = (stations - 1) * divisions + 1;
const rows = 3, fps = 30, stride = stations * 6;
const yaw = .899, stage = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw);
const body = stage.clone().invert();

function centres() {
  return Array.from({ length: stations }, (_, i) => {
    const s = 1 + i / density;
    const lat = PI * (peelStart.v - .5 - pitch * (s - .5));
    const a = 2 * PI * (peelStart.u - s) + yaw;
    return new Vector3(31.5*cos(lat)*sin(a), 29.3*sin(lat), 31.5*cos(lat)*cos(a));
  });
}

function cubic(a, b, c, d, x) {
  return b + .5*x*(c-a + x*(2*a-5*b+4*c-d + x*(3*(b-c)+d-a)));
}

export function fold(time, result) {
  const press = smooth(time, .04, .285) * (1 - smooth(time, .28, .62));
  const lift = smooth(time, .217, .514) - .159*smooth(time, .514, .662);
  result.x = .00187 * lift * (1 - ease(time, .78, 1.86));
  result.y = -.000395 * press;
  return result;
}

// Transport each original cross-section, including the two intact polar
// patches. The softening and travel after the release are a single rigid
// movement on top of the rod solution, in the first portrait's frame.
export function carry(time, out) {
  const leave = ease(time,6.502,7.407), settle = ease(time,7.158,9.521);
  const side = .078*ease(time,7.063,8.202)+.044*ease(time,7.78,9.463);
  const fall = .046*ease(time,7.226,8.36)+.057*ease(time,8.08,9.69);
  const lag = max(0, time - 8.04);
  const recoil = sin(5.2*lag) * exp(-2.38*lag) * ease(lag, 0, .19) * (1 - smooth(lag, 2.7, 3.62));
  const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), .331*settle + .111*recoil)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -.612*settle))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -.454*settle + .17*recoil));
  const offset = new Vector3(-side, -fall, -.085*leave+.017*settle - .009*recoil);
  return out.makeRotationFromQuaternion(rotation.premultiply(body).multiply(stage))
    .setPosition(offset.applyQuaternion(body));
}

// One sample table shared between the GPU, the calyx, the lower scar,
// attachments and the future grip. The table has a three-texel column
// for each material coordinate, containing the three affine rows in m.
export function stripRig(samples) {
  if (samples.length !== 241*stride) throw new Error('Calabre strip data');
  const centre = centres();
  const coarse = new Float64Array(stations*12), table = new Float32Array(columns*rows*4);
  const axis = new Vector3(), translation = new Vector3(), q = new Quaternion();
  const rotation = new Matrix4(), carrier = new Matrix4(), buckle = { x: 0, y: 0 };
  const M = new Matrix4();
  let frame = -1;
  function sampleFrame(time) {
    // Lengthen the last yielding fibres and let the travelling bend
    // catch up only after the fruit has cleared the two middle turns.
    const release = time - .203*smooth(time,.19,.69)*(1-smooth(time,.93,1.98))
      - .249*smooth(time,5.74,6.55)*(1-smooth(time,6.66,7.65));
    // The relaxed coil still has velocity in the last solved sample.
    // Bring it to rest with a continuous derivative at both ends.
    const tail = max(0,8.36-release);
    return fps*(release>7.64 ? 8-tail*tail/1.44 : max(0,release));
  }
  function section(i,f) {
    const j = floor(f), x = f - j;
    const A = max(j-1,0)*stride, B = j*stride, C = min(240,j+1)*stride, D = min(240,j+2)*stride;
    const at = k => cubic(samples[A+k],samples[B+k],samples[C+k],samples[D+k],x);
    const k = i*6;
    axis.set(at(k+3),at(k+4),at(k+5));
    const angle = axis.length()*.00005;
    q.setFromAxisAngle(axis.normalize(),angle);
    translation.copy(centre[i]).applyQuaternion(q).negate().add(centre[i]);
    translation.x += at(k)*.01;
    translation.y += at(k+1)*.01;
    translation.z += at(k+2)*.01;
    return rotation.makeRotationFromQuaternion(q.premultiply(body).multiply(stage))
      .setPosition(translation.applyQuaternion(body).multiplyScalar(.001));
  }
  function crownAt(time,out) {
    return carry(time,out).multiply(section(0,sampleFrame(time)));
  }
  function setTime(time) {
    carry(time,carrier);
    fold(time,buckle);
    const f=sampleFrame(time);
    if (frame===f) return;
    frame=f;
    for(let i=0;i<stations;i++) {
      const r=section(i,f).elements;
      for (let a=0; a<3; a++) for (let b=0; b<4; b++) coarse[12*i+4*a+b] = r[4*b+a];
    }
    for (let i=0; i<columns; i++) {
      const j = floor(i / divisions), x = i/divisions - j;
      const a = max(j-1,0)*12, b = j*12, c = min(stations-1,j+1)*12, d = min(stations-1,j+2)*12;
      for (let row=0; row<3; row++) {
        for (let col=0; col<4; col++) {
          const k = row*4+col;
          table[(row*columns+i)*4+col] = cubic(coarse[a+k],coarse[b+k],coarse[c+k],coarse[d+k],x);
        }
      }
    }
  }
  function matrixAt(s, out) {
    const x = (min(turns,max(1,s))-1)*density*divisions, i = min(columns-2,floor(x));
    const r = out.elements;
    for (let a=0; a<3; a++) for (let b=0; b<4; b++) {
      const n = (a*columns+i)*4+b;
      r[b*4+a] = table[n] + (x-i)*(table[n+4]-table[n]);
    }
    r[3] = r[7] = r[11] = 0;
    r[15] = 1;
    return out;
  }
  const other = new Matrix4(), delta = new Vector3(), perpendicular = new Vector3();
  const north = new Vector3(), reference = new Vector3(), direction = new Vector3(), pole = new Vector3(0,1,0);
  // Compression acts across the helical cut, never along its tangent.
  // Match compression() in deform.js. The still attached bank stays put.
  function deform(point, s, lift = 0, press = 0, rim = 0) {
    matrixAt(s,M);
    const dy = buckle.x*lift + buckle.y*press;
    if (rim>0) {
      perpendicular.copy(point).normalize();
      direction.crossVectors(pole,perpendicular).normalize();
      const skew = min(.66,.00313/Math.hypot(point.x,point.z));
      north.crossVectors(perpendicular,direction).addScaledVector(direction,-skew).normalize();
      direction.crossVectors(north,perpendicular);
      delta.copy(point);
      delta.y += buckle.x*lift;
      delta.applyMatrix4(M).sub(reference.copy(point).applyMatrix4(matrixAt(s+1,other)));
      const length = delta.length();
      if (length>0 && length<.007) {
        delta.transformDirection(other.transpose()).multiplyScalar(length);
        const d = Math.abs(delta.dot(perpendicular));
        const gap = Math.abs(delta.dot(direction))*.592 + d*.266 - delta.dot(north);
        // A short crush zone at the tight hook above the blossom.
        // It vanishes once the banks are a quarter millimetre apart.
        const hook = smooth(s,4.01,4.13)*(1-smooth(s,4.243,4.334));
        const pad = min(.000063,length*1.82)*hook*(1-smooth(length,.000075,.000226));
        const shift = min(.00113,max(0,gap)+min(.000216,length*.56)+pad)
          *(1-smooth(length,.004,.007))*(1-smooth(d,.0024,.0041));
        point.addScaledVector(north,shift*rim);
      }
    }
    point.y += dy;
    return point.applyMatrix4(M);
  }
  setTime(0);
  return { table, carrier, buckle, matrixAt, setTime, deform, crownAt };
}

// A material point on the actual lip, not a proxy at the centre of
// the fruit. The tangent is oriented in the direction of increasing s.
export function freeEdge(skin, rig, s = .104) {
  function at(k) {
    const u = peelStart.u-k, v = seam(k);
    return rig.deform(skinPoint(skin,u,v),k,...crease(u,v,k),1).applyMatrix4(rig.carrier);
  }
  const position = at(s);
  const tangent = at(s+.003).sub(at(s-.003)).normalize();
  const u = peelStart.u-s, v = seam(s);
  const p = skinPoint(skin,u,v);
  const h = thickness(p.x*1000,p.y*1000,p.z*1000)*.001;
  const inner = rig.deform(p.setLength(p.length()-h),s,...crease(u,v,s),1).applyMatrix4(rig.carrier);
  const normal = position.clone().sub(inner).normalize();
  return { u, v, s, position, tangent, normal };
}

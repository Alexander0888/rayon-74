import { Vector3, MathUtils } from 'three';
import { randomSource } from '../../../model.js';
import { peelStart } from '../macro/surface.js';
import { skinPoint } from '../macro/dew.js';
import { crease, seam, thickness, turns, lipWidth } from './chart.js';
import { cord, ring, bands } from './wedges.js';
import { strands } from './strands.js';

const { PI, sin, cos, min, max, floor } = Math;
const tau = PI*2;
const smooth = x => MathUtils.smoothstep(x,0,1);
const arc = (steps,sample) => Array.from({ length:steps+1 },(_,i)=>sample(i/steps));

// Barycentric addresses on an indexed membrane, including its two
// relaxation fields. A stalk adhering to it has no independent drift.
export function onSegment(data, k, v) {
  const row = min(bands-1,max(1,v*bands));
  const column = ((k%ring)+ring)%ring;
  const a = min(bands-2,floor(row)), b = floor(column), r = row-a, s = column-b;
  const low = 1+(a-1)*ring, i = low+b, j = low+(b+1)%ring;
  function sample(field,target) {
    for(let n=0;n<3;n++) target[n] = r+s<=1
      ? field[3*i+n]*(1-r-s)+field[3*j+n]*s+field[3*(i+ring)+n]*r
      : field[3*(j+ring)+n]*(r+s-1)+field[3*j+n]*(1-r)+field[3*(i+ring)+n]*(1-s);
    return target;
  }
  return {
    point:new Vector3().fromArray(sample(data.position,[])),
    left:sample(data.left,[]), rightSide:sample(data.rightSide,[]),
  };
}

export function onRind(skin, s, q, recess=0) {
  const u=peelStart.u-s, a=seam(s-1), b=seam(s), v=a*(1-q)+q*b;
  const point=skinPoint(skin,u,v);
  const depth=thickness(point.x*1000,point.y*1000,point.z*1000);
  point.setLength(point.length()-(depth+recess)*.001);
  const t=min(1,max(0,(v-b)/lipWidth(s)));
  return { point,band:[s,...crease(u,v,s),1-t*t*(3-2*t)] };
}

export function bundle() {
  const rng=randomSource(6824), paths=[];
  for (let j=0;j<20;j++) {
    const a=j*2.4, bend=.46+rng(), main=j===0;
    const size=main?1:.075+.235*rng();
    const path=arc(96,t=>{
      const v=.002+.996*t, c=cord(v);
      const angle=a+.62*sin(a+t*6.3)+.54*t+.075*cos(27*t+2.3*j);
      const r=main?0:c.radius*(.56+.116*sin(17*t+1.3*j)+.074*sin(38*t+a));
      const swell=.98-.41*sin(PI*t)**.56+.11*sin(22*t)+.082*cos(37*t+.1);
      const w=main?swell*c.radius:size*(.83+.23*sin(t*21+a)+.17*cos(t*106+j));
      const offset=(t-.5)*2*bend;
      return {point:new Vector3(.001*(c.x+r*sin(angle)),.001*(c.y+offset*(main?.24:.69)),
        .001*(c.z+r*cos(angle))),width:w*(.035+.965*sin(PI*t)**.17),
        rough:main?.173:.21,flat:main?.91:.76 };
    });
    paths.push(path);
  }
  for(let j=0;j<47;j++){
    const a=2.4*j, v0=.006+.804*rng(), length=.041+.146*rng(), r=.063+.12*rng();
    const loose=.35+.58*rng();
    paths.push(arc(17,t=>{
      const c=cord(v0+t*length), d=sin(t*PI);
      const phi=a+.33*sin(4.87*t+j);
      const b=c.radius*(.51+.35*t+.24*d)+.073*sin(11*t+a);
      return { point:new Vector3(.001*(c.x+b*sin(phi)),.001*(c.y+loose*d),.001*(c.z+b*cos(phi))),
        width:r*(.024+d**.27),rough:.233,flat:.63 };
    }));
  }
  for (let i=0;i<54;i++) {
    const a=tau*rng(), stem=rng(), root=i<27 ? 0 : 1;
    const sign=root?-1:1, s=stem*.062, length=.14+.64*rng();
    const spread=rng()*1.65,size=.039+.131*rng();
    paths.push(arc(12,t=>{
      const v=root+sign*s*(1-t), c=cord(v);
      const r=.49+spread*t+.106*sin(17*t+a);
      return { point:new Vector3(.001*(c.x+r*sin(a+.18*t)),.001*(c.y-sign*t*length),
        .001*(c.z+r*cos(a+.18*t))),width:size*(.012+sin(PI*t)**.45),rough:.22 };
    }));
  }
  // The free bundle bows and fans out as the final two adhesions
  // release. Its tip and foot follow separate pressure fields.
  const data=strands(paths,10).geometry;
  data.left=new Float32Array(data.position.length);
  data.rightSide=new Float32Array(data.position.length);
  for(let i=0;i<data.position.length;i+=3){
    const x=data.position[i], y=data.position[i+1], z=data.position[i+2];
    const t=Math.min(1,Math.max(0,.5+y/.051));
    const split=MathUtils.smoothstep(t,.16,.84);
    const radial=.13+.1*cos(t*21.6+.51)+.448*(1-sin(t*PI))+.156*sin(53.*t+1.66);
    const dx=.001*(1.72*sin(5.61*t-.57)+.47*cos(14*t)+.21*sin(21*t))+x*radial;
    const dz=.001*(1.15*cos(5.4*t)+.29*sin(18*t)) + z*radial;
    const dy=-.089*y+.0003*cos(14*t+1.24);
    for (const part of [data.left,data.rightSide]) {
      const k=part===data.left?split:1-split;
      part[i]=k*dx;
      part[i+1]=k*dy;
      part[i+2]=k*dz;
    }
  }
  return data;
}

export function onPeel(skin) {
  const rng=randomSource(690317), paths=[];
  // Small shreds along both edges of the sponge. Vary inclination,
  // fracture size and density. No particle sprites at grazing angles.
  for (let i=0;i<723;i++) {
    const start=i<54?.012+.25*rng():.011+(turns-.023)*rng();
    const lower=i%3===0, d=(rng()-.50)*.026;
    const stalk=.038+.128*rng()**2;
    const reach=(.13+.63*rng()**1.5)*(rng()<.073?2.03:1);
    const seed=rng()*tau;
    paths.push(arc(8,t=>{
      const a=start+d*t+.00039*sin(t*7.43+seed);
      const q=.007+.024*(1-t)**2+.004*sin(t*4.73+seed)+.006*cos(seed)*t;
      const s=a+(lower?1:0);
      const result=onRind(skin,s,lower?q:1-q,
        -.107+reach*(t+.32*sin(t*PI))+.036*sin(9*t+seed));
      return { ...result,width:stalk*(1.4-.64*t)*(.017+sin(PI*t)**.41),flat:.6,rough:.19 };
    }));
  }
  for (let i=0;i<184;i++) {
    const start=.84+3.56*rng(), delta=.014*cos(12*i), y=.53*rng(), size=.068+.146*rng();
    const run=.095+rng()*.34;
    paths.push(arc(17,t=>{
      const s=start+delta*t+.0013*sin(6*t+i+.29*cos(11*t));
      const q=y+t*run;
      const result=onRind(skin,s,q,.02+.076*sin(7*t+3*i)+.037*sin(19*t+i));
      return { ...result,width:size*(.02+sin(PI*t)**.52),flat:.54,rough:.25 };
    }));
  }
  // Clumps of the sponge that split within the albedo. Each root is
  // embedded in the inside face and the free tips turn back into it.
  for (let j=0;j<118;j++) {
    const start=.81+rng()*3.68;
    const q0=.081+.72*rng(), run=.036+rng()*.099, across=(rng()-.5)*.028;
    for(let i=0;i<5;i++){
      const cut=.37+.623*rng(), lean=(rng()-.5)*.0092;
      const high=.087+.23*rng(), w=.068+.181*rng();
      paths.push(arc(8,t=>{
        const u=cut*t;
        const sample=onRind(skin,start+across*u+lean*(u+.32)+.00047*cos(8*u+i),q0+u*run,
          high*sin(PI*t)+.049*cos(11*t+j)-.057);
        return { ...sample,width:w*(.028+sin(PI*t)**.66),rough:.37,flat:.51+.14*cos(i) };
      }));
    }
  }
  return strands(paths).geometry;
}

export function onWedge(wedge, data) {
  const rng=randomSource(2657+281*wedge.index), paths=[];
  const a=wedge.angle;
  // Raised pith where the segment pulled away from the central cord.
  for (let i=0;i<9;i++) {
    const offset=(rng()-.5)*9.3, phase=rng()*tau;
    const radius=.079+rng()*.121;
    const start=i<2?.022:.017+.753*rng();
    const run=i<2?.137+.221*rng():.038+(.932-start)*rng()**2.2;
    paths.push(arc(Math.ceil(run*158),t=>{
      const v=start+t*run;
      const sample=onSegment(data,offset+1.61*sin(v*34+phase)+.82*sin(v*63+i)+.41*cos(49*t)+.29*sin(106*t+i),v);
      const r=-.076+.085*sin(t*21+phase)+.047*sin(57*t+i)+.062*sin(v*226+phase);
      sample.point.x-=.001*r*sin(a);
      sample.point.z-=.001*r*cos(a);
      return { ...sample,width:radius*(.021+sin(PI*t)**.57)*(.90+.24*sin(t*44+phase)),flat:.67,rough:.43,tone:.93 };
    }));
  }
  // At a few torn ends, two thinner strands part from the same thread.
  for (let j=0;j<29;j++) {
    const start=.017+.948*rng(), sign=rng()<.5?-1:1, reach=.025*rng();
    const tall=.05+.36*rng()**1.56, w=.04+.080*rng();
    const side=sign*(.6+2.7*rng());
    paths.push(arc(8,t=>{
      const k=side+t*sign*(1.1+sin(t*5+j));
      const sample=onSegment(data,k,start+reach*t);
      const length=.001*(t*tall-.071+.087*sin(8*t+j));
      sample.point.x-=length*sin(a);
      sample.point.z-=length*cos(a);
      sample.point.y+=.000061*cos(9*t+j);
      return { ...sample,width:w*(1-.76*t)*(.03+sin(PI*t)**.4),rough:.29,tone:.74 };
    }));
  }
  // Irregular longitudinal bundles on the back. Some bifurcate, some
  // end abruptly, with a short curled filament stranded on one face.
  for (let i=0;i<7;i++) {
    const h=i<2 ? (i?76:40) : 42+rng()*32;
    const ph=rng()*tau, w=.061+.137*rng()**1.46;
    const low=i<2?.021:.015+rng()*.789;
    const length=i<2?.231+.23*rng():.035+min(.34,.933-low)*rng();
    const bias=rng()*11-5.5;
    function piece(t,fork=0) {
      const v=low+t*length;
      const k=h+1.54*sin(26*v+ph)+.91*sin(43*v+2*ph)+.504*cos(103*v+i)+bias*t
        +.281*sin(172*v+i)+.136*sin(327*v+ph)+fork;
      const result=onSegment(data,k,v);
      const rise=-.098+.082*cos(57*v+ph)+.054*cos(197*v+3*ph);
      result.point.setLength(result.point.length()+.001*rise);
      return { ...result,width:w*(.044+sin(PI*t)**.41)*(.84+.32*sin(109*v+ph)+.24*cos(174*v+i)),flat:.62,rough:.39 };
    }
    paths.push(arc(Math.ceil(length*257),piece));
    const div=.17+.24*rng(), side=(rng()-.5)*12;
    paths.push(arc(22,t=>{
      const pieceOf=piece(div+t*.45,t*t*side);
      pieceOf.width*=.67*(.015+sin(PI*t)**.44);
      return pieceOf;
    }));
  }
  for (let i=0;i<29;i++) {
    const high=i%3===0;
    const start=i<24?(high?.83:.013)+rng()*.16:.035+rng()*.88;
    const k=38+40*rng(), sign=rng()<.5?-1:1, h=rng()**3*.612+.17;
    const w=.029+.047*rng(), length=.007+.014*rng();
    paths.push(arc(7,t=>{
      const result=onSegment(data,k+sign*t*(1.16+.184*sin(t*14+i)),start+length*t);
      result.point.setLength(result.point.length()+.001*(h*t+.061*sin(9*t+i)-.056));
      return { ...result,width:w*(.019+sin(PI*t)**.59)*(1.21-.68*t),flat:.63,rough:.25 };
    }));
  }
  // A soft bridge of torn pith over the axial sutures. Each half
  // stays with its own segment as the two membranes slide apart.
  for (const end of [0,1]) for (const side of [-1,1]) {
    for (let i=0;i<6;i++) {
      const depth=.027+rng()*.116, width=.072+rng()*.154;
      const k=37.2+6.2*rng(), phase=rng()*tau;
      paths.push(arc(23,t=>{
        const v=.007+t*depth;
        const l=k+1.14*sin(11*t+phase)+(.98+2.4*cos(2*phase))*t;
        const sample=onSegment(data,l*side,end?1-v:v);
        const spread=side*(.314+.137*sin(9*t+phase))*(1-smooth(16*v));
        const height=(end?1:-1)*(.021+.236*(1-smooth(18*v))+.117*sin(17*t+phase));
        sample.point.x+=.001*spread*cos(a);
        sample.point.y+=.001*height;
        sample.point.z-=.001*spread*sin(a);
        const w=width*(.026+sin(PI*t)**.47)*(1.27-.84*t);
        return { ...sample,width:w,flat:.89,rough:.38,tone:.76 };
      }));
    }
  }
  return strands(paths).geometry;
}

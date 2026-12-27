import * as THREE from 'three';
import { axial } from './motion.js';
import { circle, mm, tau } from './tooling.js';

export const bearing = { count:12, radius:26.35, ball:5.12, window:5.62, centre:22.27 };
const zAxis = [0,0,1];

function ticks(shop,node,metal,count,r,z,length,width,high=.25) {
  for (let i=0;i<count;i++) {
    const major = i%5===0;
    const mark = node.child([0,0,0],[0,0,i*tau/count]);
    shop.block(mark,metal,[0,r,z],[width*(major?1.5:1),length*(major?1.54:1),high],high*.31);
  }
}

// The concave contact follows the ball, with relief on both sides.
// The shoulders are shallow enough for an axial separation.
function raceLip() {
  return Array.from({length:25},(_,i)=>{
    const d = (i-12)*.275;
    return [bearing.radius+d, bearing.centre-Math.sqrt(5.21**2-d*d)];
  });
}

function piercedCage() {
  const {count,radius,window} = bearing;
  const s = new THREE.Shape();
  const loop = (path,r,sign)=>{
    for (let i=0;i<=144;i++) {
      const a=i*sign*tau/144;
      if (i) path.lineTo(r*Math.cos(a),r*Math.sin(a));
      else path.moveTo(r,0);
    }
    path.closePath();
  };
  loop(s,33.28,1);
  function opening(x,y,r) {
    const hole = new THREE.Path();
    hole.absarc(x,y,r,0,tau,true);
    s.holes.push(hole);
  }
  const throat = new THREE.Path();
  loop(throat,19.46,-1);
  s.holes.push(throat);
  for (let i=0;i<count;i++) {
    const centre = circle(radius,tau*i/count);
    opening(centre.x,centre.y,window);
    const pin = circle(radius,tau*(i+.5)/count);
    opening(pin.x,pin.y,.87);
  }
  return s;
}

// Captive steel locating pins on the outer plate. The 1.16 mm stem
// fits the 1.35 mm clear diameter left by the window's rolled lip.
function cagePins(shop,half,m) {
  const {count,radius}=bearing;
  for (let i=0;i<count;i++) {
    const p=circle(radius,tau*(i+.5)/count);
    const at=half.child(mm([p.x,p.y,0]));
    shop.turn(at,m.steel,[
      [0,-1.87],[.39,-1.87],[.58,-1.68],[.58,1.88],[.69,2],
      [.884,2.13],[.884,2.28],[.72,2.42],[.37,2.45],[.26,2.36],[0,2.36],
    ],20);
  }
}

function bearingSet(shop,m,s,spread) {
  const {turn,part,bead,cut,shape} = shop;
  const side = s>0 ? 'outer' : 'inner', ref = 'hub/'+side+'/';
  const tag = s>0 ? ' · extérieur' : ' · intérieur';
  const {count,radius,centre,ball} = bearing;
  // Opposite ends share a thrust architecture. One stack is held
  // together for comparison, one opens on the side first inspected.
  const shift = spread ? 258 : 235;
  const spin = spread ? .285 : -.185;
  const travel = (destination,rotation) => axial(0,s*shift,3.73,4.97,rotation*s,
    spread ? [s*destination,4.44,5.67] : undefined);
  function node(key,label,z,motion) {
    return part(ref+key,label+tag,0,motion,zAxis,[0,0,z*s])
      .child([0,0,0],[s<0?Math.PI:0,0,0]);
  }

  const inner = node('race-in','Rondelle de butée intérieure',15,travel(143,.168));
  const lip = raceLip();
  turn(inner,m.silver,[
    [18.65,12.65],[19.16,12.14],[32.76,12.14],[33.47,12.85],[33.47,17.51],
    [32.8,18.28],[30.24,18.28], ...lip.slice().reverse(),
    [22.52,18.28],[19.31,18.28],[18.65,17.58],[18.65,12.65],
  ]);
  bead(inner,m.bronze,30.6,12.18,.18);
  bead(inner,m.black,29.98,12.18,.18);
  bead(inner,m.bronze,21.63,12.18,.184);
  ticks(shop,inner,m.steel,60,26.4,12.143,2.54,.49,.16);
  bead(inner,m.black,32.25,18.25,.175);
  bead(inner,m.brass,20.86,18.254,.185);
  bead(inner,m.bronze,33.41,14.49,.226);
  const outer = node('race-out','Rondelle de butée extérieure',29.5,travel(395,-.245));
  turn(outer,m.silver,[
    [18.65,26.95],[19.36,26.26],[22.52,26.26],...lip.map(([r,z])=>[r,2*centre-z]),
    [30.24,26.26],[32.8,26.26],[33.5,26.94],[33.5,31.34],
    [32.86,32.03],[19.3,32.03],[18.65,31.35],[18.65,26.95],
  ]);
  bead(outer,m.bronze,30.6,32.013,.21);
  bead(outer,m.steel,27.94,32.01,.18);
  bead(outer,m.black,21.7,32.003,.18);
  ticks(shop,outer,m.bronze,48,24.97,32.06,2.5,.61,.15);
  bead(outer,m.black,31.58,26.275,.181);
  bead(outer,m.brass,20.2,26.28,.19);
  bead(outer,m.bronze,33.44,30.55,.255);
  // A paired brass cage with true circular windows. The holes travel
  // around the axle at the same angular velocity as the balls.
  for (const sign of [-1,1]) {
    const key = sign<0?'cage-in':'cage-out';
    const cage = node(key,'Demi-cage '+(sign<0?'intérieure':'extérieure'),centre+sign*1.1,
      travel(sign<0 ? 195 : 319,spin));
    const half = cage.child(mm([0,0,centre]),[sign<0?Math.PI:0,0,0]);
    cut(half,m.brass,'Cage ajourée',piercedCage,.046,2.14,.193);
    if (sign>0) cagePins(shop,half,m);
    bead(half,m.bronze,20.19,2.12,.157);
    bead(half,m.lightGold,32.63,2.085,.185);
    for (let i=0;i<count;i++) {
      const p = circle(radius,tau*i/count);
      bead(half.child(mm([p.x,p.y,0])),m.lightGold,5.86,2.093,.123,40);
    }
  }
  for (let i=0;i<count;i++) {
    const p = circle(radius,tau*i/count);
    const ballPart = part(ref+'ball/'+(i+1),'Bille '+(i+1)+tag,0,travel(258,spin),
      zAxis,[p.x,p.y*s,centre*s]);
    ballPart.put(shape('Bille polie',()=>new THREE.SphereGeometry(ball*.001,72,48)),
      m.mirror,mm([p.x,p.y*s,centre*s]));
  }

  const spacer = node('seat','Entretoise d’appui',11,axial(0,s*(spread?56:83),4.12,5.43,-s*.079));
  turn(spacer,m.bronze,[
    [18.56,10.39],[18.97,10.04],[30.84,10.04],[31.35,10.55],
    [31.35,11.5],[30.89,11.92],[19,11.92],[18.56,11.46],[18.56,10.39],
  ]);
  bead(spacer,m.steel,28.7,10.078,.117);
  bead(spacer,m.black,20.8,10.078,.135);
  ticks(shop,spacer,m.iron,36,24.4,10.04,2.81,.58,.17);
  bead(spacer,m.black,24.27,11.875,.16);
  ticks(shop,spacer,m.lightGold,60,28.17,11.911,1.98,.34,.19);

  const stop = node('stop','Rondelle de calage',35,axial(0,s*102,.26,1.41,.115*s,[s*463,3.525,4.774]));
  turn(stop,m.iron,[
    [18.53,33.27],[19.64,32.36],[29.64,32.36],[31.31,32.52],
    [33.04,33.83],[33.04,36.17],[32.14,37.4],[20.17,37.4],[18.53,35.74],[18.53,33.27],
  ]);
  bead(stop,m.lightGold,26.93,32.385,.21);
  bead(stop,m.black,26.18,32.385,.12);
  ticks(shop,stop,m.silver,36,22.1,32.32,1.57,.5,.18);
  bead(stop,m.silver,32.94,35,.54);
  bead(stop,m.brass,20.46,37.27,.32);
  bead(stop,m.silver,24.57,37.322,.185);
  ticks(shop,stop,m.brass,48,29.4,37.448,1.85,.53,.215);

  const cap = node('cap','Cache-poussière annulaire',s>0 ? 40.42:45.35,
    axial(0,s*157,.03,1.25,0,[s*(spread?563:546),3.42,4.71]));
  const end = s>0 ? 43 : 53;
  turn(cap,m.black,[
    [18.5,38.7],[19.34,37.84],[29.95,37.84],[31.13,38.75],[31.13,end-1.47],
    [29.83,end],[20.19,end],[18.5,end-1.48],[18.5,38.7],
  ]);
  // The inner face is the last surface seen on the way out.
  turn(cap,m.bronze,[[20.68,37.85],[20.68,37.75],[20.88,37.66],
    [23.51,37.66],[23.8,37.86],[20.68,37.85]]);
  bead(cap,m.silver,28.85,37.83,.245);
  bead(cap,m.black,21.83,37.655,.115);
  ticks(shop,cap,m.lightGold,42,26.46,37.815,1.64,.5,.24);
  bead(cap,m.steel,30.94,39.48,.376);
  bead(cap,m.brass,21,end-.108,.42);
  bead(cap,m.bronze,28.88,end-.04,.276);
  ticks(shop,cap,m.steel,60,25.37,end+.04,2.65,.48,.31);
  if (s<0) {
    for (const z of [43,49]) bead(cap,m.bronze,31.04,z,.195);
    // Shallow straight knurling, captive on the longer dust cover.
    for(let i=0;i<96;i++){
      const flute=cap.child([0,0,0],[0,0,tau*i/96]);
      shop.block(flute,m.iron,[0,31.075,46],[1.06,.42,4.97],.19);
    }
  }
}

export function wheelHub(shop,bars,m,front) {
  const {part,turn,arc,bead,reuse,block} = shop;
  const core = part('hub/barrel','Corps du moyeu');
  // Open 37 mm bore with two relieved grooves and a burnished mouth
  // at each end. The cart's 36 mm axle stays behind on the parent.
  turn(core,m.bronze,[
    [18.5,-8.65],[19.62,-9.8],[22.71,-9.8],[23.56,-8.28],[38.1,-8.28],
    [39.24,-9.8],[40.89,-9.8],[41.72,-8.79],[41.72,8.79],[40.89,9.8],
    [39.24,9.8],[38.1,8.28],[23.56,8.28],[22.71,9.8],
    [19.62,9.8],[18.5,8.65],[18.5,5.4],[19.08,4.91],[19.08,4.28],[18.5,3.78],
    [18.5,-3.78],[19.08,-4.28],[19.08,-4.91],[18.5,-5.4],[18.5,-8.65],
  ],196);
  for (const {angle} of bars) {
    const key = core.child([0,0,0],[0,0,angle+Math.PI/14]);
    arc(key,m.iron,41.91,53.11,.037,-9.24,9.24,.21);
    // The flat back of the tapered foot bears on a milled land
    // between each pair of keys, rather than on the curved barrel.
    const pocket = core.child([0,0,0],[0,0,angle]);
    block(pocket,m.bronze,[0,41.62,0],[13.4,2.56,15.42],.34);
  }
  for (const s of [-1,1]) {
    const side = s>0?'outer':'inner';
    const at = core.child([0,0,0],[s<0?Math.PI:0,0,0]);
    bead(at,m.brass,40.05,9.74,.215);
    bead(at,m.silver,21.63,9.71,.224);
    bead(at,m.black,20.51,9.74,.126);
    turn(at,m.black,[[23.45,8.27],[38.15,8.27],[37.65,8.67],[23.63,8.67],[23.45,8.27]]);
    bead(at,m.steel,36.82,8.66,.29);
    bead(at,m.lightGold,24.43,8.626,.31);
    for (const {angle} of bars) {
      const petal=at.child([0,0,0],[0,0,angle]);
      arc(petal,m.brass,25.5,35.99,.323,8.67,9.47,.29);
      const stud=petal.child(mm([0,31,9.47]));
      turn(stud,m.black,[[0,0],[2.56,0],[2.37,.17],[2.05,.29],[0,.29]],28);
      block(stud,m.silver,[0,0,.293],[2.87,.47,.179],.078,[0,0,-.28]);
      block(petal,m.lightGold,[0,26.9,9.48],[3,.54,.194],.08);
    }
    const cheek = part('hub/'+side+'/flange','Joue '+(s>0?'extérieure':'intérieure'),0,
      axial(0,s*76,.385,1.545),zAxis,[0,0,18*s]);
    const face = cheek.child([0,0,0],[s<0?Math.PI:0,0,0]);
    turn(face,m.black,[
      [34.22,10.97],[35.06,10.12],[49.44,10.12],[52,14.28],[52,20.98],[48,24],
      [46.8,26.11],[35.37,26.11],[34.22,25.02],[34.22,10.97],
    ],168);
    turn(face,m.brass,[
      [43.71,26.12],[47.11,25.97],[47.11,26.35],[46.5,27.16],[44.26,27.16],
      [43.71,26.76],[43.71,26.12],
    ],168);
    bead(face,m.lightGold,44.71,27.127,.15);
    bead(face,m.steel,34.94,25.58,.363);
    bead(face,m.bronze,50.96,12.79,.38);
    bead(face,m.steel,51.86,19.89,.375);
    bead(face,m.brass,48.25,10.15,.24);
    bead(face,m.bronze,37.22,10.15,.21);
    ticks(shop,face,m.steel,56,42.19,10.085,3.74,.68,.224);
    ticks(shop,face,m.brass,84,49.1,21.8,1.38,.58,.23);
    for (const {slots,angle} of bars) {
      const mount = cheek.child([0,0,0],[0,0,angle]);
      // Each pair forms the female half of a transverse keyway.
      // With both cheeks off, the spoke is free to slide out radially.
      for (const r of [45.25,48.43]) {
        block(mount,m.satin,[0,r,s*9.8],[11.4,1.4,.8],.15);
      }
      const stud = slots.find(slot=>slot.geometry.name==='Rivet' &&
        Math.abs(slot.pose.elements[14]-s*.0272)<.0001);
      reuse(cheek,stud,m.brass);
      const seat = mount.child(mm([0,37,26.43*s]));
      bead(seat,m.silver,2.92,0,.355,36);
      block(mount,m.black,[0,37,s*28.4],[3.32,.55,.19],.075,[0,0,.37]);
      block(mount,m.lightGold,[0,41.35,26.2*s],[1.34,1.34,.36],.12,[0,0,Math.PI/4]);
    }
    bearingSet(shop,m,s,s===front);
  }
}

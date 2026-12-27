import * as THREE from 'three';
import { axial, radial } from './motion.js';
import { mm, tau } from './tooling.js';

// Index by the direction of each actual forging. On a rear wheel the
// spoke order runs the other way when looking at its outside face.
function forging(source,i) {
  const slots = source.parts.get('spoke/'+(i+1));
  const shaft = slots.find(s=>s.geometry.name==='Rayon forgé');
  const e = shaft.pose.elements, angle = Math.atan2(e[1],e[0]);
  return {slots,shaft,angle,dir:[-Math.sin(angle),Math.cos(angle),0]};
}

export function wheelRim(shop,source,m) {
  const {part,turn,bead,block,arc,reuse,cut} = shop;
  const tyre = part('rim/tyre','Bandage noir',0,axial(0,-218,1.05,2.04),[0,0,1],[0,395,0]);
  // The rubber and steel carrier are continuous outside the spoke tips.
  turn(tyre,m.tyre,[[387,-18.7],[391,-18.7],[396,-18],[401,-15],[403,-10],
    [403,10],[401,15],[396,18],[391,18.7],[387,18.7],[387,-18.7]],224);
  for (const s of [-1,1]) {
    bead(tyre,m.ebony,402.75,s*6,.35,224);
    bead(tyre,m.steel,397.1,s*17.35,.43,224);
    bead(tyre,m.iron,392,s*18.5,.48,224);
  }
  const carrier = part('rim/bed','Jante à mortaises',0,axial(0,-218,1.05,2.04),[0,0,1],[0,383,0]);
  turn(carrier,m.iron,[[384.5,-14.8],[386.94,-14.8],[386.94,14.8],[384.5,14.8],[384.5,-14.8]],224);
  const bars = Array.from({length:14},(_,i)=>forging(source,i));
  for (const {angle} of bars) {
    const space = carrier.child([0,0,0],[0,0,angle+Math.PI/14]);
    // Open through the side. A 23 mm foot has a 26 mm wide slot.
    arc(space,m.iron,373.5,384.22,tau/14-.072,-14.7,14.7,.32);
    const pad = carrier.child([0,0,0],[0,0,angle]);
    block(pad,m.bronze,[0,383.05,0],[19.7,3.46,14.6],.43);
    for (const s of [-1,1]) {
      block(space,m.steel,[0,378,s*14.78],[5.5,5,.38],.16,[0,0,Math.PI/4]);
    }
  }

  for (const s of [-1,1]) {
    const dt = s>0 ? 0 : .086;
    const key = s>0 ? 'outer' : 'inner';
    const ring = part('rim/'+key,'Flasque de jante '+(s>0?'extérieur':'intérieur'),0,
      axial(0,s>0 ? 157 : -319,.048+dt,1.11+dt),[0,0,1],[0,381,20*s]);
    const side = ring.child([0,0,0],[s<0 ? Math.PI : 0,0,0]);
    turn(side,m.iron,[[373.6,15.35],[386.8,15.35],[386.8,19.07],[388.55,19.31],[388.55,20.25],[386.6,22.16],
      [375,22.16],[373.6,20.45],[373.6,15.35]],224);
    bead(side,m.steel,375.3,22.14,.45,224);
    bead(side,m.brass,384.75,22,.34,224);
    bead(side,m.black,383.92,22,.26,224);
    const edge = source.parts.get('rim').find(slot =>
      slot.geometry.name==='Filet de jante' && Math.sign(slot.pose.elements[14])===s);
    reuse(ring,edge,m.steel);
    // Locating pads and visible rivets leave with the clamping rings.
    for (const {slots,angle} of bars) {
      const ray = ring.child([0,0,0],[0,0,angle]);
      const stud = slots.find(slot=>slot.geometry.name==='Rivet' &&
        Math.abs(slot.pose.elements[14]-s*.0224)<.0001);
      reuse(ring,stud,m.steel);
      block(ray,m.black,[0,379,s*12.85],[17.2,10.2,5.2],.55);
      bead(ray.child(mm([0,380.7,22.25*s])),m.bronze,3.42,0,.29,32);
    }
  }

  for (const [i,{slots,shaft,angle,dir}] of bars.entries()) {
    const id = 'spoke/'+(i+1);
    const spoke = part(id,'Rayon forgé '+(i+1),0,radial(i%7),dir,dir.map(v=>v*205));
    reuse(spoke,shaft,m.iron);
    const ray = spoke.child([0,0,0],[0,0,angle]);
    // Close the actual octagonal end sections exposed by the teardown.
    ray.put(shop.shape('Coupes du rayon',()=>endFaces(shaft.geometry)),m.steel,[0,0,0]);
    hardware(shop,ray,m);
    for (const slot of slots) {
      if (!slot.geometry.name.startsWith('Bloc ')) continue;
      const radius = Math.hypot(slot.pose.elements[12],slot.pose.elements[13]);
      if (radius>.35) reuse(spoke,slot,radius>.36?m.black:m.steel);
      else if (radius>.06) reuse(spoke,slot,m.brass);
    }
    // Taper the shoe so adjacent roots fit between the open hub keys.
    cut(ray,m.black,'Talon du rayon',()=>new THREE.Shape([
      [-8.1,44.4],[8.1,44.4],[10.52,63.4],[9.7,64.3],[-9.7,64.3],[-10.52,63.4],
    ].map(p=>new THREE.Vector2(...p))),-9.35,9.35,.42);
    for (const s of [-1,1]) {
      block(ray,m.brass,[0,360,s*9.56],[12.5,1.24,.58],.23);
      block(ray,m.steel,[0,46.85,s*9.36],[9.8,1.42,.69],.15);
      block(ray,m.bronze,[0,342.6,s*6.89],[9.4,1.05,.55],.22);
    }
  }
  return bars;
}

function endFaces(shaft) {
  const p=shaft.attributes.position;
  const vertices=[],indices=[];
  for (const end of [0,1]) {
    const start=end ? p.count-8 : 0;
    for (let j=0;j<8;j++) {
      const i=start+(end ? 7-j : j);
      vertices.push(p.getX(i),p.getY(i),p.getZ(i));
      if (j>=2) indices.push(8*end,8*end+j-1,8*end+j);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// A forged centre rib with polished flanks. Follow the varying depth
// of the source section, including the waist. Both faces are finished.
function fluting() {
  const v=[], index=[];
  const rows=[[68,7.36,.22],[74,7.25,4.9],[85,7.08,4.7],[88,7,4.58],
    [150,6.5,4.28],[255,6,3.84],[333,6,3.56],[341,6.19,.2]];
  const profile=[[-1,-.18],[-.82,.45],[-.58,.52],[0,.84],[.58,.52],[.82,.45],[1,-.18]];
  for (const [i,[at,h,w]] of rows.entries()) for(const [j,[x,z]] of profile.entries()) {
    v.push(x*w,at,h+z);
    if (i && j) {
      const b=v.length/3-1,a=b-profile.length;
      index.push(a-1,a,b,a-1,b,b-1);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g.scale(.001,.001,.001);
}

function hardware(shop,ray,m) {
  const {turn,shape,block,bead}=shop;
  for (const s of [-1,1]) {
    const face=ray.child([0,0,0],[0,s>0?0:Math.PI,0]);
    face.put(shape('Nervure du rayon',fluting),m.satin,[0,0,0]);
    for (const [r,z] of [[56.6,9.37],[366.5,9.52]]) {
      const seat=face.child(mm([0,r,z]));
      turn(seat,m.bronze,[[0,0],[3.76,0],[3.76,.52],[3.27,.83],[0,.83]],24);
      turn(seat,m.steel,[[0,.82],[2.61,.82],[2.61,1.06],[2.17,1.47],[0,1.61]],24);
      block(seat,m.ebony,[0,0,1.6],[3.63,.57,.2],.092,[0,0,.521]);
      bead(seat,m.lightGold,3.23,.803,.164,24);
    }
    block(face,m.lightGold,[0,74.5,8.16],[4.2,4.2,.694],.23,[0,0,Math.PI/4]);
    block(face,m.black,[0,74.5,8.56],[1.8,1.8,.23],.08,[0,0,Math.PI/4]);
    for (const y of [348,351]) block(face,m.brass,[0,y,7.15],[12.5,1.12,.79],.32);
  }
  const end=ray.child(mm([0,379,0]),[-Math.PI/2,0,0]);
  turn(end,m.iron,[[0,0],[5.84,0],[5.84,1.08],[5.2,1.6],[3.4,1.6],[3.4,.9],[0,.9]],40);
  turn(end,m.brass,[[0,.91],[2.67,.91],[2.67,1.73],[2.33,2.14],[0,2.14]],32);
}

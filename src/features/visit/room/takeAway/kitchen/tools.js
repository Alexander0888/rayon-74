import { CatmullRomCurve3, CylinderGeometry, TorusGeometry, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ball, cylinder, plane, tubes } from '../../../model.js';

export const quarterTurn = Math.PI / 2;
export const across = [0,0,quarterTurn], forward = [quarterTurn,0,0], flat = [-quarterTurn,0,0];
export const bevel = new RoundedBoxGeometry(1,1,1,1,.035);
export const soft = new RoundedBoxGeometry(1,1,1,1,.16);
export const hoop = new TorusGeometry(1,.035,6,36);
export const tube = new CylinderGeometry(1,1,1,32,1,true);

export function line(part, material, radius, points, steps = 0, sides = 7) {
  const path = steps ? new CatmullRomCurve3(points.map(p => new Vector3(...p)))
    .getPoints(steps).map(v => v.toArray()) : points;
  part.put(tubes([path],radius,sides),material,[0,0,0]);
}

export function disc(part, material, x,y,z, radius,thickness,tint) {
  part.put(cylinder,material,[x,y,z],[radius,thickness,radius],forward,tint);
}

export function shadow(part, m, x,y,z,w,d) {
  part.put(plane,m.contact,[x,y+.0006,z],[w,d,1],flat);
}

// The tyre is tangent to the floor. Rotate the whole fork around its pin.
export function caster(part,m,x,z,r = .036,turn = 0,rubber = 0x302e30) {
  const leg=part.child([x,0,z],[0,turn,0],[r,r,r]);
  leg.put(cylinder,m.polymer,[0,1,0],[1,.7,1],across,rubber);
  for (const s of [-1,1]) {
    leg.put(cylinder,m.trim,[s*.37,1,0],[.62,.065,.62],across);
    leg.box(m.inox,[s*.445,1.51,.115],[.12,1.26,.51],[.18,0,0]);
    leg.put(cylinder,m.dark,[s*.52,1,0],[.20,.123,.20],across);
    leg.put(cylinder,m.trim,[s*.59,1,0],[.138,.052,.138],across);
  }
  leg.box(m.inox,[0,2.17,.18],[1.13,.17,.97]);
  leg.put(cylinder,m.trim,[0,2.38,.18],[.345,.24,.345]);
}

export function power(part,m,x,y,z,plug=false) {
  const socket=part.child([x,y,z]);
  socket.put(bevel,m.polymer,[0,0,.022],[.089,.087,.044],undefined,0xe2e0d9);
  disc(socket,m.dark,0,0,.044,.032,.003);
  disc(socket,m.polymer,0,0,.046,.031,.003,0xb9b7ad);
  if (plug) {
    disc(socket,m.dark,0,0,.064,.022,.036);
    disc(socket,m.dark,0,0,.087,.010,.014);
  } else {
    for(const [u,v] of [[-.01,0],[.01,0],[0,-.009]]) disc(socket,m.dark,u,v,.048,.003,.001);
  }
}

export function fasteners(part,m,x,y,z,width,height,r=.003) {
  for(const side of [-1,1]) for(const top of [-1,1]) {
    disc(part,m.trim,x+side*width/2,y+top*height/2,z,r,.002);
    part.box(m.dark,[x+side*width/2,y+top*height/2,z+.0011],[r*1.44,.00065,.00035],[0,0,side*.63]);
  }
}

// A folded stainless lip and dark rebate around a real opening.
export function frame(part,material,x,y,z,w,h,r,d) {
  for (const i of [-1,1]) {
    part.put(bevel,material,[x+i*(w-r)/2,y,z],[r,h,d]);
    part.put(bevel,material,[x,y+i*(h-r)/2,z],[w-r*2,r,d]);
  }
}

export function handle(part,m,x,y,z,h,side=1) {
  const base=part.child([x,y,z]);
  for (const i of [-1,1]) {
    disc(base,m.trim,0,i*h*.414,.005,.026,.01);
    base.put(soft,m.dark,[0,i*h*.414,.037],[.048,.04,.068]);
  }
  const grip=base.child([side*.007,0,.063],[.018,0,side*.013]);
  grip.put(cylinder,m.dark,[0,0,0],[.019,h,.022]);
  for (const s of [-1,1]) {
    grip.put(ball,m.dark,[0,s*h/2,0],[.019,.009,.022]);
    grip.put(cylinder,m.trim,[0,s*(h/2-.012),0],[.0195,.003,.0225]);
  }
}

import { BufferGeometry, Color, Euler, Float32BufferAttribute, Matrix4, Quaternion, Vector3 } from 'three';
import { randomSource } from '../../../model.js';
import { labelUV } from './labels.js';

// A mould is made once per product, then instanced. Dimensions here follow
// the small package drawings (mm). Only the finished vertex buffer is in m.
export const tau = 2 * Math.PI;
const ink = new Color(), point = new Vector3(), axis = new Vector3();
const identity = new Matrix4();
export const skin = { matte: 0, food: 1, paper: 2, black: 3, foil: 4, label: 5, toast: 6, wet: 7, roast: 8, cut: 9, grill: 10, sausage: 11 };
export const pet = { wall: -1, lid: -2, edge: -3, film: -4 };

class Surface {
  constructor() {
    this.xyz = [];
    this.uv = [];
    this.tint = [];
    this.kind = [];
    this.index = [];
  }
  vertex(matrix, x, y, z, color, shade, kind, u = 0, v = 0) {
    point.set(x,y,z).applyMatrix4(matrix);
    this.xyz.push(point.x * .001, point.y * .001, point.z * .001);
    this.uv.push(u,v);
    ink.set(color);
    this.tint.push(ink.r*shade, ink.g*shade, ink.b*shade);
    this.kind.push(kind);
    return this.kind.length - 1;
  }
  quad(a,b,c,d) {
    this.index.push(a,b,d,b,c,d);
  }
  finish() {
    if (!this.index.length) return null;
    const g = new BufferGeometry();
    for (const [key, data, size] of [['position',this.xyz,3],['color',this.tint,3],
      ['uv',this.uv,2],['finishCode',this.kind,1]]) {
      g.setAttribute(key,new Float32BufferAttribute(data,size));
    }
    g.setIndex(this.index);
    g.computeVertexNormals();
    g.computeBoundingBox();
    return g;
  }
}

export function pose(x,y,z,rotation = [0,0,0], size = [1,1,1]) {
  const q = rotation.isQuaternion ? rotation : new Quaternion().setFromEuler(new Euler(...rotation));
  return new Matrix4().compose(new Vector3(x,y,z), q, new Vector3(...size));
}

// A negative corner gives an ellipse. Otherwise the mould has straight
// walls joined by four arcs with the given corner radius.
function footprint(w, d, corner, steps) {
  const points = [];
  for (let i=0; i<4; i++) {
    const rx = corner < 0 ? w/2 : Math.min(w/2,d/2,corner);
    const rz = corner < 0 ? d/2 : rx;
    const cx = (i===0 || i===3 ? 1 : -1) * (w/2-rx);
    const cz = (i<2 ? 1 : -1) * (d/2-rz);
    const count = corner < 0 ? steps : corner === 0 ? 1 : steps+1;
    for (let j=0; j<count; j++) {
      const a = (i+j/steps) * Math.PI/2;
      points.push([cx+rx*Math.cos(a),cz+rz*Math.sin(a)]);
    }
  }
  return points;
}

export function mould(seed, coarse = false) {
  const solid = new Surface(), clear = new Surface();
  const rng = randomSource(seed);
  let transform = identity;
  const side = kind => kind < 0 ? clear : solid;
  function at(position, rotation, draw, size) {
    const prev = transform;
    transform = prev.clone().multiply(pose(...position,rotation,size));
    draw();
    transform = prev;
  }
  // Rings run from the foot upwards. Entries give Y, relative width,
  // brightness, optional depth, then any eccentricity of the cross-section.
  function loft(x,y,z,w,d,r,profile,color,kind=skin.food,steps=5,caps=3,warp) {
    const part = side(kind);
    const points = footprint(w,d,r,coarse ? Math.max(1,Math.ceil(steps*.46)) : steps);
    const n = points.length;
    function ring(row, index) {
      const [h,s,value=1,sz=s,dx=0,dz=0] = row;
      const start = part.kind.length;
      for (let j=0; j<n; j++) {
        const [a,b] = points[j];
        const px=a*s+dx, pz=b*sz+dz;
        if (warp) {
          const [xx,yy,zz,t=1] = warp(px,h,pz,j*tau/n,index);
          part.vertex(transform,x+xx,y+yy,z+zz,color,value*t,kind);
        } else part.vertex(transform,x+px,y+h,z+pz,color,value,kind);
      }
      return start;
    }
    let prev;
    for (const [i,row] of profile.entries()) {
      const start = ring(row,i);
      if (i>0) for (let j=0; j<n; j++) {
        const next = (j+1)%n;
        part.quad(prev+j,start+j,start+next,prev+next);
      }
      prev = start;
    }
    for (const top of [false,true]) {
      if (!(caps & (top ? 2 : 1))) continue;
      const i = top ? profile.length-1 : 0;
      const row = profile[i], [h,,, ,dx=0,dz=0] = row;
      const start = ring(row,i);
      // A moulded PET base rests on its perimeter, with a shallow recess
      // above the shelf. Keep the original rim vertices for stacking.
      const recess = !top && (kind===pet.wall || kind===pet.film) && y+h===0 ? .35 : 0;
      const c = part.vertex(transform,x+dx,y+h+recess,z+dz,color,row[2]??1,kind);
      for (let j=0; j<n; j++) {
        const a=start+j, b=start+(j+1)%n;
        if (top) part.index.push(c,b,a);
        else part.index.push(c,a,b);
      }
    }
  }
  function slab(x,y,z,w,h,d,r,color,kind=skin.food,bevel=.045) {
    const t = Math.min(h*.22,Math.min(w,d)*bevel*.5);
    const profile = coarse || !bevel ? [[0,1,.62],[h,1,1]] :
      [[0,1-bevel,.59],[t,1,.74],[h-t,1,.93],[h,1-bevel,1.05]];
    loft(x,y,z,w,d,r,profile,color,kind,r<0?5:2);
  }
  function bead(x,y,z,w,h,d,color,kind=skin.food,steps=3,warp) {
    const profile = coarse || steps<2 ? [[-.49,.34,.52],[-.06,1,.82],[.46,.46,1.06]] :
      [[-.5,.18,.46],[-.32,.83,.69],[.04,1,.91],[.345,.76,1.04],[.5,.24,1.12]];
    loft(x,y,z,w,d,-1,profile.map(([dy,s,t])=>[dy*h,s,t]),color,kind,steps,3,warp);
  }
  function rod(a,b,diameter,color,kind=skin.food,steps=2) {
    axis.fromArray(b).sub(point.fromArray(a));
    const len = axis.length();
    const q = new Quaternion().setFromUnitVectors(new Vector3(0,1,0),axis.normalize());
    at(a,q,()=>loft(0,0,0,diameter,diameter,-1,[[0,1,.77],[len,1]],color,kind,steps));
  }
  // Four corners, counter-clockwise from bottom left as seen by the shopper.
  function patch(points,color,kind=skin.paper,print,range=[0,0,1,1]) {
    const target = side(kind);
    const start = target.kind.length;
    const [u,v,U,V]=range;
    const coord = [[u,v],[U,v],[U,V],[u,V]];
    for (const [i,p] of points.entries()) {
      const uv=print ? labelUV(print,...coord[i]) : coord[i];
      target.vertex(transform,...p,color,1,print?skin.label:kind,...uv);
    }
    target.quad(start,start+1,start+2,start+3);
  }
  function label(name,x,y,z,w,d,angle=0) {
    at([x,y,z],[0,angle,0],()=>patch([[-w/2,0,d/2],[w/2,0,d/2],[w/2,0,-d/2],[-w/2,0,-d/2]],
      0xffffff,skin.label,name));
  }
  function face(name,x,y,z,w,h) {
    patch([[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]],0xffffff,skin.label,name);
  }
  // Wrap a cylindrical sleeve with the joint hidden at the back.
  function wrap(name,x,y,z,r0,r1,h,arc=Math.PI,turn=0,steps=16) {
    const n=coarse ? Math.ceil(steps*.5) : steps;
    const p=(i,r,dy)=>[x+r*Math.sin(turn+arc*(i/n-.5)),y+dy,z+r*Math.cos(turn+arc*(i/n-.5))];
    for(let i=0;i<n;i++) patch([p(i,r0,0),p(i+1,r0,0),p(i+1,r1,h),p(i,r1,h)],
      0xffffff,skin.label,name,[i/n,0,(i+1)/n,1]);
  }
  function copy(geometry,kind,print,color=0xffffff) {
    const {position:p,uv}=geometry.attributes;
    const dst=side(kind);
    const indices=geometry.userData[coarse?'distant':'medium']??geometry.index.array;
    const cache=new Map();
    for(const i of indices) {
      if(!cache.has(i)){
        const coords=print?labelUV(print,uv.getX(i),uv.getY(i)):[0,0];
        const k=kind===pet.wall&&uv.getY(i)>.18?pet.edge:kind;
        const key=dst.vertex(transform,1000*p.getX(i),1000*p.getY(i),1000*p.getZ(i),color,geometry.attributes.color?.getX(i)??1,k,...coords);
        cache.set(i,key);
      }
      dst.index.push(cache.get(i));
    }
  }
  return {solid,clear,rng,coarse,at,loft,slab,bead,rod,patch,label,face,wrap,copy};
}

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Model } from '../../../model.js';

export const tau = Math.PI*2;
export const mm = xyz => xyz.map(v => v*.001);
export const circle = (r,phi) => new THREE.Vector2(r*Math.cos(phi),r*Math.sin(phi));

// Workshop dimensions are in mm. Transforms and the inspection camera use metres.
export function wheelShop(source) {
  const model = new Model(), cache = new Map(), parts = new Map();
  function shape(key,build) {
    if (!cache.has(key)) {
      const g = build();
      g.name = key;
      g.computeBoundingBox();
      cache.set(key,g);
    }
    return cache.get(key);
  }

  function part(key,label,z=0,motion={},axis=[0,0,1],anchor=[0,0,z]) {
    const id = source.id+'/'+key;
    parts.set(id,{ id,key,label,axis,anchor:mm(anchor),motion,slots:[],
      delta:new THREE.Matrix4(),shift:0,angle:0 });
    return model.part(id).child(mm([0,0,z]));
  }

  function turn(p,metal,profile,steps=144) {
    const g = shape('Tour '+steps+' '+profile,() => {
      const points = profile.map(([r,z])=>new THREE.Vector2(r*.001,z*.001));
      return new THREE.LatheGeometry(points,steps).rotateX(Math.PI/2);
    });
    p.put(g,metal,[0,0,0]);
  }
  function bead(p,metal,r,z,w,segments=128) {
    const g = shape('Filet '+[r,w,segments],()=>new THREE.TorusGeometry(r*.001,w*.001,w<=.21?8:10,segments));
    p.put(g,metal,mm([0,0,z]));
  }
  function block(p,metal,at,size,bevel=.25,rotation) {
    const g = shape('Fraisage '+[...size,bevel],()=>new RoundedBoxGeometry(...mm(size),1,bevel*.001));
    p.put(g,metal,mm(at),undefined,rotation);
  }
  function cut(p,metal,key,outline,z0,z1,bevel=.12,curveSegments=16) {
    const g = shape(key,()=>{
      const path = outline();
      const g = new THREE.ExtrudeGeometry(path,{
        depth:z1-z0-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments,
      });
      // Smooth only cylindrical walls. A window has its own axis,
      // while the sides of an open mortise stay flat.
      const holes = path.holes.map(h=>h.curves[0]).filter(c=>c.isEllipseCurve);
      const {position:p, normal:n} = g.attributes;
      for (let i=0;i<p.count;i++) {
        if (n.getZ(i)!==0) continue;
        let x=p.getX(i), y=p.getY(i);
        let radial=false;
        for (const h of holes) {
          const dx=x-h.aX,dy=y-h.aY;
          if (dx*dx+dy*dy>(h.xRadius+.001)**2) continue;
          x=dx; y=dy; radial=true;
          break;
        }
        const r=Math.hypot(x,y);
        const d=(x*n.getX(i)+y*n.getY(i))/r;
        if (radial || Math.abs(d)>.9997) n.setXYZ(i,Math.sign(d)*x/r,Math.sign(d)*y/r,0);
      }
      return g.translate(0,0,z0+bevel).scale(.001,.001,.001);
    });
    p.put(g,metal,[0,0,0]);
  }
  function arc(p,metal,r1,r2,span,z1,z2,fillet) {
    cut(p,metal,'Secteur '+[r1,r2,span,z1,z2,fillet],()=>{
      const s = new THREE.Shape();
      s.absarc(0,0,r2,Math.PI/2-span/2,Math.PI/2+span/2,false);
      s.absarc(0,0,r1,Math.PI/2+span/2,Math.PI/2-span/2,true);
      s.closePath();
      return s;
    },z1,z2,fillet,Math.max(2,Math.ceil(32*span)));
  }

  // Borrow real forged parts and trim from this wheel. The inspection
  // owns its instance buffers but never disposes borrowed geometry.
  function reuse(p,slot,metal) {
    const instance = p.child([0,0,0]);
    instance.matrix.multiply(slot.pose);
    instance.put(slot.geometry,metal,[0,0,0]);
  }

  function finish() {
    const group = model.finish('Roue · atelier');
    group.rotation.z = source.phase;
    for (const mesh of group.children) {
      // The bounding sphere changes with every separation. The wheel
      // has a dedicated scene, including when the eye is inside a ring.
      mesh.frustumCulled = false;
      const rest = mesh.instanceMatrix.array.slice();
      mesh.userData.parts.forEach((id,index) => parts.get(id).slots.push({mesh,index,rest}));
    }
    return {
      group,parts,
      dispose() {
        for (const mesh of group.children) mesh.dispose();
        for (const g of cache.values()) g.dispose();
        cache.clear();
        group.removeFromParent();
      },
    };
  }
  return {shape,part,turn,bead,block,cut,arc,reuse,finish};
}

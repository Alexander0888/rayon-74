import * as THREE from 'three';
import { readCentre } from './rim.js';

// The index crosses the running surface and both shoulders. Its two
// fine grooves and central glint stay legible during a macro inspection.
// It is a depth-tested overlay on the tyre, never an assembly address.
export function brassWitness(assembly) {
  const shoulder = [[.375,-.024],[.383,-.0245],[.389,-.0235],[.393,-.0215],
    [.397,-.020],[.4015,-.0165],[.4045,-.0115],[.405,-.0065]];
  const profile = [...shoulder,...shoulder.slice().reverse().map(([r,y])=>[r,-y])];
  const arc = .155;
  const geometry = new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),48,0,arc);
  geometry.rotateX(Math.PI/2).rotateZ(Math.PI/2-arc/2);
  const { position, uv } = geometry.attributes;
  const colours = [];
  const gaussian = x => Math.exp(-x*x);
  for (let i=0; i<position.count; i++) {
    const u = uv.getX(i), v = uv.getY(i), edge = Math.min(u,1-u);
    const groove = gaussian((edge-.104)/.022);
    const lip = gaussian((edge-.058)/.025) + .55*gaussian((edge-.144)/.02);
    const light = .8*gaussian((u-.492+.036*v)/.102) + .34*gaussian((u-.36)/.046)
      + .36*gaussian((v-.16)/.065) + .28*gaussian((v-.87)/.073) + .45*lip;
    const shade = (edge<.01 ? .32 : 1) * (1-.69*groove) * (.64+.36*Math.sin(Math.PI*v));
    colours.push((.95+.63*light)*shade,(.46+.74*light)*shade,(.086+.63*light)*shade);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  const material = new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.DoubleSide,
    transparent:true, depthWrite:false, toneMapped:false });
  const mark = new THREE.Mesh(geometry,material);
  mark.name = 'Repère de la jante';
  mark.visible = false;
  assembly.stock.add(mark);
  let width = arc;
  return {
    fit(major) {
      // At 30× a full-length band could hide several centimetres of
      // metal. Limit its projected length once, at pickup.
      const next = Math.min(arc,46/major);
      if (width === next) return;
      width = next;
      for (let i=0;i<position.count;i++) {
        const angle = (uv.getX(i)-.5)*width;
        const radius = profile[i%profile.length][0];
        position.setXY(i,radius*Math.cos(angle),radius*Math.sin(angle));
      }
      geometry.boundingSphere = null;
      position.needsUpdate = true;
    },
    place(id,angle) {
      mark.visible = Boolean(id);
      if (!id) return;
      readCentre(assembly,id,mark.position);
      mark.rotation.z = angle;
    },
    dispose() { mark.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}

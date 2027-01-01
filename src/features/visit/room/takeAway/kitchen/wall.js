import { cylinder, plane, randomSource } from '../../../model.js';

export function tileWall(part,m,spec,plan) {
  const {w,d,height:h,u}=spec;
  const kick=.06,nx=Math.round(w/.10),ny=8;
  const dx=w/nx,dy=(h-kick)/ny;
  part.box(m.etched,[0,h/2,-.008],[w,h,d-.016]);
  part.box(m.inox,[0,kick/2,d/2-.008],[w,kick,.016]);
  const ceramic=m.make('faience',128,384,(c,W,H)=>{
    const l=c.createLinearGradient(0,0,W,0);
    l.addColorStop(0,'#bbb7b1');l.addColorStop(.021,'#dfdeda');l.addColorStop(.048,'#d4d4d3');
    l.addColorStop(.947,'#d6d4d2');l.addColorStop(.989,'#ccc8c7');l.addColorStop(1,'#b0aeab');
    c.fillStyle=l;c.fillRect(0,0,W,H);
    c.fillStyle='rgba(94,88,75,.19)';c.fillRect(0,0,W,2);
    c.fillStyle='rgba(255,255,255,.34)';c.fillRect(0,H-3,W,2);
  },{roughness:.23,metalness:.06,emissiveIntensity:.12});
  const rand=randomSource(173);
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++) {
    const tint=[0xfdfbf9,0xfaf9f7,0xfdfdfb,0xffffff][Math.floor(rand()*4)];
    part.box(ceramic,[(i+.5)*dx-w/2,kick+(j+.5)*dy,d/2-.008],[dx-.0014,dy-.0015,.016],undefined,tint);
  }
  function pipe(id,offset,bottom,r) {
    const fixture=plan.units.find(part=>part.id==='emporter-'+id);
    const x=fixture.u-u+offset,z=d/2+r+.003;
    const supply=part.part('emporter-arrivee-'+id);
    supply.rod(m.trim,[x,bottom,z],[x,h,z],r);
    for(const y of [bottom+.032,h-.056])supply.put(cylinder,m.etched,[x,y,z],[r+.003,.018,r+.003]);
  }
  pipe('plonge',.201,1.809,.012);
  pipe('plancha',-.011,1.118,.009);
  pipe('presse-agrumes',.211,1.827,.012);
  const wash=plan.units.find(s=>s.id==='emporter-plonge');
  // Soft contact on the tiles, cast slightly to the right by each dispenser.
  for(const [x,y,w,h] of [[.099,1.397,.26,.419],[.438,1.426,.354,.504],[-.476,1.128,.274,.273]]) {
    part.put(plane,m.shade,[wash.u-u+x,y,d/2+.001],[w,h,1]);
  }
}

import { pet, skin } from './shapes.js';

// A rolled foot, lightly flared side, overhanging seal and an inset lid.
// The footprint includes the widest flange. Local y=0 is the supporting face.
export function tray(g,w,d,h,r,base,color=0x1b1920,kind=skin.black) {
  const {loft,coarse}=g;
  const n=r<0 ? 7 : 3;
  loft(0,0,0,w,d,r,coarse ? [[0,.825,.66],[base,.98],[base,.89,.67]] :
    [[0,.80,.52],[1,.846,.72],[base-3,.936,.84],[base-2,.989,1.2],
      [base,1,1.02],[base+.4,.954,.9],[base-1,.923,.6],[3,.796,.46]],
    color,kind,n);
  if (h) cover(g,w,d,h,r,base+.4);
}

export function cover(g,w,d,h,r,base=0,film=false) {
  const n=r<0 ? 7 : 3;
  const wall=film?pet.film:pet.wall;
  g.loft(0,base,0,w,d,r,[[0,.998],[1.4,.999],[2.4,.957]],0xffffff,pet.edge,n,0);
  g.loft(0,0,0,w,d,r,g.coarse ? [[base+2.4,.957],[h,.855]] :
    [[base+2.4,.957],[base+4.2,.955],[h-3,.912],[h-1,.89],[h,.866]],0xffffff,wall,n,2);
  if (!g.coarse) g.loft(0,h-.75,0,w,d,r,[[0,.881],[.7,.871],[.72,.842]],0xffffff,pet.edge,n,0);
}

export function clearPack(g,w,d,h,r) {
  g.loft(0,0,0,w,d,r,[[0,.82],[1,.87],[h*.69,.948],[h*.72,.99]],0xffffff,pet.wall,r<0?6:3,1);
  cover(g,w,d,h,r,h*.72);
}

export function band(g,print,x,w,d,h,front=0) {
  const r=d/2;
  g.label(print,x,h,-d*.092,w,d*.655);
  g.patch([[x-w/2,h,r*.89],[x+w/2,h,r*.89],[x+w/2,h,d*.235],[x-w/2,h,d*.235]],0xeee4cc);
  g.patch([[x-w/2,h*.73,r+front],[x+w/2,h*.73,r+front],[x+w/2,h,r*.89],[x-w/2,h,r*.89]],0xf8eed4);
  g.face(print,x,2,r+front,w,h*.73-2);
}

// A single sticker folds from the horizontal seal around the front rim.
export function seal(g, x, w, d, lip, h, print='ticket') {
  const z=d/2+.11, front=z*.86;
  const a=x-w/2, b=x+w/2;
  g.label(print,x,h,front-14,w,28);
  g.patch([[a,lip,z],[b,lip,z],[b,h,front],[a,h,front]],0xf6efdc);
  g.patch([[a,4,z*.84],[b,4,z*.84],[b,lip,z],[a,lip,z]],0xffffff,skin.label,print);
}

// Irregular little shavings and crumbs visible through the PET.
export function flecks(g,x,y,z,w,d,count,colors,length=4.5,spread=1) {
  if(g.coarse)return;
  for(let i=0;i<count;i++) {
    const a=g.rng()*Math.PI*2;
    const t=Math.sqrt(g.rng())*.48;
    const span=length*(.65+g.rng()*.58);
    const cx=x+Math.cos(a)*w*t, cz=z+Math.sin(a)*d*t;
    const b=g.rng()*Math.PI, dx=Math.cos(b)*span*.5, dz=Math.sin(b)*span*.5;
    const cy=y+spread*g.rng();
    const color=colors[Math.floor(g.rng()*colors.length)];
    g.patch([[cx-dx,cy,cz-dz],[cx+dz*.38,cy+.82,cz-dx*.38],
      [cx+dx,cy,cz+dz],[cx-dz*.44,cy+.13,cz+dx*.44]],color,skin.food);
  }
}

import { Quaternion, Vector3 } from 'three';
import { skin, pet, tau } from './shapes.js';
import { flecks, tray } from './packing.js';

const browning=[0xef9935,0xdc7427,0xc96a1d];
const wingBrown=[0xbb5b1c,0xb24d16,0xa74a18];
const up=new Vector3(0,1,0);

// A tapered, slightly curved cut, defined by cross sections along a bone.
// Radial variation breaks the silhouette as well as the surface highlights.
function meat(g,from,to,diameter,rows,color,kind=skin.roast,bend=0,n=5) {
  const axis=new Vector3(...to).sub(new Vector3(...from)), length=axis.length();
  const q=new Quaternion().setFromUnitVectors(up,axis.normalize());
  const rings=rows.map(([t,r,tone=1])=>[t*length,r,tone,r*.96,bend*Math.sin(t*Math.PI)]);
  g.at(from,q,()=>g.loft(0,0,0,diameter,diameter,-1,rings,color,kind,n,3,
    (x,y,z,a,i)=>{
      const k=1+.023*Math.sin(4*a+y*.17)+.012*Math.sin(7*a-i*1.54);
      return [x*k,y,z*k,.94+.06*Math.sin(5*a+y*.16)];
    }));
}

const drumProfile=[[0,.15,.42],[.055,.61,.86],[.145,.934,.86],[.26,1,1.21],
  [.42,.87,1.02],[.58,.66,.94],[.78,.403,1.05],[.851,.347,.69],
  [.91,.402,.73],[.96,.38,.79],[1,.24,.61]];
const folded=[[0,.27,.57],[.13,.79,.84],[.38,1,1.02],[.62,.85,1.09],[.84,.55,.86],[1,.17,.69]];

export function drum(g,from,to,size,color,curve) {
  meat(g,from,to,size,drumProfile,color,skin.roast,curve,6);
  const tip=new Vector3(...to);
  const direction=tip.clone().sub(new Vector3(...from)).normalize();
  const end=tip.clone().addScaledVector(direction,3);
  g.bead(...end.toArray(),size*.24,size*.26,size*.25,0x8f421b,skin.roast,4);
  g.bead(end.x+size*.086,end.y+size*.036,end.z,size*.18,size*.21,size*.184,0xf8d69a,skin.cut,3);
}

function wing(g,side,tone) {
  const a=[side*45,74,-51], b=[side*79,55,-49];
  const c=[side*74,66,8];
  meat(g,a,b,33,folded,tone,skin.roast,side*2);
  meat(g,b,c,23,folded,tone,skin.roast,side*5);
  meat(g,c,[side*56,48,-21],15,folded,0x9a4419,skin.roast,side*2);
}

export function bird(g,variant,half=false) {
  const color=browning[variant], deep=wingBrown[variant];
  const rings=[[0,.52,.51],[8,.76,.65],[23,.919,.86],[45,1,1],[61,.998,1.02],[81,.894,1.16],
    [97,.735,1.18],[106,.552,1.09],[111,.39,1.11],[115,.221,1.02],[116,.12,.8]];
  // The paired breast muscles meet in a shallow groove, broad at the
  // neck. Flatten one face at the joint for a roast cut down the middle.
  g.loft(0,10,-9,129,147,-1,rings,color,skin.roast,10,3,(x,y,z,a)=>{
    const neck=1-.107*z/72;
    const ripple=1+.029*Math.sin(a*3+variant)+.018*Math.sin(a*7+y*.074);
    const groove=5.5*Math.exp(-x*x/29)*(y/116)**2;
    const ridge=1.7*Math.sin(a*2+y*.12)*(y/116);
    return [(half&&x<0?x*.046:x)*neck*ripple,y-groove+ridge,z*ripple-y*.096,
      1-.16*Math.exp(-x*x/41)+.083*Math.sin(3*a+y*.073)];
  });
  if(!half){
    g.bead(0,38,45,48,32,23,0x6c3211,skin.roast,5);
    g.bead(0,69,53,48,32,27,color,skin.roast,5);
  }
  for(const side of half?[1]:[-1,1]){
    const delta=Math.sin(variant*3.4+side);
    g.at([side*54,49,26],[.2,side*.27,-.22*side],()=>{
      g.bead(0,0,0,67,74,89,color,skin.roast,7,
        (x,y,z,a)=>[x*(1+.065*Math.cos(a*3)),y,z*(1+.046*Math.sin(a*4))]);
    });
    drum(g,[side*68,47,38],[side*(18+delta*3),84+delta*6,76+delta*5],48,deep,side*3);
    wing(g,side,deep);
  }
  if(half){
    // Uneven planes of pale breast meat, three lobes and a torn opening
    // over the ribs, all inside the browned cut edge.
    g.at([-.5,65,-12],[0,0,Math.PI/2],()=>{
      const edge=(x,y,z,a)=>{
        const r=1+.073*Math.sin(3*a+.7)+.031*Math.cos(8*a)+.025*Math.sin(14*a);
        return [x*r,y+1.23*Math.sin(a*4),z*r,(.91+.084*Math.cos(2*a))];
      };
      g.loft(0,0,0,100,129,-1,[[0,1,.65],[3,.93,.98],[4,.88,1.03]],0xdb8b4d,skin.roast,10,2,edge);
      g.loft(7,3,-18,70,79,-1,[[0,1,.64],[2,.96],[4,.86]],0xffe1b6,skin.cut,9,2,edge);
      g.loft(-28,3,-11,20,64,-1,[[0,1],[3,.91],[6,.66]],0xe9b782,skin.cut,6,2,edge);
      g.loft(3,4,19,56,47,-1,[[0,1],[2,.95,.73],[4,.77,.63]],0x944b2c,skin.roast,8,2,edge);
      g.loft(-2,9,25,35,38,-1,[[0,1],[1,.88,.49]],0x60301b,skin.cut,6,2,edge);
      for(let i=0;i<7;i++){
        const z=3+i*5.44;
        const y=9+1.6*Math.cos(i);
        meat(g,[-24+i*2,y,z+4],[8-i*.67,y+2,z-5],3.9,folded,0xfbe6c0,skin.cut,-5,3);
      }
      for(let i=0;i<11;i++){
        const z=-33+2*i;
        meat(g,[20-i*.44,7,z-4],[-11,7.95,z+5],1.5,folded,i%2?0xedc49d:0xfbe2b4,skin.cut,1.1,2);
      }
    });
  }
}

function steak(g,variant) {
  for(const side of [-1,1]){
    g.at([0,28,side*39],[0,side*.147+.051*Math.cos(variant+side),0],()=>{
      const tone=variant===1?0xf5b453:0xe8973f;
      g.loft(0,0,0,138,70,-1,[[-19,.63,.52],[-15,.918,.7],[-7,1,.91],[5,.977,1],[13,.86,1.09],
        [19,.64,1.03],[22,.38,1.02],[23,.13]],tone,skin.grill,8,3,(x,y,z,a)=>{
        const s=1+.053*Math.sin(a*3+.1*y)+.029*Math.cos(8*a+variant);
        return [x*s, y*(.827-side*.0038*x),z*s*(.85+.0053*x*side),1+.19*Math.cos(a*4)];
      });
    });
  }
}

function links(g,variant) {
  for(let i=0;i<3;i++){
    const cx=i===1?-3:0;
    const cz=(i-1)*44;
    const rows=[[0,.18,.62],[.016,.67,.84],[.05,.936,.92]];
    for(let j=1;j<18;j++){
      const t=.055+j*.0492;
      rows.push([t,.992+.024*Math.sin(j*2.1),1.05+.1*Math.sin(j*1.7)]);
    }
    rows.push([.95,.955],[.982,.68,.85],[1,.22,.63]);
    const tone=i===variant?0xd97832:0xbd5922;
    g.at([cx-77,29,cz-4],[0,0,-Math.PI/2],()=>{
      g.loft(0,0,0,38,38,-1,rows.map(([t,r,v])=>[154*t,r,v,r,0,10*Math.sin(t*Math.PI)]),tone,skin.sausage,5);
    });
    for(const dir of [-1,1])g.bead(cx+dir*79,29,cz-4,7,9,8,0x86380e,skin.roast,3);
    // Small diagonal splits in the skin and mustard on one link.
    if(!g.coarse)for(let j=0;j<5;j++){
      const x=-49+j*25,z=cz-4+10*Math.sin((x+77)/154*Math.PI);
      g.rod([x-4,46,z-7],[x+3,47,z+5],1.8,0x773015,skin.cut,2);
    }
    if(i===1)for(let j=0;j<24;j++){
      const p=k=>[cx-63+5.2*k,47.6-1.35*Math.sin(k*1.38)**2,cz-4+10*Math.sin((k+2)*.112)+7*Math.sin(k*1.38)];
      g.rod(p(j),p(j+1),3.93,0xf9b82c,skin.wet,2);
      g.bead(...p(j),3.93,3.9,3.93,0xf9b82c,skin.wet,2);
    }
  }
}

// Closed black oval and oblong trays. The dome has a separate snap lip,
// shallow ribs and a flat spot to take a single small ticket.
const packs={
  entier:[279,258,157,65,38], demi:[218,246,146,47,35], cuisse:[211,193,105,46,31],
  steak:[209,191,82,42,27], moutarde:[211,191,79,40,27],
};

function plating(g,type,variant) {
  if(type==='entier') {
    g.at([0,0,0],[.039,[.603,-.779,1.066][variant],.012],()=>bird(g,variant));
  } else if(type==='demi') {
    g.at([0,0,0],[.04,[.62,.48,.77][variant],-.231,'YXZ'],()=>g.at([-29,-64,0],[0,0,0],()=>bird(g,variant,true)),[.974,.905,.992]);
  } else if(type==='cuisse') {
    for (const s of [-1,1]){
      const tone=browning[(variant+(s+1)/2)%3];
      drum(g,[s*(-75+variant*3),35,s*(25+variant*3)],[s*67,44+variant*3,s*(53-variant*5)],62,tone,4*s);
    }
  } else if(type==='steak')steak(g,variant);
  else links(g,variant);
}

// Rest the lowest actual vertex on the floor of the tray. Centre the
// silhouette after posing the chicken, before placing the film and garnish.
function plate(g,type,variant) {
  const [w,d,h,corner,base]=packs[type];
  const trayColor=variant===1?0x27232a:0x19171a;
  tray(g,w,d,0,corner,base,trayColor);
  g.slab(0,3.05,0,w*.78,1.55,d*.78,corner*.75,0x371f12,skin.wet);
  const p=g.solid.xyz, index=p.length;
  plating(g,type,variant);
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,y0=Infinity;
  for(let i=index;i<p.length;i+=3){
    x0=Math.min(x0,p[i]); x1=Math.max(x1,p[i]);
    y0=Math.min(y0,p[i+1]);
    z0=Math.min(z0,p[i+2]); z1=Math.max(z1,p[i+2]);
  }
  for(let i=index;i<p.length;i+=3){
    p[i]-=(x0+x1)/2; p[i+1]+=.00455-y0; p[i+2]-=(z0+z1)/2;
  }
  if(type==='entier'||type==='demi') {
    // Loose roasted wedges in the remaining corners, with a little skin
    // and herbs. Leave a gap between them and the raised plastic edge.
    const total=type==='entier'?6:3;
    for(let i=0;i<total;i++){
      const a=(i%3-1)*.38, side=i<3?-1:1;
      const x=type==='entier'?90*side*Math.cos(a):(i-1)*31-18;
      const z=type==='entier'?Math.sin(a)*120:79+g.rng()*3;
      g.at([x,6.20,z],[.04,g.rng()*.24,.053],()=>{
        const potato=(x,y,z,a)=>[x*(1+.108*Math.sin(3*a)),y,z,1+.23*Math.cos(2*a)];
        g.loft(0,0,0,28,32,-1,[[0,.77],[12,1],[19,.88],[23,.53,.87,.85,-4,1]],
          i%2?0xffc340:0xe69929,skin.toast,4,3,potato);
        flecks(g,-3,24,0,12,16,7,[0xa2531b,0x457232,0x804516],2.16,.24);
      });
    }
  }
  if(!g.coarse) {
    const x=(variant===1?-1:1)*w*.155, z=.303*d;
    g.at([x,5.4,z],[0,.254*(variant-1),0],()=>{
      g.rod([-26,0,0],[24,2.5,0],1.15,0x75652c);
      for(let i=0;i<14;i++)for(const s of [-1,1]){
        const a=i*.13;
        const end=[-10+i*3.2,3.65+a,10*s*Math.sin(.55+a)];
        g.rod([-25+i*3.3,a,0],end,2.54,i%2?0x8fbc49:0x436528,skin.wet,2);
      }
    });
  }
  const domed=h>110;
  const loft=[[base+.5,.993],[base+4,1],[base+7,.953],[base+12,.95],
    [h*.77,.851],[h-12,.803],[h-4,.727],[h,.61]];
  g.loft(0,0,0,w,d,corner,loft,0xffffff,pet.lid,5,2);
  g.loft(0,0,0,w,d,corner,[[base+.4,1],[base+3,1],[base+4.7,.989]],0xffffff,pet.edge,5,0);
  if(!g.coarse){
    g.loft(0,0,0,w,d,corner,[[h-1,.641],[h+.06,.614],[h,.599]],0xffffff,pet.edge,5,0);
    for(const s of [-1,1])for(let i=-4;i<=4;i++){
      if(Math.abs(i)>2&&!domed)continue;
      const z=i*d*.047;
      g.rod([s*w*.476,base+10,z],[s*w*.428,h*.77,z],1,0xffffff,pet.edge,2);
    }
  }
  const direction=variant===1?-1:1;
  g.label('ticket',w*.14*direction,h+.21,d*.211,50,24,-.035*direction);
  g.label('manor',-w*.18*direction,h+.18,d*.194,25,25,.061);
}

export const hotTypes = Object.keys(packs);
export function roast(g,type,variant) {
  plate(g,type,variant);
}

// Each half of the deck has two large or three smaller front places.
// Rear stock varies independently: the glass and punched metal remain visible.
export function hotStock() {
  const items=[];
  function group(tier,side,type,rows) {
    const [w,d]=packs[type];
    const places=w>230?2:3;
    for(const [row,list] of rows.entries()) for(const i of list) {
      const index=items.length;
      const variant=(i+row*2+tier+(side>0?1:0))%3;
      const pitch=places===2?.324:.227;
      const x=side*.353+(i-(places-1)/2)*pitch;
      const yaw=(places===2?.083:.037)*Math.cos(index*2.49);
      const depth=d*.0005+.034+row*(d*.001+.033)+.007*Math.sin(index*4.97);
      items.push({index,tier,x,depth,type,variant,yaw,tilt:0,count:1,tone:.927+.071*Math.sin(index*4)**2});
    }
  }
  const three=[0,1,2],two=[0,1];
  group(0,-1,'entier',[two,two]); group(0,1,'entier',[two,[0]]);
  group(1,-1,'demi',[three,[0,2]]); group(1,1,'cuisse',[three,two]);
  group(2,-1,'cuisse',[three,three]); group(2,1,'steak',[three,[1,2]]);
  group(3,-1,'steak',[three,two]); group(3,1,'moutarde',[three,three]);
  group(4,-1,'entier',[two,[1]]); group(4,1,'entier',[two,two]);
  return items;
}

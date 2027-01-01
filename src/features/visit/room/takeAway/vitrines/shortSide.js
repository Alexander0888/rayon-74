import { kraftBowl, ribbon, snapLid, ticket } from '../../saladBowls/packGeometry.js';
import { bowlSize } from '../../saladBowls/dimensions.js';
import { flecks, seal, tray } from './packing.js';
import { pet, skin, tau } from './shapes.js';

// The green pasta bowl has the same double foot and lid seats as the
// closed kraft packs in the long case. No editable ingredients are built.
const kraft=kraftBowl(), lid=snapLid(), sealStrip=ribbon(), paper=ticket(false);
export function seatPitch(type) {
  return type==='pesto'?bowlSize.stackStep:undefined;
}

function pesto(g) {
  if(g.coarse) {
    g.loft(0,0,0,181,181,-1,[[0,.896,.57],[44,.952],[49,1],[50,.948],[8,.873,.42]],0xbb8b58,skin.paper,7);
    g.loft(0,0,0,186,186,-1,[[39,1],[50,.98],[51,.92]],0xffffff,pet.wall,7,2);
    g.loft(0,0,0,146,146,-1,[[51,1],[58.6,.96],[58.6,.91],[51,.86]],0xffffff,pet.edge,5,0);
    g.wrap('sleeve',0,2,0,82,86,40,.689,0,8);
    g.label('band',0,51.32,0,184,15);
  } else {
    g.copy(kraft,skin.paper,null,0xbb8b58);
    g.copy(lid,pet.wall);
    g.copy(paper,skin.label,'sleeve');
    g.at([0,0,0],[0,Math.PI/2,0],()=>g.copy(sealStrip,skin.label,'band'));
  }
  g.label('manor',57,51.56,0,34,34);
  g.loft(0,8.42,0,156,156,-1,[[0,1,.51],[12,1.01,.69],[22,.985]],0xb6ab63,skin.food,6);
  for(let i=0;i<44;i++){
    const a=i*2.39, r=Math.sqrt(i)*9.74;
    const x=r*Math.cos(a),z=r*Math.sin(a);
    g.at([x,31+g.rng()*3,z],[.16*g.rng(),a+.62*Math.sin(i),1.48],()=>{
      g.loft(0,-12,0,13,13,-1,[[0,1],[25,1],[25,.68,.72],[22,.66,.23]],
        [0xaeaf50,0xe2d683,0x91983b,0xd2cb6c][i%4],skin.wet,2);
      if(!g.coarse)for(let k=0;k<4;k++){
        const xx=6*Math.sin(k*1.57),zz=6*Math.cos(k*1.57);
        g.rod([xx,-10,zz],[xx,11,zz],1.2,0xebd880,skin.food,1);
      }
    });
  }
  for (const [x,z,yaw] of [[-41,14,-.27],[17,-39,.34],[26,28,.17]]){
    g.at([x,38,z],[.176,yaw,.35],()=>{
      g.bead(0,0,0,31,13,24,0xef3231,skin.wet,4);
      g.bead(0,5,0,25,2,18,0xfe624a,skin.wet,3);
      flecks(g,0,6,0,17,13,11,[0xfcb973,0xe92a27],2);
    });
  }
  flecks(g,0,39,0,126,122,67,[0x42812c,0xd2d965,0xf4db73],4);
}

function takeawayCup(g,type) {
  const tall=type==='tall'||type==='bisque', orange=type==='bisque'||type==='orangeCup';
  const w=tall?97:108, h=tall?122:55;
  const mushroom=type==='mushroom';
  const kraft=tall?0xc7a16b:0xbd955f;
  g.loft(0,0,0,w,w,-1,[[0,.74,.47],[1.3,.796,.86],[4,.795,.94],[h-13,.929,.98],
    [h-9,.938,1],[h-8,.968,1.29],[h-6,.956,1.13],[h-6,.902],[h-12,.889,.82]],kraft,skin.paper,7);
  const c=orange?0xef9727:mushroom?0xddc797:type==='tall'?0xe8c08a:0x805732;
  g.loft(0,h-12,0,w*.89,w*.89,-1,[[0,1],[3.8,.99,1.14]],c,skin.wet,6,2);
  if(!tall) {
    for(let i=0;i<11;i++){
      const a=i*2.4,r=10*Math.sqrt(i);
      g.at([Math.cos(a)*r,h-8.5,Math.sin(a)*r],[0,a+.17,0],()=>{
        if(mushroom) {
          g.bead(0,0,-4,24,5,14,0xe6d8ba,skin.food,3);
          g.slab(0,-2,4,8,4,15,3,0xb79d72);
          g.bead(-7,1,-1,9,2,6,0x5a4839,skin.food,2);
        } else g.bead(0,0,0,19,6,14,i%3===0?(orange?0xf8bf57:0x613b2d):c,skin.wet,3);
      });
    }
  }
  flecks(g,0,h-6,0,w*.77,w*.77,tall?64:93,[c,0xe6b673,orange?0xe98928:0xc49867],4);
  g.loft(0,h-11,0,w,w,-1,[[0,.966],[3,1],[7,.995],[9,.985],[11,.956],[11,.897],[9.3,.86]],
    0xffffff,pet.wall,9,2);
  g.loft(0,h-11,0,w,w,-1,[[0,.985],[1,1],[2,.995]],0xffffff,pet.edge,9,0);
  const r=w*.5;
  g.wrap(tall?'sleeve':'ticket',0,3,0,r*.807,r*.938,h-15,tall?1.30:1.03,0,11);
  if(tall||!mushroom&&!orange){
    g.at([0,0,0],[0,tall?.072:-.19,0],()=>{
      g.label('band',0,h-.82,0,w*.928,14);
      for(const sign of [-1,1]){
        const p=(k,z)=>[k*sign*r,h,z];
        g.patch([p(.91,7),p(.91,-7),p(1,-7),p(1,7)],0xb1c657);
        g.patch([[sign*r*.908,h-36,7],[sign*r*.908,h-36,-7],p(1,-7),p(1,7)],0xacc14b);
      }
      g.label('manor',0,h-.51,0,27,27);
    });
  }
}

function carpaccio(g) {
  tray(g,166,170,37,9,17);
  for(let j=0;j<10;j++){
    const row=Math.floor(j/5),x=(j%5-2)*25;
    const z=row?31:-33;
    if(row&&j>=8)continue;
    g.at([x,12.9,z],[0,.017*Math.sin(j*6),0],()=>{
      // Thin slices, loosely rolled. Leave the cut end open so both the
      // darker spiral and the pale edge are visible from the aisle.
      const steps=g.coarse?12:29, along=g.coarse?3:8;
      const point=(i,k)=>{
        const u=i/steps, a=u*9.12-1.17,t=k/along;
        const r=3.9+6.3*u+.57*Math.cos(t*13+i*.24);
        const edge=Math.abs(2*t-1)**6;
        return [1.26*r*Math.cos(a)+.8*Math.sin(t*7),.89*r*Math.sin(a)+Math.sin(8*t+a)+edge*.85*Math.sin(i*1.31),
          (t-.5)*62+edge*1.8*Math.cos(i*1.34)];
      };
      for(let i=0;i<steps;i++)for(let k=0;k<along;k++){
        const pink=i%9===1?0xf994a1:j%3===1?0xd85467:0xdf667a;
        g.patch([point(i,k),point(i+1,k),point(i+1,k+1),point(i,k+1)],pink,skin.wet);
      }
      if(!g.coarse)for(let i=0;i<steps;i++){
        g.rod(point(i,along),point(i+1,along),.66,0xffa3a7,skin.food,1);
      }
    });
  }
  g.slab(44,3,37,47,19,47,-1,0xf6eecf);
  g.loft(44,21,37,50,50,-1,[[0,1],[3,1],[5,.94]],0xffffff,pet.edge,5,2);
  seal(g,-8,55,170,17,37.25);
}

function croquettes(g) {
  tray(g,169,118,54,17,17);
  for(let i=0;i<4;i++)g.at([(i-1.5)*34,24,0],[.038,.024*Math.sin(i),0],()=>{
    g.bead(0,0,0,33,36,89,i%2?0xb2602f:0xc67b38,skin.toast,4);
    flecks(g,0,16,0,24,63,41,[0xeea655,0x804c31,0xd68f48],2.8);
  });
  seal(g,6,47,118,18,54.26);
  g.label('band',0,54.26,-18,147,14);
  g.label('manor',54,54.41,-18,31,31);
}

export const shortSide={ pesto, tall:takeawayCup, bisque:takeawayCup, mushroom:takeawayCup,
  orangeCup:takeawayCup, terrine:takeawayCup, carpaccio, croquettes };

export function shortRun(stack) {
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    stack('pesto',0,.119+i*.198,.118+j*.199+.004*Math.cos(i+2*j),
      j>0||i===2?2:1,.82*Math.cos(i*3+j*5));
    if(j<2)stack('pesto',1,.119+i*.198,.504+j*.201+.003*Math.sin(i+j),j===1?2:1,.91*Math.cos(i+3*j));
  }
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    stack('croquettes',0,.913+i*.187,.084+j*.14+.004*Math.cos(i+j),
      j===1?2:1,.057*Math.sin(i+j));
    if(i<3||j===0)stack('carpaccio',1,.907+i*.185,.497+j*.186+.004*Math.cos(6*i+j),
      j===1&&i%2?2:1,.043*Math.sin(i*5+j));
  }
  for(const tier of [2,3]) {
    const front=tier===2?.559:.683;
    for(let i=0;i<(tier===2?11:10);i++)for(let j=0;j<(tier===2?3:2);j++){
      if(j===2&&i%3===2||j===1&&i%7===3)continue;
      stack(i%4===2?'bisque':'tall',tier,.08+i*.105,
        front+j*.107+.0036*Math.sin(i*3+j),1,.41*Math.sin(i+j*3.3));
    }
  }
  for(const [x,d] of [[1.287,.573],[1.42,.594],[1.301,.707]])stack('orangeCup',2,x,d,1,.28*Math.cos(x*40));
}

export function leftCorner(stack) {
  for(let i=0;i<7;i++){
    stack(i<3?'mushroom':'terrine',0,.145+i*.122,.082+.006*Math.sin(i*8),1,.68*Math.cos(i*2));
    if(i!==2&&i!==6)stack(i<3?'mushroom':'terrine',0,.167+i*.121,.209+.008*Math.cos(i),1,-.9*Math.sin(i));
  }
  for(let i=0;i<4;i++)stack('orangeCup',2,.327+i*.122,.574+.008*Math.cos(i),1,.57*Math.cos(i+3));
  for(let i=0;i<3;i++)stack('orangeCup',2,.389+i*.121,.704+.006*Math.sin(i),1,-.6*Math.sin(i+1));
}

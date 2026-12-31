import { potMould } from '../salads/pots.js';
import { skin, pet, tau } from './shapes.js';
import { flecks, tray, seal } from './packing.js';

// Reuse the 120 mm mould, label path and tamper strip of the low pots.
// Only the geometry crosses the boundary. There is no salad record or editor.
const pot = potMould({height:.071,support:'pot'}, geometry=>geometry);

export function roundPot(g,fill,{width=120,height=71,tape=true,angle=0,print='ticket'}={}) {
  g.at([0,0,0],[0,0,0],()=>{
    if(g.coarse) {
      g.loft(0,0,0,120,120,-1,[[0,.804],[60,.966],[64,1],[71,.941]],0xffffff,pet.wall,4);
      g.wrap(print,0,3,0,50.5,57.5,57,1.04,0,8);
    } else {
      g.copy(pot.plastic,pet.wall);
      g.copy(pot.label,skin.label,print);
    }
    if(tape) g.at([0,0,0],[0,angle,0],()=>{
      if(g.coarse)g.label('band',0,67.94,0,117,15);
      else g.copy(pot.strip,skin.label,'band');
      g.label('manor',0,68.15,0,32,32);
    });
    fill();
  },[width/120,height/71,width/120]);
}

function fruit(g,type) {
  const {rng,coarse}=g;
  const kiwi=type==='kiwi', berry=type==='strawberry', citrus=type==='citrus';
  roundPot(g,()=>{
    const colors=kiwi?[0xd3dd65,0x92bc3d,0x96c546,0xbcdc6a]:
      berry?[0xcd262e,0xef4744,0xee242a,0xcb1425]:
      citrus?[0xffb121,0xf79c16,0xffc543,0xf7ac1d]:[0xffdd78,0xffce43,0xffef99,0xf3be41];
    for(let layer=0;layer<2;layer++)for(let i=0;i<11;i++){
      const angle=i*2.4+layer*1.267;
      const r=Math.sqrt(i+.36)*11.58;
      const color=colors[(i+layer)%4];
      const pos=[r*Math.cos(angle),16+layer*27+rng()*3,r*Math.sin(angle)];
      const turn=rng()*tau;
      g.at(pos,[.11*Math.cos(angle),turn,.19*Math.sin(turn)],()=>{
        if (berry) {
          g.loft(0,0,0,25,34,-1,[[-10,.44,.52],[-4,.87,.85],[6,1],[9,.88,1.15]],
            color,skin.wet,4,3,(x,y,z)=>[x*(1+z*.024),y,z]);
          g.loft(0,9,0,18,27,-1,[[0,1],[.4,.95]],0xff8270,skin.wet,3,2,(x,y,z)=>[x*(1+z*.026),y,z]);
          g.bead(0,9.6,2,7,1.3,17,0xffcbba,skin.food,2);
          if(!coarse)for(let j=0;j<7;j++){
            const t=j/7*tau;
            g.bead(10*Math.cos(t)*(1+.29*Math.sin(t)),9.3,13*Math.sin(t),1.3,.95,1.9,0xffb77b,skin.food,1);
          }
        } else if(citrus) {
          const crescent=(x,y,z)=>[x,y-5*(x/18)**2,z+6*(x/18)**2];
          g.bead(0,0,0,37,23,19,color,skin.wet,4,crescent);
          if(!coarse)for(let j=-4;j<=4;j++){
            const z=j*j*.22,y=11.6-.45*j*j;
            g.rod([j*3.4,y-3,z-6],[j*3.4,y,z+3],1.06,0xffde8c,skin.wet,1);
          }
        } else {
          g.slab(0,-12,0,kiwi?24:26,24,kiwi?27:24,kiwi?7:3,color,skin.wet,.14);
          if(kiwi) {
            g.bead(0,12,0,10,1.3,15,0xf2f6bb);
            if(!coarse)for(let j=0;j<9;j++){
              const a=j*tau/9;
              g.bead(7*Math.sin(a),12.45,9*Math.cos(a),1.6,1.1,2.7,0x3c3922,skin.food,1);
            }
          } else flecks(g,0,12,0,18,20,10,[0xffcd54,0xfff09e],3,.07);
        }
      });
    }
  },{tape:!berry&&!kiwi,angle:-.26,print:type});
}

function cream(g,type) {
  const red=type==='coulis'||type==='framboise', dark=type==='cacao';
  const large=type==='framboise'||type==='vanille';
  roundPot(g,()=>{
    const filling=type==='framboise'?0xf1acaa:0xffedc1;
    g.loft(0,2,0,109,109,-1,[[0,.87,.7],[12,.905,.86],[47,.994],[53,1]],filling,skin.food,6);
    if(!large) {
      const edge=red?0xe72342:dark?0x543024:0xd2a45d;
      g.loft(0,54,0,109,109,-1,[[0,1,.79],[red?8:3,1]],edge,skin.wet,6);
      flecks(g,0,red?62:57,0,103,103,134,[edge,red?0xc71535:0xa76322,red?0xe63746:0xc99451],7,1);
    } else {
      flecks(g,0,55,0,104,104,284,[filling,red?0xc67678:0xd59e53,0xffebce],5.6,2);
      if(red) {
        for(let i=0;i<18;i++){
          const t=i*tau/9,r=i<9?8:5;
          g.bead(-9+r*Math.cos(t),i<9?56:60,-22+r*Math.sin(t),6,7,6,i%2?0xb11f3b:0xd53548,skin.wet,2);
        }
      }else g.bead(9,57,18,16,8,14,0x452d22,skin.wet,3);
    }
  },{width:large?131:82,height:large?63:69,angle:dark?.34:-.53,print:type==='crumble'?'pomme':'sweet'});
}

function rolls(g) {
  tray(g,160,128,41,21,26);
  for(const z of [-25,25])g.at([0,20,z],[0,.06,Math.PI/2],()=>{
    g.loft(0,-58,0,32,31,-1,[[0,.74,.61],[5,1],[86,1.04],[113,.96],[116,.80]],0xf0d39b,skin.food,4);
    for(let i=0;i<4;i++)g.loft(0,-48+i*28,0,32,31,-1,[[0,1],[2,1.04],[6,1.02]],0xe7b679,skin.food,4,0);
  });
  seal(g,24,51,128,26,41.3);
}

export const desserts = {
  kiwi:fruit, pineapple:fruit, citrus:fruit, strawberry:fruit, rolls,
  coulis:cream, cacao:cream, crumble:cream, framboise:cream, vanille:cream,
};

export function sweets(stack) {
  for(let i=0;i<4;i++) {
    stack('chicken',0,4.719,.102+i*.147,1,.058*Math.sin(1+i));
    stack('rolls',1,4.483,.478+i*.14,i%2===0?2:1,.042*Math.cos(i));
  }
  stack('beef',0,4.898,.142,1,1.42);
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
    if(i===2&&j===3)continue;
    stack(i<2&&j!==2?'framboise':'vanille',0,5.054+i*.144,.101+j*.145+.009*Math.cos(i+j),
      j===0&&i===0||j===3?1:2,Math.cos(3*i+2*j)*.71);
  }
  stack('noodles',2,4.552,.596,1,.141);
  stack('rolls',2,4.746,.588,1,.035);
  stack('rolls',2,4.746,.747,2,-.036);
  for(let i=0;i<9;i++)for(let j=0;j<3;j++) {
    const x=4.652+i*.133;
    if((i===3&&j===2)||(i===6&&j===2)||(i===8&&j===2))continue;
    const type=i<3?'kiwi':i<5?'pineapple':i<7?'citrus':'strawberry';
    stack(type,1,x,.477+j*.135+.006*Math.cos(2*i+j),i===8||i===3&&j===0?1:2,.39*Math.cos(i*3+j));
    if(i>=2 && j<2 && !(j===0&&i===5) && !(i===8&&j===1))stack(i%3===0?'citrus':'pineapple',2,x,.575+j*.138+.006*Math.sin(i*2+j),
      i===7&&j===0?1:2,.31*Math.cos(i+j));
  }
  for(let i=0;i<10;i++)for(let j=0;j<3;j++) {
    if(j===2&&i%4===1 || j===1&&i===9)continue;
    stack(i<7?(i%3?'crumble':'cacao'):'coulis',3,4.881+i*.091,.673+j*.09+.003*Math.sin(i+j*5),
      1,.251*Math.sin(1+i*5+j));
  }
}

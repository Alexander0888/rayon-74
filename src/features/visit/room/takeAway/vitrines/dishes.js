import { clearPack, cover, flecks, seal, tray } from './packing.js';
import { skin, tau } from './shapes.js';

function shells(g) {
  const foil=0xc7c2b5;
  g.loft(0,0,0,173,173,-1,[[0,.84,.46],[15,.907,.74],[19,.987],[21,1,1.5],[22,.965],[18,.86,.74]],foil,skin.foil,9);
  if(!g.coarse) for(let j=0;j<80;j++){
    const a=tau*j/80;
    g.rod([72*Math.cos(a),1,72*Math.sin(a)],[82*Math.cos(a),18,82*Math.sin(a)],1.26,foil,skin.foil,1);
  }
  for(let i=0;i<12;i++) {
    const a=i<9?i*tau/9:i*tau/3+.27;
    const r=i<9?55:20;
    const x=r*Math.cos(a),z=r*Math.sin(a);
    g.loft(x,18,z,37,37,-1,[[0,1,.46],[1.6,1,1.5],[1.7,.87],[.2,.8,.46]],foil,skin.foil,4,2);
    g.at([x,29,z],[0,a+.7*i,0],()=>{
      g.bead(0,0,0,31,24,29,[0xb6955b,0xd6ae79,0x976338,0xb98753][i%4],skin.wet,3);
      if(i%3===0) {
        g.at([6,9,0],[0,0,-.52],()=>g.slab(0,0,0,19,3,20,-1,0xb7bf4e));
        flecks(g,6,12,0,13,13,12,[0x577e29,0xbbda4b],2);
      }else if(!g.coarse){
        for(let j=0;j<13;j++){
          const p=k=>[Math.cos(k*.59)*(2+.62*k),12.7-k*.23,Math.sin(k*.59)*(2+.62*k)];
          g.rod(p(j),p(j+1),1.1,0x966036,skin.food,1);
        }
      }
    });
  }
  cover(g,174,174,51,-1,22.1);
  g.label('escargot',2,51.24,-7,119,57,-.05);
}

function pastries(g,type){
  const bag=type==='bites', w=bag?156:177,d=bag?128:173;
  if(bag) {
    clearPack(g,w,d,45,14);
  }else tray(g,w,d,43,9,19,0xd7c8a2,skin.foil);
  const n=bag?3:4;
  for(let j=0;j<n;j++)for(let i=0;i<4;i++){
    const x=(i-1.5)*(bag?31:36), z=(j-(n-1)/2)*(bag?32:36);
    const color=[0xc98543,0xf1c680,0xf6da99,0xdb984a][(i+3*j)%4];
    g.at([x,bag?1:4,z],[0,g.rng()*.48-.24,0],()=>{
      const round=(i+j)%2?-1:5;
      g.slab(0,0,0,30,18,29,round,color,skin.toast);
      g.bead(0,19,0,30,17,30,color,skin.toast,3);
      flecks(g,0,27,0,19,16,8,[0xbe6d27,0xffe2aa],2);
    });
  }
  g.label(type,0,bag?45.3:43.3,bag?0:-32,bag?66:139,bag?46:41,.027);
}

function brioche(g) {
  tray(g,219,218,53,10,14);
  // The tree of joined buns is held on a black, star-speckled card.
  g.slab(0,4,0,188,2,186,9,0x17151a,skin.paper);
  for(let i=0;i<6;i++)for(let j=0;j<=i;j++){
    const x=(j-i/2)*29, z=29*(i-2.5);
    g.bead(x,23,z,33,34,33,0xe7a548,skin.toast,4);
    flecks(g,x,39.5,z,20,19,7,[0xeecf80,0xffdf9c],3);
  }
  if(!g.coarse) for (let i=0;i<20;i++){
    const x=(i%2?-1:1)*(40+g.rng()*45), z=-84+g.rng()*(1.35*Math.abs(x)-16);
    for(let j=0;j<3;j++) {
      const r=j===0?5:3;
      g.rod([x-r*Math.sin(j),6.5,z-r*Math.cos(j)],[x+r*Math.sin(j),6.5,z+r*Math.cos(j)],1.3,0xffd777,skin.foil,1);
    }
  }
  g.label('tree',0,53.3,9,77,71);
}

const sauce = {
  penne: [0xad4e26,0xf6a644,0xb13214,0x84281f],
  rigatoni: [0xe5bd77,0xffdf70,0xf7d778,0xc9904f],
  lasagne: [0xe5bc75,0xffe1a6,0xe7b65c,0xdc7d25],
  caponata: [0x945128,0xc4893a,0x995035,0x763e36],
  bolognese: [0xa33a18,0xcd5526,0x922514,0x923c19],
  rice: [0xf1dfa2,0xfdeec8,0xe2b762,0xffebc4],
  noodles: [0xc7983d,0xffdc57,0xffe582,0xf0ba34],
  beef: [0x954021,0xbd6129,0x88361a,0xe0ac6e],
  aigreDoux: [0xb43917,0xf25d3b,0xdd4938,0xf58951],
  chicken: [0x935325,0xb9401c,0xe99627,0xe9b559],
  prawns: [0xe18765,0xffad78,0xff8971,0xfdf0d9],
};

function dish(g,type) {
  const black=['rice','noodles','beef','chicken','aigreDoux','prawns'].includes(type);
  const big=['penne','rigatoni'].includes(type);
  const w=black?164:big?129:107, d=black?132:big?178:147, h=black?43:big?49:44;
  const color=sauce[type], {rng}=g;
  if(black||big)tray(g,w,d,h,black?28:12,black?27:31,black?0x19181e:0xb99471,black?skin.black:skin.paper);
  else clearPack(g,w,d,h,9);
  g.slab(0,black||big?3:1,0,w*.81,17,d*.81,17,color[0],skin.wet);
  if(type==='noodles'){
    g.bead(0,21,0,133,15,92,0xb99328,skin.food,5);
    for(let i=0;i<(g.coarse?12:42);i++) {
      const phase=rng()*tau, x=(rng()-.5)*82;
      const n=g.coarse?6:12;
      const p=k=>[x+Math.cos(phase+k*tau/n)*18,21+i*.245+2*Math.sin(k*1.62),40*Math.sin(phase+k*tau/n)];
      for(let j=0;j<n;j++)g.rod(p(j),p(j+1),2.45,color[1+i%3],skin.food,1);
    }
  }else if(type==='rice'){
    for(let j=0;j<4;j++)for(let i=0;i<5;i++)g.bead((i-2)*24,20,(j-1.5)*21,39,13+rng()*9,33,color[1+(i+j)%3],skin.food,2);
    flecks(g,0,27,0,w*.84,d*.84,326,[0xfff7da,0xe2c798,0xf1dcc1,0xfeead0],5,4);
    for(let i=0;i<15;i++)g.bead((rng()-.5)*106,30,(rng()-.5)*80,7,6,7,i%2?0x76963b:0xf18533,skin.wet,2);
  }else if(type==='prawns'){
    for(let j=0;j<2;j++)for(let i=0;i<3;i++)g.at([(i-1)*39,24,(j-.5)*43],[0,rng()*4,0],()=>{
      for(let k=0;k<8;k++)g.bead(Math.cos(k*.55)*13,0,Math.sin(k*.55)*13,14,16,14,k%4?0xf57955:0xffc69a,skin.wet,2);
    });
  }else if(big) {
    for(let j=0;j<7;j++)for(let i=0;i<4;i++) {
      const x=(i-1.5)*22,z=(j-3)*18;
      g.at([x,26,z],[.25*rng()-.12,rng()*3,Math.PI*.5],()=>{
        g.loft(0,-13,0,12,12,-1,[[0,1,.76],[26,1],[26,.68,.61],[24,.64,.21]],color[1+Math.floor(rng()*3)],skin.wet,2,3);
      });
    }
  } else {
    const count=black?5:4;
    for(let j=0;j<5;j++)for(let i=0;i<count;i++) {
      const x=(i-(count-1)/2)*w*.154,z=(j-2)*d*.15;
      g.at([x,22+rng()*4,z],[rng()*.35,rng()*3,.2],()=>{
        g.bead(0,0,0,black?37:26,13+rng()*8,22,color[1+Math.floor(rng()*3)],skin.wet,2);
      });
    }
  }
  if(black&&type!=='rice'&&type!=='noodles') {
    for(let i=0;i<19;i++)g.at([(rng()-.5)*114,33,(rng()-.5)*82],[.09,rng()*tau,.18],()=>{
      g.slab(0,-3,0,23,5,7,2,[0xee4635,0xdd7719,0x5e8d24,0xbcbe54][i%4],skin.wet);
    });
  }
  flecks(g,0,34,0,55,48,44,[0x406b27,0x61881e,0xd7c174,0xfde1ab],5);
  if (black) {
    seal(g,26,49,d,27,h+.19);
  } else {
    g.label('pasta',0,h+.22,-29,w*.79,36);
    g.face('ticket',0,7,d/2+.07,60,26);
  }
}
export const dishes={
  escargot:shells, bites:pastries, puffs:pastries, tree:brioche,
  ...Object.fromEntries(Object.keys(sauce).map(name=>[name,dish])),
};

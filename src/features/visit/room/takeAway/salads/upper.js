import { tau } from '../../../model.js';
import { Serving, skin, blend, orange, shredded } from './serving.js';
import { roast } from './large.js';
import { cucumber } from './cups.js';
import { leaf, slices, sesame } from './garnishes.js';
import { surfaceSupport } from './support.js';

const {sin,cos,abs,max,pow}=Math;
const pi=Math.PI;

// The three closed bowls have no band. A layer of real grains shows
// through the spaces between the larger portions photographed on top.
function base(g,mixed=false) {
  g.group('grains');
  g.bed(0,0,80,80,8.49,(x,z,r)=>27.72-3.1*r*r+.94*cos(.17*x+z*.09),
    mixed?0x986339:0xffe6bc,mixed?skin.lentil:skin.rice,{wave:.94});
  const tint=mixed?[0x663923,0x3f1a11,0x9d5130,0xebd58a,0xf9e8bc,0xffefb8]:
    [0xfffaf0,0xffeebf,0xfeedd7,0xfdf4ce];
  g.scatter(mixed?2201:1640,0,0,79,79,(x,z,r,i)=>{
    const w=g.between(1.43,2.34);
    g.piece(x,28.21-3.26*r*r+g.between(-1.52,1.45)+1.12*cos(.17*x+z*.09),z,
      w,1.23,mixed?w:2.91,g.pick(tint),mixed?skin.lentil:skin.rice,
      {cols:5,rows:2,shape:.65,tilt:g.between(-.54,.58),medium:i%4===0?2:0,distant:0});
  });
}

function cherry(g,x,z,w=14.5) {
  g.group('tomate entière');
  const f=g.rand()*tau;
  const colour=g.pick([0xd4030c,0xe1120d,0xe82312,0xc70009,0xef1b07]);
  g.piece(x,34.04,z,w,14.96,w*.96,colour,skin.tomato,{
    cols:28,rows:15,shape:.93,rough:.046,angle:f,pitch:g.between(-.13,.13),
    deform(p,X,Y,Z){
      p[1]-=2.23*max(0,Y)*Math.exp(-16*((X+.39)**2+(Z-.21)**2));
      p[2]+=.74*X*Y;
      p[4]*=.99+.047*sin(9*X+f)*cos(5*Z);
    },
  });
}

function sprig(g,x,y,z,a){
  g.group('feuilles découpées');
  g.strip(x,y,z,a,26,1.2,0x7d9e22,skin.stalk,{slope:3.4,bend:.82,depth:1.07,lift:.52,distant:3});
  for(const sign of [-1,1]){
    const centre=[x+sign*10*cos(a),z+sign*10*sin(a)];
    for(let i=-1;i<=1;i++){
      const t=a+i*1.09+(sign<0?pi:0), c=cos(t),s=sin(t);
      const tint=g.pick([0x4b860c,0x395d0c,0x276607,0x246020]);
      g.patch(12,9,(u,v)=>{
        const q=u*2-1,edge=.89+.115*cos(5*pi*q+v*5);
        const l=(11.1+2*sin(t))*v*edge;
        const w=q*(.41+5.79*sin(v*2.74))*(.97+.12*cos(16*v));
        return [centre[0]+l*c-w*s,y+sign*1.4+1.15*v+cos(q*3.5)*.77,centre[1]+l*s+w*c,
          tint,.93+.08*abs(q),skin.spinach,q,v];
      },{wrap:false,medium:3,distant:6});
    }
  }
}

// The left bowl in the owner's overview has an open fruit, orange
// threads and a dark, folded section. No unseen menu name is inferred.
function passion(g,x,z) {
  g.group('fruit coupé');
  const path=[[.1,17],[12,20],[19,27],[21.4,36],[21.08,45],[20.68,46.1],[20.28,46.4],
    [19.38,46.31],[17.58,46.4],[16.98,45.68],[16.24,43.73],[15.55,42],[.08,42.3]];
  g.patch(56,path.length-1,(u,v,i,j)=>{
    const [r,h]=path[j],t=u*tau,rad=r*(1+.037*sin(3*t+.72)+.021*cos(5*t));
    const tint=j<=5?0x592135:j===6?0xb34869:j<10?0xffebdf:0xd89d21;
    return [x+rad*sin(t),h+.51*cos(t)*sin(.76*t)+.043*rad*cos(t),z+rad*cos(t)*1.082,
      tint,j===5?.78:.94,j<6?skin.rind:skin.sauce,u,v];
  });
  g.group('pulpe');
  g.scatter(52,x,z,15,15.7,(a,b,r,i)=>{
    const h=43.2+g.between(-.25,.74);
    const t=g.rand()*tau;
    g.piece(a,h,b,1.89,1.72,2.86,g.pick([0xffc116,0xf4a913,0xffd82b,0xf4ad0d]),skin.sauce,
      {angle:t,cols:9,rows:5,shape:.79,rough:.19,distant:i%2?3:0});
    g.piece(a,h+1.45,b,.98,.42,1.55,g.pick([0x291906,0x54310c,0x2e1d00]),skin.olive,
      {angle:t,cols:8,rows:4,distant:0});
  });
}

function tangy(g){
  base(g);
  g.group('violet');
  g.scatter(44,31,-23,42,43,(x,z,r,i)=>{
    const a=g.rand()*tau;
    g.piece(x,31+g.between(-4,5),z,8.4,7.3,10.1,
      g.pick([0x8d1b40,0x75122e,0x98284a,0xa1344d,0x9c1f2f]),skin.bresaola,
      {cols:12,rows:7,angle:a,shape:.4,rough:.08,pitch:g.between(-.37,.34)});
  });
  g.group('rubans violets');
  for(let i=0;i<82;i++){
    const x=g.between(-11,57),z=g.between(-58,-6);
    const t=g.between(-.68,.43);
    g.strip(x,g.between(35,42),z,t,g.between(16,42),g.between(2.12,6.93),
      g.pick([0x912550,0x8b2253,0xbc536b,0xe394aa,0xe096b4]),skin.radicchio,
      {bend:g.between(2,11),slope:g.between(-7,6),steps:8,twist:g.between(-2,2),distant:4});
  }
  g.group('feuilles');
  for(let j=0;j<18;j++){
    const a=-.73+j*.117;
    leaf(g,54*cos(a),g.between(22,34),54*sin(a),g.rand()*tau,25,43,g.pick([0x406912,0x7aa735,0x2e6919]));
  }
  shredded(g,-38,0,38,63,43.5,559,.11);
  passion(g,5,26);
  sesame(g,[[41,-15,42,19,19]],49.4);
}

function lime(g,x,z) {
  const part=.92;
  g.start({kind:'agrume',position:[x/1000,.041,z/1000],rotation:[.16,1.77,.09]});
  g.patch(40,13,(u,v)=>{
    const t=(u-.5)*pi*part;
    const radius=v*24;
    const pulp=v<.87;
    return [radius*sin(t),1.53*v+1.11*sin(7*t)**2-.18*cos(t*19),radius*cos(t)-11,
      pulp?0xfff0b9:v<.98?0xf7f7cb:0x538703,pulp?.98-.134*cos(16*t):.84,skin.cucumber,u,v];
  },{wrap:false});
  g.patch(40,7,(u,v)=>{
    const t=(u-.5)*pi*part,r=24-3.5*(1-v)**2;
    return [r*sin(t),1.56-(1-v)*14,r*cos(t)-11,v<.88?0x779906:0xe8fbaf,.86+.13*v,skin.rind,u,v];
  },{wrap:false});
  for(let i=1;i<8;i++){
    const a=(i/8-.5)*pi*part;
    g.strip(10*sin(a),1.32,10*cos(a)-11,pi/2-a,19,1.12,0xfffff2,skin.white,
      {lift:.32,bend:.12,depth:.79,steps:4,slope:1.09,distant:0});
  }
  g.matrix.identity();
}

function ribbons(g){
  base(g);
  cherry(g,-6,-54,15.3);cherry(g,24,-57,14.21);
  g.group('tranches vertes');
  for(let i=0;i<5;i++){
    g.piece(39+i*5,30+i*1.46,-43+i*8,24,5.3,10.8,0xb3c859,skin.avocado,{
      angle:-.47,cols:22,rows:9,shape:.69,tilt:-.072,
      deform(p,X,Y,Z){
        p[1]+=.64*X*Z;
        p[2]+=6*X*X;p[3]=blend(0xebdb71,0x508424,.35-.56*Z);
      },
    });
  }
  shredded(g,-.5,43,66,28,39.3,347,-.04);
  g.group('longs brins');
  g.scatter(109,1,41,49,22,(x,z,r,i)=>{
    g.strip(x,40.36+g.between(-2.64,1.14)-3*r*r,z,g.between(-.87,.7),g.between(34,76),g.between(1.6,3.22),
      i%9===0?0xffdfb1:g.pick(orange),i%9===0?skin.pasta:skin.carrot,
      {depth:1.08,lift:g.between(-.87,1.8),slope:g.between(-3.11,3.31),bend:g.between(-11,13),steps:11,distant:i%5===0?4:0});
  });
  slices(g,-41,37,-21,31,12,.1,{colour:0xffb083});
  slices(g,-3,38,-7,35,11,-.18,{colour:0xff965e});
  slices(g,38,37,10,32,10,-.13,{colour:0xffb687});
  lime(g,-63,4);
  sprig(g,-42,39,-47,-.15);
  const land=surfaceSupport(g,49.7,20);
  g.group('grains rouges');
  for(const [x,z] of [[-38,18],[-22,32],[-7,29],[22,42],[34,29],[-14,17],[28,27],[-39,27],[3,42],[-22,53],[37,32],[22,26],[13,53],[-25,36]]){
    land(()=>g.piece(x,0,z,5.02,2.72,4.76,g.pick([0xa30728,0xb60e26,0x8b0722]),skin.aril,
      {angle:g.rand()*tau,cols:12,rows:7,shape:.59,rough:.16,pitch:.22}));
  }
  sesame(g,[[-24,27,63,31,18],[32,38,19,16,11]],49.58);
}

function bright(g){
  base(g,true);
  for(const [x,z] of [[-60,26],[-63,-4],[-51,-32],[-28,-51]])cherry(g,x,z);
  g.group('dés jaunes');
  g.scatter(27,28,-39,33,23,(x,z,r,i)=>{
    g.piece(x,g.between(29.6,38),z,8.56,6.78,8.95,g.pick([0xffc606,0xffdb16,0xffc637,0xffdf4d]),skin.corn,
      {cols:14,rows:7,shape:.32,rough:.069,pitch:g.between(-.31,.35),tilt:g.between(-.4,.37)});
  });
  g.group('concombre');
  g.scatter(22,0,49,38,16,(x,z,r,i)=>{
    cucumber(g,x,g.between(30.9,39.36),z,g.between(-1.07,1.62),.84,i%3===0);
  });
  g.group('tranches claires');
  for(let i=0;i<6;i++){
    roast(g,-36+i*17.56,36.76,10.6*sin(i-.46),9.81,7.23,
      g.between(19,25),g.between(.16,.45),.34);
  }
  const land=surfaceSupport(g,49.78,20);
  g.group('sauce rouge');
  g.scatter(132,6,1,49,25,(x,z,r,i)=>{
    land(()=>g.piece(x,0,z,g.between(.54,3.02),g.between(.39,1.31),g.between(.65,2.07),
      g.pick([0xd92309,0xeb390f,0xed6a0c,0xf78716,0xd0380b]),skin.sauce,
      {cols:8,rows:5,shape:.51,rough:.34,medium:i%2?2:0,distant:i%4?0:4}));
  });
  g.group('filets de sauce');
  for(let j=0;j<18;j++){
    const x=g.between(-29,47),z=g.between(-17,17);
    land(()=>g.strip(x,0,z,g.between(.71,2.3),g.between(4.9,16.7),g.between(1.23,3.14),
      g.pick([0xe93807,0xf89516,0xf3630f]),skin.sauce,{bend:g.between(-3,3),depth:1.22,steps:7,distant:4}));
  }
  sprig(g,20,45,-36,-.74);
  sprig(g,-3,45,17,.17);
}

const recipes=[tangy,ribbons,bright];
export function upperBowl(piece,size) {
  const g=new Serving(piece);
  recipes[piece.variant](g);
  return g.finishIn(size);
}

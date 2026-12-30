import { randomSource, tau } from '../../../model.js';
import { saladBed } from '../../saladBowls/leaves.js';
import { surfaceSupport } from './support.js';
import { biancaBase } from './biancaBase.js';
import { Serving, orange, blend, skin, shredded } from './serving.js';

const {abs,cos,sin,max} = Math;
const lentil=[0x4d3320,0x584632,0x72573b,0x8b6540,0x6c5138,0x754f2c,0x59442c,0x956941];
const kernel=[0xffad0c,0xf5ad00,0xffcf2a,0xffbf02,0xffc329,0xffdf62,0xffc22c];

export function lentils(g,x,z,w,d,y,count) {
  g.group('lentils');
  const phase=tau*g.rand();
  const height=(a,b,r)=>y-5.5*r*r+1.7*sin(.097*a+phase)*cos(.123*b)+.94*sin(.23*b+.2*a);
  g.bed(x,z,w*.91,d*.91,y-9,(a,b,r)=>height(a,b,r)-1.75,0x573820,skin.lentil,{wave:2});
  g.scatter(count,x,z,w,d,(u,v,r,i)=>{
    const a=u-x,b=v-z;
    const radius=g.between(2.24,3.38);
    const pitch=g.between(-.57,.53);
    const reach=1+.071*sin(.157*a+phase)+.081*cos(.173*b+phase)+.087*sin(a*.073+b*.04);
    u=x+a*reach;v=z+b*reach;
    const tint=g.pick(lentil);
    g.piece(u,height(a,b,r)+g.between(-1.7,1.2),v,radius,g.between(1.15,1.79),radius*.91,tint,skin.lentil,{
      shape:.85,pitch,tilt:g.between(-.31,.32),rows:4,medium:2,distant:i%5?0:4,
      deform(p,X,Y,Z){
        p[1]-=.27*max(Y,0)*(1-X*X-Z*Z);
        if(X<-.55 && Z>.15 && Z<.72) p[3]=blend(tint,0xf6c981,.49);
      },
    });
  });
}

function addKernel(g,u,y,v,i) {
    const base=g.pick(kernel),scale=g.between(.84,1.13);
  g.piece(u,y,v,4.1*scale,g.between(2.8,3.7),4.95*scale,base,skin.corn,{
    cols:10,rows:7,shape:.53,rough:.072,pitch:g.between(-.35,.36),tilt:g.between(-.28,.35),
    medium:2,distant:i%3?0:4,
    deform(p,X,Y,Z){
      p[0]*=.84+.17*Z;
      p[1]-= .77*Z*Z + .68*Y*max(0,1-2*abs(X)-.73*abs(Z));
      p[3]=blend(base,0xfff9ce,max(0,.11-.33*Z+.031*Y));
      p[4]*=.98+.055*cos(X*9+Z);
    },
  });
}

export function corn(g,x,z,w,d,h,n,angle) {
  g.group('corn');
  const high=r=>h-4*r*r;
  g.bed(x,z,w,d,h-14,(a,b,r)=>high(r)-3.1,0xe4aa22,skin.corn,{angle});
  g.scatter(n,x,z,w,d,(u,v,r,i)=>{
    addKernel(g,u,high(r)+g.between(-1.8,1.2),v,i);
  },angle);
}

// Whole spinach leaves have a pointed tip, an unequal pair of basal
// lobes and an arched midrib. The stem follows the same drape as the blade.
function spinach(g) {
  const leaves=[];
  for(let j=0;j<56;j++){
    const a=j*2.39996+g.rand()*.24, r=j<25?g.between(14,47):g.between(48,64);
    leaves.push({kind:'spinach', seed:Math.floor(g.rand()*10000), face:j>=25,
      position:[r*sin(a)/1000,g.between(j<25?.022:.035,j<25?.033:.046),r*cos(a)/1000],
      rotation:[g.between(-.29,.23),a+Math.PI+g.between(-.86,.86),g.between(-.66,.66)]});
  }
  saladBed(g,{items:[],leaves,type:'rampon'},(buf,item,deform)=>{
    const rnd=randomSource(item.seed), l=37+20*rnd(),w=12+9*rnd(),f=tau*rnd();
    const tint=g.pick([0x2f5914,0x497617,0x396b1d,0x204912,0x436f1f,0x548013]);
    const axis=t=>[2.6*sin(4*t+f),4*sin(3.4*t+f),l*(.34-t)];
    buf.patch(12,13,(u,t)=>{
      const s=2*u-1, k=abs(s),[x,y,z]=axis(t);
      const vein=.75*sin(28*t-6*k+f);
      const edge=1+.064*sin(13*t+f+s*2)+.03*sin(22*t-f)+s*.09;
      const reach=w*edge*(.011+Math.pow(sin(Math.PI*t),.58)*(1.28-.67*t));
      const curl=k*k*(5.8*sin(6*t+f)+2.5*s+1.9*cos(15*t+f+s));
      return [x+s*reach,y+curl+k*vein+.66*Math.exp(-24*k),z-4.6*k*k*cos(t*Math.PI),
        tint,.97+.089*sin(7*t+f)+.08*k,skin.spinach,s,t];
    },{wrap:false,deform,medium:3,distant:5});
    buf.patch(5,7,(u,v)=>{
      const a=u*tau,[x,y,z]=axis(v*.81-.17),r=1.14*(1-.91*v);
      return [x+r*sin(a),y+r*cos(a),z,0x74a331,.9,skin.stalk];
    },{deform,distant:0});
  });
  g.matrix.identity();
}

function terre(g) {
  // A rough, off-centre mound. The bright julienne is still visible
  // between the split lentils and the lamb's lettuce at the rim.
  const a=g.variant ? -.42 : .17;
  shredded(g, g.variant?8:0,1,65,61,37.5,668,a);
  lentils(g,g.variant?-13:3,g.variant?-11:2,g.variant?48:55,g.variant?51:57,44.4,478);
  for(const side of [-1,1]){
    g.group('loose lentils');
    for(let i=0;i<35;i++){
      const t=a+side*g.between(.47,2.45);
      const r=g.between(53,63);
      g.piece(r*cos(t),g.between(35,39),r*sin(t),2.71,1.62,2.47,g.pick(lentil),skin.lentil,
        {rows:4,pitch:g.between(-.38,.34),distant:0});
    }
  }
  // Shreds caught in the lentil layer break up the silhouette.
  g.group('carrot');
  for (let i=0;i<86;i++) {
    const t=(i%5)*1.31+a+g.between(-.27,.28);
    const r=g.between(46,68);
    g.strip(r*cos(t),42.2-.23*(r-46)+g.rand()*2,r*sin(t),t+g.between(-2,2),
      g.between(6,19),1.7,g.pick([0xff7201,0xff8a03,0xf47600]),skin.carrot,{steps:4,distant:0});
  }
  spinach(g);
}

// One half carrot, the other half split between corn and four tomato
// halves. Turn the sectors together between servings, independently of yaw.
function vegetarian(g) {
  const angle=g.variant?.74:-.54;
  const point=(x,z)=>[x*cos(angle)+z*sin(angle),z*cos(angle)-x*sin(angle)];
  const cuts=[[15,16,.17],[46,16,-.22],[15,46,-.16],[47,45,.21]];
  function sector(from,to,count,isCorn){
    g.group(isCorn?'corn':'carrot');
    const crest=(r,t)=>44.7-3.7*r*r-3.8*(2*t-1)**8+1.15*sin(t*18+2*r);
    g.patch(45,15,(u,v,i,j)=>{
      const r=j===0?1:1-v,a=angle+from+u*(to-from);
      const reach=74*(.98+.03*cos(27*u)+.015*sin(39*u));
      const h=j===0?25:crest(r,u)-2.55+g.between(-.75,.75);
      return [reach*r*sin(a),h,reach*r*cos(a),isCorn?0xffb615:0xff7508,
        j===0?.49:g.between(.7,.94),isCorn?skin.corn:skin.carrot,u,v];
    },{wrap:false,medium:3,distant:5});
    for(let i=0;i<count;i++){
      const r=Math.sqrt((.3+i)/count), t=(.15+i*.618033989)%1;
      const a=angle+from+t*(to-from), x=71*r*sin(a)+g.between(-1,1),z=71*r*cos(a)+g.between(-1,1);
      const y=crest(r,t)+g.between(-1.6,1.3);
      if (isCorn) {
        addKernel(g,x,y,z,i);
      } else {
        const length=g.between(9,29)*(1-.37*(r**5));
        g.strip(x,y,z,g.rand()*tau,length,g.between(1.2,2.4),g.pick(orange),skin.carrot,
          {bend:g.between(-5,5),lift:g.between(-1.5,1.5),steps:4,medium:i%2?2:0,distant:i%7?0:4});
      }
    }
  }
  sector(-Math.PI,0,765,false);
  sector(Math.PI/2,Math.PI,111,true);
  biancaBase(g,cuts.map(([x,z,t])=>[...point(x,z),t]));
}

// Roast slices have two browned faces, a pale cut and fibres across
// the break. Each strip is torn into irregular pieces, not a row of dice.
export function roast(g,x,y,z,w,h,d,angle,crust=.47) {
  const colour=g.pick([0xffebcf,0xf3d2b8,0xffdfc1,0xffead5,0xf5d6bf]);
  const edge=g.pick([0x9d4312,0xc56017,0xd47420,0xa84414]);
  const grain=g.between(0,6), sag=g.between(.26,.93);
  g.piece(x,y,z,w,h,d,colour,skin.chicken,{
    cols:16,rows:10,shape:.57,angle,pitch:g.between(-.16,.16),tilt:g.between(-.2,.2),rough:.17,
    deform(p,X,Y,Z,i,j){
      p[0]+=.82*sin(5*Z+grain)+Y+1.53*Z;
      p[1]+=sag*cos(X*4+grain+Z*7)*.59;
      p[2]*=.93+.19*X;
      const amount=.12*sin(9*X+10*Z+grain)+.16*g.rand()+.36*Y-.41*Z+.53*abs(X);
      p[3]=blend(colour,edge,(amount-1+crust)*2.23);
      p[4]*=1+.06*sin(X*39+Z*8);
      p[6]=X;p[7]=Z+.38*Y;
    },
  });
}
export function crouton(g,x,y,z) {
  const tone=g.pick([0x9d5120,0xb57026,0xc98032,0xb57532]);
  g.piece(x,y,z,g.between(4.6,7.3),g.between(3,4.9),g.between(4.6,7.7),tone,skin.toast,{
    cols:12,rows:8,tilt:g.between(-.25,.25),pitch:g.between(-.23,.23),shape:.45,rough:.18,
    deform(p,X,Y,Z){
      const crumb=g.rand();
      p[3]=blend(tone,0xffdd97,crumb*.39+max(.03,Y*.32-X*.27));
      p[1]+=(crumb-.52)*.93;
    },
  });
}

export function shaving(g,x,y,z,tint=0xffedbf) {
  const angle=g.rand()*tau,c=cos(angle),s=sin(angle),length=g.between(5,19),width=g.between(1.6,5.5);
  const lift=g.between(-1.8,1.9),curl=g.between(.4,2.7),taper=g.between(-.7,.7);
  g.patch(3,6,(u,v)=>{
    const a=(v-.5)*length,b=(u-.5)*width*(1+taper*(v-.5))+g.between(-.72,.72);
    const zig=(v===0||v===1)?g.between(-1.61,1.54):0;
    return [x+c*(a+zig)+s*b,y+curl*(2*u-1)**2+lift*(v-.5)+sin(v*4)*.62,
      z-s*(a+zig)+c*b,tint,g.between(.87,1.04),skin.shaving,u,v];
  },{wrap:false,medium:2,distant:0});
}

function parmesan(g) {
  const rest=surfaceSupport(g,49.78,13);
  const colours=[0xf6d99a,0xffe7af,0xffedca,0xfae7bc,0xffefc2,0xfff1d6];
  // Long, irregular curls from the coarse side of the grater. Each
  // cross-section is a closed strip with distinct cut edges and faces.
  function flake(x,z,angle,length,width){
    const a=cos(angle), b=sin(angle),curl=g.between(.6,2.35),warp=g.between(-.95,1.8);
    const phase=tau*g.rand(),tint=g.pick(colours),taper=g.between(-.42,.42);
    const fracture=Array.from({length:10},()=>g.between(-1.45,1.45));
    const notch=g.between(.22,.8);
    g.patch(12,9,(u,t,i,j)=>{
      const across=i<6?i/5:(11-i)/5,k=across-.5;
      const end=j===0||j===9;
      const bite=.26*Math.exp(-((t-notch)**2)/.002);
      const dx=(t-.5)*length+(end?fracture[i<6?i:11-i]+k*3.8:.1*sin(17*t));
      const dz=width*(k*(1+taper*(t-.5)-bite)+.12*sin(5*t+phase))+.32*fracture[j];
      const rise=warp*(t-.5)+curl*(4*k*k+.39*sin(6*t+phase))+.23*sin(15*t+phase+1.7*k);
      const thick=(i<6?.43:-.43)*(.72+.22*sin(4*t)+g.rand()*.27);
      return [x+a*dx-b*dz,rise+thick,z+b*dx+a*dz,tint,(i<6?.99:.72)+.06*sin(13*across),skin.shaving,t,k];
    },{medium:2,distant:3});
  }
  const sites=[[-32,34,.35],[35,20,-.78],[24,-33,.91],[-33,-24,-.6],[1,19,-.11]];
  g.group('parmesan flakes');
  for(const [x,z,angle] of sites){
    for(let i=0;i<5;i++){
      const u=x+g.between(-12,12),v=z+g.between(-10,10);
      rest(()=>flake(u,v,angle+g.between(-1.25,1.25),g.between(16,34),g.between(6.7,13.7)));
    }
  }
  g.group('parmesan chips');
  for(const [x,z] of sites){
    g.scatter(11,x,z,21,18,(a,b)=>rest(()=>shaving(g,a,0,b,g.pick(colours))));
    g.scatter(29,x,z,22,21,(a,b,r,i)=>rest(()=>g.piece(a,0,b,g.between(.45,2.1),.59,
      g.between(.45,1.76),g.pick(colours),skin.shaving,
      {shape:.55,cols:6,rows:3,distant:0,medium:i%3?0:2,rough:.32})));
  }
}

function fermiere(g) {
  const other=!!g.variant;
  // Four cut tomatoes at 12, 3, 6 and 9 relative to the ticket.
  const halves=[[0,-63,.18],[65,0,-.31],[0,64,.23],[-64,0,-.12]];
  g.group('poulet');
  const angle=other?-.54:.4;
  for (let i=0; i<6; i++) {
    const x=(i-2.5)*14, z=g.between(-13,8);
    roast(g,x*cos(angle)+z*sin(angle),38+g.between(-.6,1.1),z*cos(angle)-x*sin(angle),
      g.between(6.5,8.6),g.between(5.7,7.4),g.between(20,29),angle+g.between(-.25,.15),i%3===1?.27:.48);
  }
  roast(g,12,39.4,31,8,6,14,-.76,.95);
  g.group('croûtons');
  for(let i=0;i<25;i++){
    const a=i*tau/25+.16*g.rand(), r=g.between(33,54);
    crouton(g,r*cos(a),g.between(34,40),r*sin(a));
  }
  biancaBase(g,halves);
  parmesan(g);
}

// Keep the saved type key from 02.1. The owner identified this dish
// as végétarienne, including the layout of the four tomato halves.
const recipes={terre,estivale:vegetarian,fermiere};
export function largeSalad(piece,size){
  const g=new Serving(piece);
  recipes[piece.type](g);
  return g.finishIn(size);
}

// The visible part of the paper is transcribed from 28/185439 and
// 28/185442. No inferred barcodes, item codes or ingredient lists.
const until='29.12.2026';
export const labels={
  terre:{short:true,title:'SALADE DE LA TERRE 210G',price:'6.50 CHF',until},
  estivale:{short:true,title:'SALADE VÉGÉTARIENNE',
    description:['Carottes râpées, tomates et maïs']},
  fermiere:{short:true,title:'LA FERMIERE 270G',price:'9.50 CHF',packed:'28.12.2026   11:34',until,
    description:['Salade avec produit à base de viande de','poulet']},
};

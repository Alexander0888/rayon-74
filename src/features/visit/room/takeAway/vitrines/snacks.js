import { clearPack, cover, flecks } from './packing.js';
import { pet, skin, tau } from './shapes.js';

function carton(g,type) {
  const tomato=type==='gazpacho', top=tomato?0xcb281a:0x211f20;
  const cap=tomato?0x0f5b39:0x181616;
  g.slab(0,0,0,70,173,70,3,top,skin.paper,.015);
  for(let i=0;i<4;i++)g.at([0,0,0],[0,i*Math.PI/2,0],()=>{
    g.face(i===0||i===2?type:'ticket',0,4,35.8,66,167);
  });
  for(const sign of [-1,1]) {
    const z=sign*35;
    g.patch([[-35,173,z],[35,173,z],[35,194,sign],[-35,194,sign]],top);
    g.patch([[sign*35,172.9,35],[sign*35,173,-35],[sign*35,194,-1],[sign*35,194,1]],top);
    g.rod([sign*35,173,35],[sign*35,194,1],.78,0xffeed2,skin.paper,1);
  }
  g.slab(0,194,0,70,6,2,0,top,skin.paper,0);
  g.at([0,183.52,18],[1.016,0,0],()=>{
    g.slab(0,0,0,30,3,30,-1,0xece3c3);
    g.slab(0,3,0,28,9,28,-1,cap,skin.black);
  });
}

function sandwiches(g,type) {
  const green=type==='pagnottoVert', round=type==='pagnottoThon';
  const paper=green?0x295439:0xd6b98d, tone=green?0x64a573:0xecdbb5;
  // Folded gussets, a real die-cut window and two exposed sandwiches.
  g.slab(0,0,0,146,3,93,2,paper,skin.paper,0);
  for(let i=0;i<2;i++) {
    const h=4+i*38;
    g.slab(0,h,3,129,13,79,round?28:11,0xe8bc73,skin.toast,.085);
    g.slab(-2,h+14,4,129,5,80,8,i===0?0xe3a2a1:0xb85533,skin.wet);
    for(let j=0;j<5;j++)g.bead((j-2)*24,h+18,40,28,6,11,j%2?0x99ae44:0x647d1e,skin.wet,2);
    g.slab(0,h+19,4,128,3,79,8,0xffcf6c);
    g.slab(0,h+22,3,129,14,78,round?28:12,0xd6a363,skin.toast,.14);
    if(!g.coarse)for(let j=0;j<48;j++){
      const x=g.rng()*98-49;
      g.bead(x,h+24+9*g.rng(),42,2,.92,1.21,j%2?0xffda96:0x98602f,skin.toast,1);
    }
  }
  g.patch([[-73,2,-46],[73,2,-46],[73,129,-31],[-73,129,-31]],paper);
  for(const side of [-1,1]){
    const x=side*73;
    g.patch([[x,0,-46],[x,0,47],[x,117,41],[x,130,-32]],paper);
    g.patch([[x,117,41],[x,130,-32],[x,152,-4],[x*.94,128,-2]],tone);
    g.patch([[x,0,47],[x*.81,0,47],[x*.81,85,44],[x,85,44]],paper);
    g.rod([x,117,41],[x,152,-4],.91,tone,skin.paper,1);
  }
  g.patch([[-73,0,47],[73,0,47],[73,11,46.6],[-73,11,46.6]],paper);
  g.patch([[-59,11,46.5],[59,11,46.5],[59,85,44],[-59,85,44]],0xffffff,pet.film);
  g.patch([[-73,85,44],[73,85,44],[73,117,41],[-73,117,41]],0xffffff,skin.label,type,[0,0,1,.56]);
  g.patch([[-73,117,41],[73,117,41],[73,152,-4],[-73,152,-4]],0xffffff,skin.label,type,[0,.56,1,1]);
  g.patch([[-73,152,-4],[73,152,-4],[73,129,-32],[-73,129,-32]],paper);
  g.slab(0,151,-4,146,6,2,1,paper,skin.paper,0);
}

// Triangular prism with its cut face parallel to the sloping cellophane.
function triangle(g,type) {
  const boxed=type==='panini', navy=type==='bleu';
  const w=boxed?63:62, depth=boxed?151:145;
  const height=boxed?140:145;
  const x=w/2, z=depth/2, wall=boxed?skin.paper:pet.wall;
  const color=boxed?0xf49622:0xffffff;
  function wedge(a,b,f,r,y,h,dye,kind) {
    g.patch([[a,y,f],[b,y,f],[b,y+h,r],[a,y+h,r]],dye,kind===skin.paper?pet.film:kind);
    // The folded edge touches the deck. Its inner liner sits above it.
    const base=kind===skin.food?y:y+.25;
    g.patch([[a,base,r],[b,base,r],[b,base,f],[a,base,f]],dye,kind);
    g.patch([[a,y,r],[b,y,r],[b,y+h,r],[a,y+h,r]],dye,kind);
    for(const q of [a,b])g.patch([[q,y,f],[q,y,r],[q,y+h,r],[q,y+.05,f-.05]],dye,kind);
  }
  for(const side of [-1,1]){
    const mid=side*14.5;
    for(const band of [-1,1]){
      const c=mid+band*8.5;
      wedge(c-5.5,c+5.5,z-5,5-z,3,height-14,0xf7dc94,skin.food);
      if(!g.coarse) g.rod([c,3,z-6],[c,height-11,5-z],1.64,0xecc478,skin.toast,2);
    }
    wedge(mid-3.1,mid+3.1,z-9,8-z,6,height-21,side<0?0xdc9670:0xf7c84f,skin.food);
    for(let i=1;i<9;i++)g.bead(mid,4+(height-15)*i/9,z-6-(depth-10)*i/9,6,9,5,
      i%3===0?0x75a14f:0xf8c858,skin.food,2);
  }
  wedge(-x,x,z,-z,0,height,color,wall);
  const low=boxed?.025:navy?.015:.58, high=boxed?.46:.957;
  const p=(side,t)=>[side*(x-1),t*height+.26,z-depth*t+.17];
  if(navy) {
    for(const a of [-x+1,x-4])g.patch([[a,.5,z],[a+3,.5,z],[a+3,height+.2,-z],[a,height+.2,-z]],0x183d74);
    for(const [start,end] of [[.02,.216],[.788,.97]])g.patch([p(-1,start),p(1,start),p(1,end),p(-1,end)],0xffffff,skin.label,type);
  }else g.patch([p(-1,low),p(1,low),p(1,high),p(-1,high)],0xffffff,skin.label,type);
  if(boxed)g.face(type,0,2,z+.1,w,4);
}

function wraps(g) {
  const w=99;
  for(const x of [-22,22]){
    g.loft(x,1,0,43,45,-1,[[0,.91],[14,1],[84,1],[112,.98]],0xf4d397,skin.food,5,3,
      (px,py,pz)=>[px,py-(py>100?.69*pz:0),pz]);
    for(let i=0;i<23;i++) {
      const p=j=>[x+Math.sin(j*.59)*(2+j*.72),114-.69*Math.cos(j*.59)*(2+j*.72),Math.cos(j*.59)*(2+j*.72)];
      g.rod(p(i),p(i+1),3.4,i%4?0xdd8933:0x82a539,skin.food,1);
    }
  }
  g.loft(0,0,0,w,61,9,[[0,.93],[17,1],[132,.98],[143,.95,1,.28],[152,1,1,.04]],0xffffff,pet.film,4,3,
    (x,y,z,a)=>[x+.54*Math.cos(8*a+y),y,z+1.55*Math.sin(y*.24+a*4)]);
  g.face('wrap',0,22,30.9,78,51);
  g.slab(0,149,0,100,5,3,1,0xffffff,pet.edge,0);
}

function smallPack(g,type) {
  const food={beet:0x902d4c,slaw:0xffe7ac,lentil:0x825a34,carotte:0xf28724}[type];
  clearPack(g,112,119,44,9);
  g.loft(0,1,0,99,103,7,[[0,.83,.71],[26,.986,1.03],[34,.98]],food,skin.wet,2);
  for(let i=0;i<18;i++) {
    const x=(g.rng()-.5)*82, z=(g.rng()-.5)*85;
    g.at([x,34,z],[0,g.rng()*tau,.19],()=>g.slab(0,0,0,13,5,4,1,food,skin.food,.21));
  }
  flecks(g,0,37,0,93,88,74,[food,0xfed798,food],5);
  g.label('rougeFrais',0,44.22,11,99,65,.012);
}

function mealBox(g,type) {
  const bowl=type==='cesar';
  const w=bowl?161:158, d=bowl?161:136,h=bowl?72:47;
  if(bowl)clearPack(g,w,d,h,-1);
  else{
    g.slab(0,0,0,w,36,d,4,0xe4d8b6,skin.paper,.017);
    cover(g,w,d,h,4,37);
  }
  const y=bowl?22:37;
  for(let i=0;i<22;i++){
    const a=i*2.399,r=Math.sqrt(i)*11;
    g.bead(Math.cos(a)*r,y+g.rng()*(bowl?23:2),Math.sin(a)*r,24,bowl?30:10,26,
      [0x759129,0xe9d791,0xa3be55,0xe65222,0xfdefb4][i%5],skin.food,2);
  }
  g.label(type,0,h+.18,0,bowl?56:83,d*.85);
  g.face(type,0,6,d/2+.11,bowl?54:138,bowl?47:27);
}

export const snacks = {
  gazpacho:carton,courgette:carton,cesar:mealBox,italienne:mealBox,wrap:wraps,
  pagnotto:sandwiches,pagnottoVert:sandwiches,pagnottoRouge:sandwiches,
  pagnottoRose:sandwiches,pagnottoThon:sandwiches,panini:triangle,bleu:triangle,
  trancheRose:triangle,trancheBleue:triangle,trancheVerte:triangle,trancheOrange:triangle,
  beet:smallPack,slaw:smallPack,carotte:smallPack,lentil:smallPack,
};

export function atTurn(stack) {
  stack('strawberry',1,.311,.477,1,.27);
  stack('strawberry',1,.368,.669,2,-.42);
  stack('cesar',1,.468,.502,2,.01);
  stack('italienne',1,.686,.494,1,.048);
  stack('italienne',1,.604,.68,2,.046);
  stack('panini',2,.412,.596,1,-.278);
  stack('pagnottoVert',2,.609,.576,1,.153);
  stack('pagnottoVert',2,.575,.719,1,-.124);
  stack('coulis',3,.352,.689,1,.043);
  stack('beet',3,.621,.707,1,.012);
}

export function convenience(stack) {
  for(let j=0;j<4;j++){
    const d=.061+j*.082;
    for(let i=0;i<7;i++){
      if(.092+i*.085 < .041+(d+.038)*Math.tan(Math.PI/8))continue;
      stack(i<4||i===4&&j>2?'gazpacho':'courgette',0,.092+i*.085,d,1,.036*Math.cos(2*i+j));
    }
  }
  for(let j=0;j<5;j++)for(let i=0;i<[15,15,14,11,9][j];i++) {
    stack(i<4?'orangeDrink':i<8?'lemonDrink':'citrusDrink',0,.689+i*.074+.002*Math.sin(i+j),
      .051+j*.072+.001*Math.cos(i*5+j),1,.52*Math.sin(4*i+j));
  }
  stack('italienne',1,.329,.489,3,-.015);
  for(let i=0;i<4;i++) {
    stack('bleu',1,.458+i*.07,.487,1,.015*Math.sin(i));
  }
  for(let i=0;i<14;i++){
    const x=.754+i*.07+(i>=5?.059:0);
    const kind=i<5?'trancheRose':i<7?'trancheVerte':i<9?'trancheBleue':'trancheOrange';
    stack(kind,1,x,.491+.009*Math.cos(i),1,.034*Math.sin(i));
    if(i%4!==3)stack(kind,1,x,.678,1,.031*Math.sin(2*i));
  }
  for(const [i,name] of ['pagnotto','pagnottoRouge','pagnottoThon','pagnottoThon','pagnottoRose','pagnotto'].entries()){
    stack(name,2,.352+i*.163,.569+.009*Math.cos(i),1,.061*Math.sin(i*5));
    if(i>0)stack(name,2,.352+i*.163,.723+.005*Math.cos(i),1,-.089*Math.sin(i*3.3));
  }
  for(let i=0;i<5;i++)for(let j=0;j<3;j++){
    if(j===2&&i===4)continue;
    stack('wrap',2,1.316+i*.104,.554+j*.091+.007*Math.cos(i),1,.05*Math.cos(i+j*4));
  }
  for(let i=0;i<11;i++)for(let j=0;j<2;j++){
    const x=.42+i*.126;
    if(j&&i<=1)continue;
    const type=['beet','beet','slaw','carotte','carotte','slaw','slaw','slaw','lentil','lentil','lentil'][i];
    stack(type,3,x,.695+j*.134+.005*Math.cos(3*i+j),j?2+i%2:[2,1,1,2,1,3,1,2,1,2,1][i],.067*Math.cos(i+j));
  }
}

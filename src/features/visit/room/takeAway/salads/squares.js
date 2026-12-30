import { Serving, skin, orange, blend, curve } from './serving.js';
import { minced } from './cups.js';
import { tau } from '../../../model.js';
import { diced, iceberg, sesame, slices, squareSpread } from './garnishes.js';

const {sin,cos,abs,max}=Math;

// Two photographed compositions share cut, curled iceberg leaves.
// Preserve their visible colours without guessing a retail product name.
function rosy(g){
  iceberg(g,14);
  squareSpread(g,87,63,(x,z,r,i)=>{
    diced(g,x,g.between(14.6,20),z,g.between(3.42,6.41),i%8?'green':'pink',tau*g.rand());
  });
  const pieces=[
    [-61,-42,1],[-48,-38,1],[-38,-44,1],[-12,-40,0],[22,-42,1],[37,-43,1],[46,-56,0],[57,-41,0],
    [-51,-9,0],[-52,5,0],[-36,1,1],[-22,8,1],[-25,-14,1],[8,-12,0],[21,4,1],[43,-12,1],[58,7,0],
    [-55,43,1],[-41,52,1],[-24,40,0],[-2,17,1],[5,33,1],[26,21,0],[42,31,0],[45,10,0],[54,54,1],
  ];
  for(const [x,z,pale] of pieces) {
    const r=g.between(6.95,8.6);
    diced(g,x,g.between(23.1,26.4),z,r,pale?'pale':'pink',g.between(-1.28,1.51));
  }
}

function darkSeeds(g){
  iceberg(g,15);
  g.group('garniture');
  squareSpread(g,53,65,(x,z,r,i)=>{
    const u=g.between(5.7,9.8);
    const tint=g.pick([0xffd63e,0xf8d45e,0xb8c650,0xd8d460,0x9cbd40,0xace049]);
    g.piece(x,g.between(13.7,23.2),z,u,5.7,u*.85,tint,skin.avocado,
      {angle:g.rand()*tau,cols:11,rows:6,shape:.48,tilt:g.between(-.52,.42),rough:.095});
  });
  slices(g,-18,26.1,-18,17,16,-.26);
  slices(g,11,26.5,-13,16,16,-.26);
  slices(g,37,26.6,-9,12,15,-.39);
  slices(g,20,27.5,20,28.4,15,-.22);
  slices(g,46,25.1,28,13,16,-.29);
  slices(g,-37,23.9,55,23,10,-.42);
  sesame(g,[[-8,-15,107,21,14],[13,-6,42,20,10],[18,21,128,24,13]],38.8);
}


// Follow the cut rings with a round, thin cross-section. Slightly offset
// successive layers, with a missing arc where the outer skin has opened.
function onion(g,x,y,z,radius,width,yaw,stretch=1,arc=1){
  const phase=tau*g.rand(), c=cos(yaw),s=sin(yaw);
  g.patch(10,42,(u,v)=>{
    const a=v*tau*arc,b=u*tau;
    const widthAt=width*(arc===1?1:.68+.33*sin(Math.PI*v));
    const r=radius+1.02*sin(3*a+.77*phase)+.33*cos(7*a+phase)+widthAt*curve(cos(b),.42);
    const dx=r*sin(a),dz=stretch*r*cos(a);
    const dy=.81*curve(sin(b),.38)+1.42*cos(2*a+phase)+dx*.07+.83*cos(b)*sin(3*a+phase);
    const tint=blend(0xded7bf,0xfff1d9,.51+.23*cos(a*3+phase)+.19*sin(b*3));
    return [x+c*dx+s*dz,y+dy,z+c*dz-s*dx,
      tint,.74+.11*sin(b)+.097*cos(8*a+phase),skin.onion,u,v];
  },{caps:arc!==1,medium:2,distant:4});
}

function darkLentils(g) {
  g.group('lentilles');
  const brown=[0x473123,0x65432c,0x59432e,0x71543a,0x755838,0x3e271e,0x573b26,0x4a311d];
  const surface=(x,z,r)=>21-4.6*r*r+2.31*sin(x*.073-z*.057)+1.42*cos(z*.159+x*.053);
  g.bed(0,0,73,73,4.6,(x,z,r)=>surface(x,z,r)-2.3,0x442917,skin.lentil,{shape:.47,wave:.83});
  squareSpread(g,1030,72,(x,z,r,i)=>{
    const size=g.between(2.31,3.36);
    g.piece(x,surface(x,z,r)+g.between(-1.4,1.52),z,size,g.between(1.42,2.05),size*.91,
      g.pick(brown),skin.lentil,{cols:7,rows:4,shape:.81,rough:.14,pitch:g.between(-.72,.76),
        tilt:g.between(-.25,.28),medium:i%3?2:0,distant:i%7?0:4,
        deform(p,X,Y,Z){p[1]-=max(0,Y)*max(0,1-X*X-Z*Z)*.29;},
      });
  });
  squareSpread(g,51,63,(x,z,r,i)=>{
    diced(g,x,surface(x,z,r)+.54,z,g.between(2.43,4.31),i%3===0?'pink':'green',tau*g.rand());
  });
  g.group('carottes');
  squareSpread(g,34,52,(x,z,r,i)=>{
    const a=g.between(-1.66,1.62);
    g.strip(x,surface(x,z,r)+g.between(.84,4.4),z,a,g.between(38,93),g.between(1.54,2.88),
      g.pick(orange),skin.carrot,{steps:11,bend:g.between(-11,12),slope:g.between(-8.2,7.4),
        twist:g.between(-1.69,1.33),depth:1.05,distant:i%2?3:0});
  });
  for(const [x,z] of [[-52,-45],[-29,-38],[1,13],[25,-34],[-8,35],[54,38],[-59,53],[51,-33]]){
    diced(g,x,surface(x,z,.5)+3.37,z,5.26,'pink',g.rand()*tau);
  }
  g.group('oignons');
  for(const [x,z,r,w,a] of [[-42,-17,16,.84,-.43],[39,9,18,.76,.23],[4,-48,13,.72,-.18],[-18,31,12,.74,.27]]){
    const y=surface(x,z,.61)+5.34;
    onion(g,x,y,z,r,2.29,a,w);
    onion(g,x-1.2,y+.58,z+.82,r-3.27,2.18,a,w,.92);
    onion(g,x+1,y-.21,z,r-6.41,2.13,a,w,.96);
  }
  onion(g,24,27,47,15,1.1,1.35,.79,.58);
  g.group('lentilles dessus');
  for(const [x,z] of [[39,6],[42,9],[-51,-11],[-30,36],[6,-56]]){
    g.piece(x,surface(x,z,.51)+6.28,z,2.63,1.58,2.53,g.pick(brown),skin.lentil,{pitch:.43});
  }
}

function chickpeas(g) {
  const grains=[0xffc063,0xfab961,0xf6b34d,0xf0c17d,0xffd087,0xffda95,0xffcd75];
  const contour=(x,z,r)=>24-5*r*r+2.05*cos(x*.126+.6)+2.43*sin(z*.112-x*.056);
  g.group('pois chiches');
  g.bed(0,0,67,68,4.6,(x,z,r)=>contour(x,z,r)-4,0x996029,skin.chickpea,{shape:.55});
  squareSpread(g,316,70,(x,z,r,i)=>{
    const y=contour(x,z,r)+g.between(-4.56,4.41);
    const w=g.between(4.44,5.79);
    const color=g.pick(grains);
    g.piece(x,y,z,w,w*.96,w*.93,color,skin.chickpea,{
      cols:12,rows:7,shape:.81,rough:.124,pitch:g.between(-.56,.51),tilt:g.between(-.26,.25),
      medium:3,distant:i%2?4:0,
      deform(p,X,Y,Z){
        const beak=1.81*max(0,.76*Y+.51*Z-.17*X)**6;
        p[0]-=.42*beak;
        p[1]+=beak-.84*max(Y,0)*Math.exp(-19*X*X);
        p[2]+=.67*beak;
        p[4]*=1-.143*Math.exp(-29*X*X)*max(0,Y);
      },
    });
  });
  // Smaller, partly hidden grains at the bottom break the exposed edge
  // of the pile where it meets the black tray.
  g.group('bord');
  for(let i=0;i<128;i++){
    const a=tau*i/128, r=g.between(63.7,71.8)/(abs(sin(a))**5+abs(cos(a))**5)**.2;
    g.piece(r*cos(a),g.between(9,15.7),r*sin(a),5.1,5,4.84,g.pick(grains),skin.chickpea,
      {cols:8,rows:5,shape:.76,tilt:g.between(-.32,.51),rough:.18,medium:i%2?0:2,distant:0});
  }
  g.group('touches rouges');
  squareSpread(g,46,66,(x,z,r,i)=>{
    const dark=i%4===0;
    g.piece(x,contour(x,z,r)+2.42,z,dark?6.2:4.7,4.1,4.5,
      g.pick(dark?[0x8d4522,0x955122]:[0x8b0018,0xc20723,0xa00c23]),dark?skin.lentil:skin.aril,
      {cols:12,rows:7,shape:dark?.91:.58,rough:dark?.19:.12,pitch:g.between(-.32,.45),
        deform(p,X,Y,Z){p[2]*=1-.23*Y;p[1]+=1.2*X*Z;},
      });
  });
  g.group('herbes');
  squareSpread(g,140,68,(x,z,r,i)=>{
    const h=contour(x,z,r);
    const k=g.pick([0x184403,0x24550b,0x133b09,0x2f501a,0x287210]);
    g.strip(x,h+4.2,z,g.rand()*tau,g.between(9,31),g.between(3.72,8.24),k,skin.spinach,
      {steps:7,bend:g.between(-4.92,4.83),slope:g.between(-5,5),twist:g.between(-2.86,2.36),depth:.51,distant:i%2?0:3});
  });
  minced(g,'persil',113,71,71,38.5);
}

function paleSauce(g){
  g.group('sauce jaune');
  const h=(x,z,r)=>18.76+1.6*sin(x*.17+z*.051)+2.66*cos(z*.14)+2*sin(x*.036+z*.037)-r*r*4;
  g.bed(1,0,73,71,4.72,h,0xe4ad39,skin.sauce,{shape:.56,wave:1.7});
  const tints=[0xffcd4b,0xffdf84,0xf4bd4f,0xf6bf46,0xffe39d,0xffe7a4];
  squareSpread(g,108,66,(x,z,r,i)=>{
    const size=g.between(6,15);
    g.piece(x,h(x,z,r)+g.between(-5.17,3.6),z,size,g.between(3.72,7.15),size*.77,
      g.pick(tints),skin.sauce,{cols:14,rows:7,tilt:g.between(-.38,.39),pitch:g.between(-.32,.33),
        shape:.68,rough:.31,distant:i%2?0:4});
  });
  g.group('lamelles claires');
  for(const [x,z,w,l,a] of [
    [-48,-39,20,11,.5],[-49,-54,17,8,-.22],[-16,-42,14,10,-.64],[12,-52,19,12,-.19],[32,-14,26,10,-.37],
    [-38,-19,21,10,1.12],[-45,4,16,12,.97],[-45,24,22,9,1.06],[-53,43,18,9,.66],
    [8,23,16,9,.65],[31,28,19,13,.5],[26,48,23,10,.12],[42,-51,14,11,.49],
  ]){
    const top=h(x,z,.49)+6.02;
    g.piece(x,top,z,w,g.between(4,6.9),l,g.pick([0xffe397,0xffd065,0xffd973,0xfed447]),skin.sauce,
      {angle:a,cols:22,rows:10,rough:.13,shape:.47,tilt:g.between(-.24,.19),
        deform(p,X,Y,Z){
          p[1]+=2.73*(X*X-.5)+1.04*cos(X*17+1.31*Z);
          p[2]*=1+.18*X;
          p[4]*=.91+.074*sin(18*X+Z);
        }});
  }
  g.group('nappage');
  squareSpread(g,33,60,(x,z,r)=>{
    g.piece(x,h(x,z,r)+6.24,z,g.between(8,16),g.between(1.73,3.71),g.between(10,21),
      g.pick([0xffbf31,0xffdc71,0xf4c251]),skin.sauce,
      {cols:16,rows:6,shape:.77,rough:.32,tilt:g.between(-.36,.41),pitch:g.between(-.21,.31)});
  });
  g.group('morceaux verts');
  g.scatter(22,-1,2,62,54,(x,z,r,i)=>{
    const d=g.between(3.82,10.96);
    g.piece(x,h(x,z,r)+6.19,z,d,3.6,d*.64,
      g.pick([0x788735,0xa6a144,0xa79634,0x99a32e]),skin.sauce,
      {cols:10,rows:6,shape:.54,rough:.22,pitch:.24,tilt:g.between(-.41,.42)});
  });
  minced(g,'fines herbes',76,63,65,38.8);
}

const recipes=[darkLentils,rosy,darkSeeds,paleSauce,chickpeas];
export function squareTray(piece,size){
  const g=new Serving(piece);
  recipes[piece.variant](g);
  return g.finishIn(size);
}

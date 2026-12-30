import { tau } from '../../../model.js';
import { skin, blend } from './serving.js';
import { surfaceSupport } from './support.js';

const {sin,cos,abs,max,exp,pow,hypot}=Math;

// Deform an even disk into a loose rounded square. Preserve jitter in
// both coordinates, including the area near the corners of a black tray.
export function squareSpread(g,count,radius,emit) {
  g.scatter(count,0,0,1,1,(x,z,r,i)=>{
    const s=radius*pow(hypot(x,z)/max(.0001,abs(x),abs(z)),.78);
    emit(s*x,s*z,r,i);
  });
}

const ice=[0xf3eeab,0xffef99,0xd8e076,0xe8ed97,0xbed865,0xbad252,0x94c025,0x7ab323];
export function leaf(g,x,y,z,a,w,l,tint,spin=0){
  const phase=g.rand()*tau, c=cos(a),s=sin(a),fold=g.between(-.24,.29);
  function point(q,t,rib=0){
    const edge=1+.09*sin(9*t+phase+q)+.037*sin(23*t+3*q);
    const delta=sin(7.66*q+phase)*2+1.43*cos(15*q-1)*(t-.5);
    const dx=q*w*.5*edge*(.94+.15*t)+.16*l*t*sin(3*t+phase);
    const dz=l*(t-.5)+delta;
    const dy=.145*w*q*q+fold*dz+spin*dx+3*cos(3*t+phase)+
      abs(q*t)*(2.91*sin(13*t+4*q)+1.22*cos(8*q+28*t))+rib;
    return [x+c*dx+s*dz,y+dy,z+c*dz-s*dx];
  }
  g.patch(12,10,(u,t)=>{
    const q=2*u-1,edge=abs(q);
    const shade=.88+.075*cos(5*t+phase)+.1*edge;
    return [...point(q,t),blend(tint,0xfffaea,.52*exp(-6*q*q)+.13*(1-t)),shade,skin.greens,q,t];
  },{wrap:false,medium:3,distant:5});
  g.patch(5,7,(u,v)=>{
    const t=v*.87, k=1-.82*t;
    return [...point(sin(u*tau)*.116*k,t,.46+.76*k*cos(tau*u)),
      0xfbf1c1,.89+.09*cos(7*u),skin.rib,sin(tau*u),t];
  },{distant:0});
}

export function iceberg(g,level=15){
  g.group('feuilles');
  g.bed(0,0,67,68,4.5,level-5,0xa0b54e,skin.greens,{shape:.51});
  squareSpread(g,91,66,(x,z,r,i)=>{
    const a=tau*g.rand();
    const tint=g.pick(ice.slice(i%4===0?4:0));
    leaf(g,x,level+g.between(-4.5,4.1)+5*r**3,z,a,g.between(17,33),g.between(23,46),tint,g.between(-.42,.4));
  });
}

export function sesame(g,patches,ceiling){
  const land=surfaceSupport(g,ceiling,4);
  g.group('sésame');
  for(const [x,z,n,w,d] of patches){
    g.scatter(n,x,z,w,d,(a,b,r,i)=>{
      const dx=x+(a-x)*(.42+.67*r),dz=z+(b-z)*(.42+.67*r);
      const black=g.rand()<.67;
      const tint=g.pick(black?[0x1e121c,0x100e16,0x251723]:[0xd29548,0xf6c77e,0xf3c787]);
      land(()=>g.piece(dx,0,dz,g.between(.84,1.15),.59,g.between(1.32,2.23),tint,skin.sesame,{
        rows:4,cols:7,tilt:g.between(-.31,.29),pitch:g.between(-.42,.37),shape:.87,distant:i%4===0?3:0,
        deform(p,X,Y,Z){p[0]*=1-.31*Z;p[1]+=.23*Z*Z;},
      }));
    });
  }
}

export function diced(g,x,y,z,r,type,a,options={}){
  const pink=type==='pink', pale=type==='pale';
  const tint=g.pick(pink?[0xfcbdad,0xebb3a2,0xffcec1,0xe8a89d]:
    pale?[0xffda76,0xffc95a,0xfdd269,0xffe797]:[0xa39e43,0xb7b960,0x9b9d4d,0xb5c064]);
  const kind=pink?skin.pink:pale?skin.pale:skin.cucumber;
  const {tilt=g.between(-.58,.57),pitch=g.between(-.49,.51)}=options;
  g.start({kind:type,position:[x/1000,y/1000,z/1000],rotation:[tilt,a,pitch]});
  const wx=g.between(.78,1.08),wz=g.between(.74,1.19);
  g.piece(0,0,0,r*wx,.91*r,r*wz,tint,kind,{
    angle:0,shape:pale?.24:.28,cols:16,rows:8,rough:.026,
    deform(p,X,Y,Z) {
      p[1]+=(pink?.26:.15)*sin(3*X+Z*5);
      p[0]+=.47*Z;
      if(pale)p[1]-=max(0,Y)*1.23*exp(-31*((X+.66)**2+(Z-.31)**2));
      if(!pink&&!pale&&Z>.91)p[3]=0x727829;
    },
  });
  g.matrix.identity();
}

export function slices(g,x,y,z,w,d,angle,options={}){
  const {height=6,tilt=.024,pitch=-.018,colour=0xffbd8d}=options;
  g.group('lamelles');
  const flip=g.sign();
  g.piece(x,y,z,w,height,d,colour,skin.slice,{
    angle,tilt,pitch,shape:.47,rows:13,cols:32,rough:.043,
    deform(p,X,Y,Z){
      p[0]+=flip*2.13*Z*Z;
      p[1]+=.91*cos(4*X+2*Z)+.53*sin(X*9+Z);
      p[2]*=1-.104*X;
      const mark=cos(11*X+Z*1.2+Z*Z*2.37);
      p[1]-=.45*max(0,mark)**4;
      p[3]=blend(colour,0xf7d6ae,.093+.132*mark);
      p[4]*=.945+.069*cos(Z*3+Y);
    },
  });
}

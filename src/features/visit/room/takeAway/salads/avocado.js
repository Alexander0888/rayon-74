import { tau } from '../../../model.js';
import { Serving, blend, clamp, skin } from './serving.js';
import { surfaceSupport } from './support.js';

const {sin,cos,abs,exp,sqrt,PI,hypot,pow} = Math;

// One large Batavia leaf with a pale fan of ribs below the two fruits.
// Keep the folds low where the rind rests and let the fringe rise.
function batavia(g) {
  const phase=g.rand()*tau;
  g.group('batavia');
  const sample=(a,v)=>{
    const x=sin(a),z=cos(a);
    const radius=v*(68+3*sin(4*a+phase)+2*sin(9*a))/pow(x**8+z**8,.125);
    const wrinkle=sin(12*a+v*4+phase)+.5*sin(39*a+v*11)+.33*sin(49*a-v*3);
    const frill=pow(v,4.3),curve=frill*(.67+.25*sin(5*a+phase));
    const r=radius+curve*(4.1*wrinkle+2.4*sin(13*v+a*9));
    const y=6.1+v*1.1+sin(7*v+phase)*.94+curve*(22+8*wrinkle+5*sin(17*v+7*a));
    const dark=blend(0x49870b,0x91c41b,.52+.23*cos(11*a+v)+.24*sin(6*a+phase));
    return [r*x,y,r*z,blend(0xe6ed9f,dark,Math.min(v*1.4,1)),
      .74+.23*v+.09*wrinkle,skin.greens,.85*sin(7*a+1.8*v),v];
  };
  g.patch(200,22,(u,v)=>sample(tau*u,1.001-v),{caps:false,medium:2,distant:5});
  for(let i=0;i<10;i++){
    const a=i*tau/10+.05;
    g.patch(6,14,(u,v)=>{
      const [x,y,z]=sample(a+.07*sin(v*2.2),v*.89);
      const r=(1-v*.96)*2.9;
      return [x+r*cos(a)*sin(u*tau),y+.28*r*cos(u*tau),z-r*sin(a)*sin(u*tau),
        blend(0xe8edbb,0x84b518,v),.93,skin.rib,u,v];
    },{medium:2,distant:0});
  }
  // Curled margins visible along the corners of the black tray.
  for(let i=0;i<13;i++) {
    const a=i*tau/13+phase;
    g.patch(22,12,(u,v)=>{
      const w=2*u-1, angle=a+.35*w*(.47+v*.53);
      const [x,,z,base]=sample(angle,.69+v*.31);
      const edge=1.82*sin(14*u+7*v+phase)+.974*sin(26*u-11*v);
      const lift=1.2+.27*sin(4*angle)+.1*cos(5*v);
      const y=7+v*lift*(16+4.6*w*w+1.65*edge)+3*sin(4*u+4*v)*v;
      return [x+edge,y,z+2*edge,base,.81+.13*cos(w*4+v*16),skin.greens,w,v];
    },{wrap:false,medium:2,distant:4});
  }
}

// Sweep a ridged body around a partial arc, tapering through the tail.
// Adjacent fleshy segments remain joined at their narrow ends.
export function prawn(g,x,y,z,angle,scale=1,dressed=true){
  const c=cos(angle),s=sin(angle),phase=g.rand()*tau;
  const shell=dressed?0xf18b68:0xf68260;
  const meat=dressed?0xffdfc6:0xffdfc6;
  g.patch(12,28,(u,v)=>{
    const a=v*3.88-1.94, t=u*tau;
    const segment=.85+.15*sin(PI*7*v)**2;
    const r=scale*(3.8+2.1*sin(v*PI)-2.33*v)*segment*pow(sin(v*3.12+.009),.27);
    const d=scale*(7.4+.52*cos(v*5))+r*cos(t);
    const X=d*sin(a),Z=d*cos(a)-3.6*scale;
    const band=.5+.5*cos(v*14*PI+.9*sin(t));
    const tinge=.08+.46*band+.21*cos(t+phase)+.13*sin(a*2);
    return [x+X*c+Z*s,y+r*sin(t)+scale*(.52*sin(a*1.8)-v),z+Z*c-X*s,
      blend(meat,shell,tinge),.92+.07*segment,skin.fish,u,v];
  },{medium:2,distant:4});
}

function half(g,side) {
  const n=g.variant, x=side*34.7, z=side*(n?9:5);
  const turn=(n?-.19:.085)+g.between(-.04,.04);
  const c=cos(turn),s=sin(turn),tilt=side*(n?.185:.107);
  const phase=g.rand()*tau;
  const pose=(X,Y,Z)=>[x+c*X+s*Z,Y+tilt*X,z+c*Z-s*X];
  const width=g.between(30.1,31.8),length=g.between(54,57);
  const cut=34.5+g.rand()*1.4;
  const pit=-10.6;
  const edge=a=>{
    const l=cos(a),r=1+.015*sin(6*a+phase)+.008*cos(11*a);
    return [width*sin(a)*(1-.254*l)*r,length*l*r];
  };
  g.group('peel');
  g.patch(72,20,(u,v)=>{
    const a=tau*u, t=.007+v*1.564;
    const [dx,dz]=edge(a);
    const grain=g.rand()-.5;
    const r=sin(t)*(1+.006*sin(7*a+4*t)+.011*grain);
    const Y=cut-(cut-7.4)*cos(t)+grain*.43;
    return [...pose(r*dx,Y,dz*r+pit*(1-r)),blend(0x1f1516,0x503729,g.rand()*.8),
      .87+.32*grain,skin.rind,u,v];
  },{caps:false,medium:2,distant:4});
  g.group('avocado');
  g.patch(86,38,(u,v)=>{
    const a=u*tau,[dx,dz]=edge(a);
    const r=1-v*.999;
    const X=dx*r,Z=dz*r+pit*(1-r);
    // Concave stone socket cut into the butter-coloured flesh.
    const bowl=clamp(1-(X/20.2)**2-((Z-pit)/22)**2,0,1);
    const cutMark=.095*sin(Z*2.4+phase)+.04*cos(X*3.51);
    const Y=cut+.08-14.6*sqrt(bowl)+cutMark;
    let pigment=blend(0xffedb2,0xeaca7a,.54+.44*cos(5*a*r));
    pigment=blend(pigment,0x94b734,pow(r,3.12));
    if(r>.835)pigment=blend(pigment,0x386014,(r-.835)*6.4);
    if(r>.966)pigment=0x38231b;
    if(r<.935&&g.rand()>.968)pigment=blend(pigment,0x94712c,g.between(.13,.33));
    return [...pose(X,Y,Z),pigment,.975+.043*cos(a*3+v*11),skin.avocado,X/width,Z/length];
  },{caps:false,medium:2,distant:4});
  // Cocktail dressing follows the socket, with visible peaks between
  // individual shrimp. No stone geometry is left under this filling.
  g.group('cocktail');
  g.patch(48,18,(u,v)=>{
    const a=u*tau, p=v*PI, r=sin(p)*(.97+.064*sin(a*6+phase)+.027*cos(a*12));
    const X=21*r*sin(a), Z=23*r*cos(a);
    const Y=cut-3.7-9.8*cos(p)+.69*sin(4*a+p)*r;
    return [...pose(X,Y,Z+pit),blend(0xffb78c,0xdc7850,.4+.18*sin(a*7)),.93,skin.sauce,u,v];
  },{medium:2,distant:4});
  g.group('crevettes');
  for(let i=0;i<5;i++) {
    const a=i*1.5708+phase, r=i?g.between(12.5,16.3):0;
    const [X,Y,Z]=pose(r*sin(a),cut+(i?g.between(3.7,6.2):8.7),pit+r*cos(a));
    prawn(g,X,Y,Z,turn-a+g.between(-.66,.66),g.between(.86,1.11));
  }
  return pose(0,0,pit);
}

export function avocadoTray(piece,size) {
  const g=new Serving(piece);
  batavia(g);
  const centers=[half(g,-1),half(g,1)];
  const rest=surfaceSupport(g,50.8,6);
  g.group('aneth');
  for(const [x,,z] of centers)g.scatter(58,x,z,16,17,(u,v,r,i)=>{
    const angle=g.rand()*tau;
    rest(()=>g.strip(u,0,v,angle,g.between(1.2,4.65),g.between(.18,.53),g.pick([0x234721,0x36541c,0x456022]),
      skin.stalk,{depth:.26,bend:g.between(-.45,.45),lift:.12,steps:3,distant:0,medium:i%3?2:0}));
  });
  return g.finishIn(size);
}

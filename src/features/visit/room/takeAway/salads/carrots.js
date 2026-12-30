import { Serving, clamp, skin } from './serving.js';
import { tau } from '../../../model.js';
const {sin,cos,min,max,hypot}=Math;
const colours=[0xff9312,0xff9b0a,0xffb11d,0xff8205,0xffa20a,0xff7203,0xff8b0d];

// Taper follows the cup wall, leaving clearance for both the foot and rim.
function radius(y,h) {
  return 47.7+6.1*clamp((y-3)/(h-15),0,1);
}

export function carrotPot(piece,size) {
  const g=new Serving(piece), h=1000*size.height,tall=piece.type==='carottes250';
  const level=(tall?[106,114,99]:[53,58,56])[piece.variant];
  const phase=g.rand()*tau;
  const crown=(x,z)=>{
    const r=hypot(x,z)/54;
    return level+2.65*sin(x*.094+phase)+1.72*cos(z*.16+phase)+1.13*cos(.24*x-.15*z)-6.8*r*r;
  };
  g.group('grated core');
  g.patch(72,30,(u,v,i,j)=>{
    const a=tau*u,s=sin(a),c=cos(a);
    const t=min(1,j/18);
    const reach=j<=18?1:(30.01-j)/12;
    const x=50*reach*s,z=50*reach*c;
    const height=crown(x,z)-3.1;
    const y=2.7+(height-2.7)*t;
    const r=(radius(y,h)-3.2+g.between(-1.1,1.2))*reach;
    return [s*r,y,c*r,g.pick([0xff8c0a,0xff8502,0xff890a,0xff9a05]),g.between(.82,1.03),skin.carrot,u,v];
  });

  // Strands trapped against the transparent wall. Follow arcs of the
  // container instead of cutting the ends off with a cylindrical mask.
  g.group('julienne on wall');
  const count=tall?1700:840;
  for (let j=0;j<count;j++) {
    const a=j*2.399963+phase;
    const r=radius(level,h);
    const maxY=crown(sin(a)*r,cos(a)*r);
    const length=g.between(10,33),angle=g.between(-1.47,1.47);
    const col=g.pick(colours), w=g.between(.72,1.37), thick=g.between(.29,.61);
    const stray=j<9;
    const slope=sin(angle),arc=cos(angle);
    const band=min(maxY*.39,3+Math.abs(slope)*length*.5);
    const y0=stray?maxY-2:g.between(max(3,band-6),maxY-band+6);
    const offset=g.between(-3.55,.16), swing=g.between(-4.5,4.5), bend=g.between(-2.2,1.17);
    const twist=g.between(-1.4,1.4);
    g.patch(4,4,(u,v,i)=>{
      const t=v-.5, bow=1-4*t*t, roll=t*twist;
      const A=(i===0||i===3?-1:1)*w*(1-.83*t*t);
      const B=(i<2?1:-1)*thick;
      const lane=A*cos(roll)-B*sin(roll)+swing*bow;
      const y=max(2.42,y0+t*length*slope+arc*lane+sin(v*tau+phase+j)*.66);
      const d=radius(y,h)+offset+A*sin(roll)+B*cos(roll)+bend*bow;
      const phi=a+(t*length*arc-lane*slope)/r;
      return [sin(phi)*d,y,cos(phi)*d,col,(i<2?1.12:.85)*(.86+.24*y/level),skin.carrot,v,u];
    },{medium:j%2===0?2:0,distant:j%9===0?3:0});
  }
  g.group('loose strands');
  for(let j=0;j<790;j++){
    const a=tau*g.rand(), r=47*Math.sqrt(g.rand());
    const x=r*cos(a),z=r*sin(a);
    const angle=g.between(-1.85,1.85)+.32*sin(x*.1)+phase;
    g.strip(x,crown(x,z)+g.between(-4,2.4),z,angle,g.between(12,36),g.between(1.3,2.45),
      g.pick(colours),skin.carrot,{bend:g.between(-5.3,5.3),slope:g.between(-5.1,5.1),
        steps:5,medium:j%2?0:2,distant:j%10?0:3});
  }
  return g.finishIn(size);
}

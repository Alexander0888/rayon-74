import { randomSource, tau } from '../../../model.js';
import { FoodGeometry, blend, surface } from '../../saladBowls/foodGeometry.js';
import { insideRadius, lidClearance } from '../../saladBowls/dimensions.js';
import { contactLight } from '../../saladBowls/contact.js';
import { cherry, mozzarella } from '../../saladBowls/bianca.js';
export const skin = {
  ...surface, lentil:14, corn:15, carrot:16, chicken:17, toast:18, shaving:19, grain:20,
  pasta:21, cucumber:22, olive:23, rind:24, avocado:25, fish:26, rice:27, sesame:28, sauce:29, spinach:30, bresaola:31,
  pink:32, pale:33, slice:34, chickpea:35, onion:36, aril:37,
};

const {sin, cos, sqrt, abs, min, max, pow, hypot} = Math;
export const clamp = (n,low,high) => min(high,max(low,n));
export const curve = (t,power) => Math.sign(t)*pow(abs(t),power);

// One mesh per serving. Coordinates are local mm until FoodGeometry packs
// them into the three shared index ranges used by the shop renderer.
export class Serving extends FoodGeometry {
  constructor(piece) {
    super();
    this.type=piece.type;
    this.variant=piece.variant;
    this.rand=randomSource([...piece.type].reduce((n,c)=>31*n+c.charCodeAt(0),28)+piece.variant*9241);
  }
  between(a,b) { return a+this.rand()*(b-a); }
  pick(values) { return values[Math.floor(this.rand()*values.length)]; }
  sign() { return this.rand()<.5 ? 1 : -1; }

  group(kind) {
    this.start({kind,position:[0,0,0],rotation:[0,0,0]});
  }

  // Disperse a complete layer over an elliptical region without clumps
  // of coincident centres or repeating rows of equally spaced kernels.
  scatter(count,x,z,w,d,emit,twist=0) {
    const a=this.rand()*tau, c=cos(twist),s=sin(twist);
    const jitter=.6/sqrt(count);
    for (let i=0;i<count;i++) {
      const r=sqrt((i+.4)/count), u=a+i*2.39996322973;
      const dx=w*(sin(u)*r+jitter*(this.rand()-.5));
      const dz=d*(cos(u)*r+jitter*(this.rand()-.5));
      emit(x+dx*c+dz*s,z+dz*c-dx*s,r,i);
    }
  }

  // A closed, irregular grain, curd or cut portion. Flattened profiles
  // keep the sliced edges. The poles are small rings with end caps.
  piece(x,y,z,rx,ry,rz,tint,kind,opts={}) {
    const { angle=this.rand()*tau, pitch=0, tilt=0, shape=1, rough=.08,
      cols=8, rows=5, distant=4, medium=2, deform, shade=1 }=opts;
    const c=cos(angle),s=sin(angle),phase=tau*this.rand();
    this.patch(cols,rows,(u,v,i,j)=>{
      const a=u*tau,t=(v-.5)*3.095;
      const r=pow(cos(t),shape)*(1+rough*(.47*sin(3*a+phase+v)+.33*cos(5*a-2*v)+.2*sin(9*a+4*v)));
      const X=curve(sin(a),shape)*r, Z=curve(cos(a),shape)*r, Y=curve(sin(t),shape);
      const P=[rx*X,ry*Y,rz*Z,tint,shade*(.73+.26*v+.045*sin(4*a+phase+7*v)),kind,X,Z];
      if (deform) deform(P,X,Y,Z,i,j,u,v);
      const [dx,dy,dz]=P;
      P[0]=x+c*dx+s*dz;
      P[1]=y+dy+dx*tilt+dz*pitch;
      P[2]=z+c*dz-s*dx;
      return P;
    },{medium,distant});
  }

  // Bulk under grains, shredded vegetables or thin slices. Its edge
  // descends to the layer beneath, so the pile is solid at grazing angles.
  bed(x,z,rx,rz,bottom,top,tint,kind,{angle=0,shape=1,wave=1,rows=12,cols=56}={}) {
    const c=cos(angle),s=sin(angle),phase=this.rand()*tau;
    this.patch(cols,rows,(u,v,i,j)=>{
      const a=tau*u, r=j<2?1:(rows-j+.004)/(rows-1);
      // The flat base is triangulated as a fan. Keep it convex so the
      // triangles do not overlap in the valleys of the rippled side.
      const ripple=j===0?1:1+wave*(.045*sin(5*a+phase)+.022*cos(11*a+phase));
      const dx=rx*curve(sin(a),shape)*r*ripple,dz=rz*curve(cos(a),shape)*r*ripple;
      const h=typeof top==='function'?top(dx, dz, r):top;
      const y=j? h+wave*(.72*sin(.31*dx+phase)+.84*cos(.27*dz)+.35*sin(dx+dz)):bottom;
      return [x+dx*c+dz*s,y,z+dz*c-dx*s,tint,(j?.91-.2*r:.52)*this.between(.85,1.12),kind,dx/rx,dz/rz];
    },{medium:2,distant:4});
  }

  // At a distance the narrow edges of a wet strand are sub-pixel.
  // Reuse the two outward corners of each cross-section. The close range
  // still includes its full thickness, twist and both cut ends.
  strand(steps,side,sample,{medium,distant,deform}) {
    const start=this.positions.length/3+side;
    this.patch(4,steps,sample,{medium:0,distant:0,deform});
    function face(range,step){
      if(!step)return;
      for(let j=0;j<steps;j+=step){
        const a=start+j*4, b=start+min(steps,j+step)*4;
        range.push(a,a+1,b+1,a,b+1,b);
      }
    }
    face(this.medium,medium);
    face(this.distant,distant);
  }

  // Flat, slightly twisted julienne. Four sides give the cut a glint
  // along its damp edge, plus thickness in profile.
  strip(x,y,z,angle,length,width,tint,kind,opts={}) {
    const { bend=this.between(-3,3), lift=this.between(-1.5,1.5), slope=0, twist=this.between(-1,1),
      depth=.45*width, steps=5, medium=2, distant=0, limit }=opts;
    const c=cos(angle),s=sin(angle),phase=this.between(-.55,.55);
    this.strand(steps,1,(u,v,i)=>{
      const t=v-.5,bow=(1-4*t*t),roll=t*twist+phase;
      const w=(i<2?-.5:.5)*width*(1-.58*abs(t));
      const h=(i===0||i===3?-.5:.5)*depth;
      const a=length*t,b=bend*bow+w*cos(roll)-h*sin(roll);
      return [x+c*a-s*b,y+lift*bow+slope*t+w*sin(roll)+h*cos(roll),z+s*a+c*b,
        tint,(i===0||i===3?.73:1.06)+.05*sin(t*12),kind,v,u];
    },{deform:limit,medium,distant});
  }

  cut(kind,x,y,z,w,h,d,tilt,yaw,roll=0) {
    const item={kind,position:[x/1000,y/1000,z/1000],rotation:[tilt,yaw,roll],
      size:[w/1000,h/1000,d/1000],seed:Math.floor(this.rand()*0xffffffff)};
    this.start(item);
    ({cherry,mozzarella})[kind](this,item);
    this.matrix.identity();
  }

  finishIn(size) {
    const bowl=size.support==='bowl', cup=size.format==='small'&&size.diameter;
    const floor=bowl?8.45:cup?2.2:4.5;
    const height=bowl?lidClearance()*1000-.52:size.height*1000-(cup?5:2.8);
    const p=this.positions;
    for(let j=0;j<p.length;j+=3) {
      // Ease the lowest grains down to the bottom without flattening
      // multiple layers of the same mesh onto an identical plane.
      const gap=p[j+1]-floor;
      const y=p[j+1]=gap<.25 ? floor+.25/(2-gap/.25) : min(p[j+1],height);
      if(bowl||cup){
        const r=hypot(p[j],p[j+2]);
        const limit=bowl?insideRadius(y*.001)*1000-.65:48.7+6.7*clamp((y-2)/(size.height*1000-14),0,1);
        if(r>limit){
          p[j]*=limit/r;
          p[j+2]*=limit/r;
        }
      }else{
        const lip=y<16?7:8;
        p[j]=clamp(p[j],lip-size.width*500,size.width*500-lip);
        p[j+2]=clamp(p[j+2],lip-size.depth*500,size.depth*500-lip);
      }
    }
    // The bowl occlusion grid covers 225 mm. Keep the oblique projections
    // of the 131 mm pot inside that grid without moving the actual vertices.
    if(cup && height>90){
      const positions=p.slice();
      for(let i=1;i<p.length;i+=3)positions[i]*=90/height;
      contactLight({positions,full:this.full,detail:this.detail});
    } else contactLight(this);
    for(let i=0;i<p.length/3;i++){
      const a=i*4+3, ao=this.detail[a];
      // Transparent pots get light from the side, even under the top layer.
      const side=cup?clamp((hypot(p[i*3],p[i*3+2])-41)/6,0,1):0;
      const lifted=.15+.85*ao;
      this.detail[a]=lifted*(1-side)+side*(.79+.18*ao);
    }
    const mesh=this.finish(this.type+' · '+this.variant);
    mesh.userData.recipe={type:this.type,variant:this.variant};
    return mesh;
  }
}

export const orange=[0xff7002,0xff8704,0xff8408,0xfc6201,0xff7702,0xfc8105,0xff8a0a];
export function shredded(g,x,z,rx,rz,h,count,angle=0) {
  g.group('carrot');
  const crest=r=>h-4*r*r-3*Math.pow(Math.max(0,r-.8)*5,2);
  g.bed(x,z,rx*.945,rz*.945,h-15,(a,b,r)=>crest(r)-2,0xf96903,skin.carrot,{angle,wave:1.5});
  g.scatter(count,x,z,rx,rz,(u,v,r,i)=>{
    g.strip(u,crest(r)+g.between(-1.9,1.6),v,angle+g.between(-1.7,1.7),g.between(9,27),g.between(1.25,2.33),
      g.pick(orange),skin.carrot,{medium:i%2?2:0,distant:i%7?0:3,steps:4,slope:g.between(-2.4,2.4),bend:g.between(-4.7,4.7)});
  },angle);
}

export { blend };

import { Matrix4, Vector3, MathUtils } from 'three';
import { duration } from './rig.js';

const { sin, cos, exp, tanh } = Math;
const { smoothstep } = MathUtils;

// Driven, underdamped bending modes. Evaluate acceleration at the
// stalk and at each blade's centre of mass, including rotation of the
// calyx. Integrate a table once so arbitrary seeks and reverse playback
// never reuse residual velocity from a previous gesture.
export function response(rig, foliage, base) {
  const hz = 90, n = Math.ceil(duration*hz)+2;
  const states = Array.from({length:n},(_,i)=>rig.crownAt(i/hz,new Matrix4()));
  const vectors = states.map(()=>new Vector3());
  const acceleration=new Vector3(), direction=new Vector3();
  function mode(local,axis,scale,frequency,loss,amount,maximum) {
    for(let i=0;i<n;i++) vectors[i].copy(local).applyMatrix4(states[i]);
    const data = new Float32Array(n);
    const decay=exp(-loss/hz), a=cos(frequency/hz), b=sin(frequency/hz)/frequency;
    let position=0, velocity=0;
    for(let i=4;i<n-4;i++) {
      // Centred 89 ms aperture suppresses quantisation of the rod.
      direction.copy(axis).transformDirection(states[i]);
      acceleration.copy(vectors[i-4]).add(vectors[i+4]).addScaledVector(vectors[i],-2);
      velocity-=(hz/16)*amount*acceleration.dot(direction)/scale;
      const next=decay*(position*a+(velocity+loss*position)*b);
      velocity=decay*(velocity*a-(velocity*loss+(frequency**2+loss**2)*position)*b);
      position=next;
      data[i]=maximum*tanh(position/maximum)*(1-smoothstep(i/hz,11.3,12.28));
    }
    return t=>{
      const k=Math.floor(t*hz);
      return data[k]+(t*hz-k)*(data[k+1]-data[k]);
    };
  }
  const axes = [new Vector3(1,0,0),new Vector3(0,0,1)];
  const rotate = new Matrix4(), foot = new Matrix4().makeTranslation(0,base,0);
  const root = new Matrix4().makeTranslation(0,-base,0);
  const stalk = axes.map(axis=>mode(new Vector3(0,base+.031,0),
    axis.clone().cross(new Vector3(0,1,0)),.041,21.8,7.36,.72,.046));
  const blades = foliage.map(({mesh},i)=>{
    const lever = new Vector3(0,.112,.685).applyMatrix4(mesh.matrix);
    const length = new Vector3().setFromMatrixScale(mesh.matrix).y;
    const up = new Vector3(0,1,0).transformDirection(mesh.matrix);
    return mode(lever,up,length,[15.71,12.88,14.22][i],[4.19,3.82,4.37][i],1.54,.088);
  });
  return (t,hinge,offsets)=>{
    hinge.copy(foot);
    for(let i=0;i<2;i++) hinge.multiply(rotate.makeRotationAxis(axes[i],stalk[i](t)));
    hinge.multiply(root);
    for(let i=0;i<3;i++) offsets[i]=blades[i](t);
  };
}

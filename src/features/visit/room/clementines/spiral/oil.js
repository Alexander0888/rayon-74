import { Group, SphereGeometry, Vector3, MathUtils } from 'three';
import { studio } from '../macro/studio.js';
import { peelStart } from '../macro/surface.js';
import { skinPoint } from '../macro/dew.js';
import { crease, seam } from './chart.js';

const liquid = studio + /* glsl */`
  uniform float focus;
  void main() {
    vec3 N=normalize(normalV), V=normalize(toEye);
    vec3 R=reflect(-V,N);
    vec3 T=refract(-V,N,1./1.47);
    float fresnel=.036+.964*pow(1.-saturate1(dot(N,V)),5.);
    vec3 oil=vec3(.129,.073,.009)+vec3(.46,.181,.027)*pow(max(0.,-dot(N,L)),3.);
    oil+=vec3(.27,.14,.038)*pow(max(0.,-T.y),3.);
    vec3 reflected=.12*warm+intensity*(43.*warm*panel(R,.125)+4.3*warm*pow(max(0.,dot(R,L)),8.)
      +13.5*vec3(.88,.94,1.)*pow(max(0.,dot(edge,R)),11.));
    gl_FragColor=printColour(mix(oil,reflected,fresnel));
    gl_FragColor.a=focus*(.79+.21*fresnel);
  }
`;

// A few ruptured oil glands at the very first fold. Ballistic drift
// after emission, then out of the narrow region of acceptable focus.
const glands = [
  [.337,.048,.083,-.039,.042,.006,.47],
  [.382,.073,.129,-.024,.051,.016,.542],
  [.411,.067,.092,-.032,.039,.018,.435],
  [.466,.09,.071,-.018,.048,.012,.486],
  [.492,.102,.106,-.051,.027,.011,.412],
];
const axis = new Vector3(0,1,0);
const { smoothstep:smooth }=MathUtils;

export function spray(parent,add,skin,rig) {
  const group=new Group();
  group.name='Essence du zeste';
  parent.add(group);
  const lenses=glands.map(([time,s,r,x,y,z,duration],i)=>{
    rig.setTime(time);
    const u=peelStart.u-s, v=seam(s);
    const launch=rig.deform(skinPoint(skin,u,v),s,...crease(u,v,s),1);
    const speed=new Vector3(x,y,z).applyAxisAngle(axis,-.899);
    const focus={value:0};
    const mesh=add(group,'Essence '+i,new SphereGeometry(r*.00118,16,12),liquid,{focus},{},false);
    mesh.material.transparent=true;
    mesh.material.depthWrite=false;
    return { mesh,launch,speed,time,duration,focus };
  });
  rig.setTime(0);
  return t=>{
    group.visible=t>.337 && t<.954;
    for(const { mesh,launch,speed,time,duration,focus } of lenses) {
      const dt=t-time;
      mesh.visible=dt>0 && dt<duration;
      const a=dt/duration;
      focus.value=smooth(a,0,.07)*(1-smooth(a,.52,1));
      mesh.position.copy(launch).addScaledVector(speed,dt*(1-.253*dt));
    }
  };
}

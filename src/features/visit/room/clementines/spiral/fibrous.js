import { studio } from '../macro/studio.js';

export const fibrous = studio + /* glsl */`
  uniform highp sampler3D tissue;
  void main() {
    vec3 N=normalize(normalV), V=normalize(toEye);
    vec4 fibre=texture(tissue,local*vec3(.13,.068,.19));
    vec4 speck=texture(tissue,local*.403);
    N=normalize(N+.214*(fibre.xyz-.5)+.114*(speck.zxy-.5));
    float d=dot(N,L), view=saturate1(dot(N,V)), lit=visibility(.00231);
    float through=max(0.,-d)*.39;
    vec3 veil=mix(vec3(.934,.688,.339),vec3(1.,.962,.823),.36+.46*st.y+.163*fibre.r);
    float roll=.32+.046*N.y+.136*max(0.,dot(N,fill));
    float light=saturate1((d+.438)/1.438);
    vec3 diffuse=veil*(roll+(light*warm+through*vec3(1.,.85,.64))*(.28+.81*lit)*intensity);
    diffuse+=.34*veil*max(0.,dot(N,edge));
    diffuse+=.064*pow(1.-view,2.)*warm*lit;
    #ifdef FASCICLE
      // These are wet threads lying in contact with the membrane.
      // Their shaded rims receive orange light from the pulp below.
      float rim=1.-smoothstep(.08,.72,view);
      vec3 filtered=veil*vec3(1.,.708,.451)*(.56+.43*lit);
      diffuse=mix(diffuse,filtered,.41+.28*rim);
      diffuse+=intensity*vec3(.53,.413,.22)*st.y*smoothstep(.62,.94,st.y)*(.74+.26*lit);
    #endif
    gl_FragColor=printColour(diffuse*(.852+.16*speck.x+.132*fibre.w));
  }
`;

// Shading in apple-local millimetres. Like the focus backdrop these shaders
// write display colours directly to the existing (sRGB) tour canvas.
export const vertex = `
  varying vec3 p, n;
  varying vec2 st;
  #ifdef SKIN
    attribute vec4 peel;
    varying vec4 chart;
  #endif
  void main(){
    p = (modelMatrix * vec4(position, 1.)).xyz;
    n = mat3(modelMatrix) * (normal / vec3(dot(modelMatrix[0].xyz, modelMatrix[0].xyz),
      dot(modelMatrix[1].xyz, modelMatrix[1].xyz), dot(modelMatrix[2].xyz, modelMatrix[2].xyz)));
    st = uv;
    #ifdef SKIN
      chart = peel;
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;

const common = `
  varying vec3 p, n;
  varying vec2 st;
  uniform float time, air, detail, cover;
  uniform vec3 zenith, sun, pool;
  uniform mat4 bladeSpace;
  uniform sampler2D grains;
  float noiseAt(vec2 a) {
    return texture2D(grains,(a+.5)/256.).r;
  }
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  vec3 fog(vec3 c, float d){
    float h = sat(.5+dot(normalize(p-cameraPosition),sun)*.5);
    vec3 mist = mix(vec3(.87,.88,.53),vec3(1.,.85,.46),h*h);
    return mix(c,mist,air*(1.-exp(-d*.035))*.88);
  }
  // A tapered blade in the same coordinates as the ornament. Used both
  // for the reflection in the water and the shadow of its ribs on the skin.
  vec2 blade(vec3 start, vec3 ray){
    vec3 a=(bladeSpace*vec4(start,1.)).xyz, b=mat3(bladeSpace)*ray;
    float t = (7.+.49*a.x-a.y-.99*a.z)/(b.y+.99*b.z-.49*b.x+.00001);
    vec3 r=a+t*b;
    float u=r.x/53.;
    float l=pow(max(.0001,sin(3.141593*sat(u))),.78);
    float v=(4.*l+6.*u*u-r.z)/(10.*l+.001);
    return vec2(u,t>0.?v:3.);
  }
  vec3 veins(vec2 uv){
    float a=abs(uv.y);
    float branch=9.*uv.x-1.52*pow(a,1.36)+.15*sin(16.*uv.x+uv.y);
    float rib=1.-smoothstep(.01,.047+.5*fwidth(a),a);
    float line=1.-smoothstep(.003,.032+.4*fwidth(branch),abs(fract(branch)-.5));
    return vec3(rib,line*(1.-sat(a)),1.-smoothstep(.87,1.,a));
  }
`;

export const peel = common + `
  varying vec4 chart;
  uniform sampler2D atlas;
  uniform vec3 tint;
  uniform float neighbour;
  // Random positions and radii, shared by pigment and micro-normal.
  vec3 pores(vec2 uv){
    vec4 seed=texture2D(grains,(floor(uv)+.5)/256.);
    vec2 a=fract(uv)-(.23+.54*seed.xy);
    float r=length(a*vec2(1.,.84))/(.023+.115*seed.z*seed.z);
    return vec3(a,r);
  }
  void main(){
    vec3 eye=cameraPosition-p;
    float d=length(eye);
    eye/=d;
    vec3 N=normalize(n);
    vec2 uv=chart.xy;
    float near=1.-smoothstep(6.,46.,d);
    vec2 island=vec2(fract(uv.x/251.32741),chart.y/210.);
    vec2 tile=(vec2(3.,3.)+.024+.952*island)/vec2(4.,6.);
    vec3 original=sqrt(max(vec3(.001),textureGrad(atlas,tile,dFdx(uv)*.00088,dFdy(uv)*.00088).rgb*tint));
    vec2 w=uv*.61 + vec2(noiseAt(uv*.71),noiseAt(uv.yx*.83))*.34;
    float seed=noiseAt(w*.28)*.57 + noiseAt(w*1.17)*.29 + noiseAt(w*3.41)*.14;
    float silk=noiseAt(w*8.5)*.53 + noiseAt(w*21.)*.29 + noiseAt(w*55.)*.18;
    vec3 point=pores(w*.93);
    vec3 speck=pores(w*4.3+seed*.33);
    float spot=(1.-smoothstep(.43,1.23,point.z))*(1.-smoothstep(.04,.78,fwidth(w.x)));
    float lip=exp(-sq((point.z-1.16)*2.7));
    float pit=max(spot,chart.w);
    float micro=(1.-smoothstep(.26,1.37,speck.z))*near;
    vec2 cell=uv*6.+vec2(noiseAt(w*7.),noiseAt(w.yx*7.));
    float rind=noiseAt(cell+seed*2.);
    float cracks=(1.-smoothstep(.006,.03+fwidth(rind)*.43,abs(rind-.49))) *
      smoothstep(.56,.78,seed)*near*(1.-smoothstep(.05,.31,fwidth(rind)));
    vec3 wax=mix(vec3(.54,.61,.13),vec3(1.,.82,.19),smoothstep(.24,.70,seed+.16*(silk-.5)));
    wax+=vec3(.19,.19,.15)*(silk-.38)+vec3(.07,.025,.035)*rind;
    wax=mix(wax,vec3(.69,.34,.075),.66*lip+.38*cracks);
    wax=mix(wax,vec3(.30,.12,.034),sat(pit*.95+.49*micro));
    vec3 fruit=mix(original,wax,mix(.26,.97,near)*detail+.22*(1.-detail));
    if(neighbour<.5) N=normalize(mix(normalize(p),N,1.-smoothstep(26.,80.,d)*smoothstep(25.,34.,p.z)));
    // Perturb the normal in the tangent plane with sub-millimetre wax.
    vec3 dx=dFdx(p),dy=dFdy(p);
    vec3 a=cross(dy,N), b=cross(N,dx);
    float det=dot(dx,a);
    float bump=.021*silk-.028*spot+.013*lip-.009*micro-.008*cracks;
    vec3 grad=(dFdx(bump)*a+dFdy(bump)*b)*sign(det)/max(1.e-9,abs(det));
    N=normalize(N-clamp(grad,vec3(-.46),vec3(.46))*near*.52);
    float lambert=dot(N,sun), grazing=1.-sat(dot(eye,N));
    float spec=sat(dot(N,normalize(eye+sun)));
    float shadow=1.-smoothstep(8.38,11.45,length((p-pool)-sun*min(dot(p-pool,sun),0.)));
    vec3 ribs=veins(blade(p,normalize(vec3(.07,1.,.21))));
    float leaf=ribs.z*smoothstep(24.,35.,p.y);
    float light=.53+.51*smoothstep(-.42,1.,lambert)+.08*noiseAt(w*.42);
    light*=1.-mix(.21,.68,air)*shadow;
    light*=1.-.25*leaf-.22*ribs.x*leaf-.16*ribs.y*leaf;
    vec3 c=fruit*light;
    c+=vec3(1.,.91,.62)*(.34*pow(spec,52.)+.48*pow(spec,232.)+.14*pow(grazing,3.))*
      (1.-.95*pit)*(1.-.85*leaf);
    c+=vec3(.12,.075,.01)*smoothstep(.16,.87,chart.z);
    c*=mix(vec3(1.),vec3(.55,1.04,.52),max(leaf*.67,cover*.88));
    if(neighbour>.5){
      float reveal=smoothstep(14.34,15.03,time);
      float rim=smoothstep(.14,.97,grazing+.48*lambert);
      float key=sat(dot(N,normalize(vec3(.11,1.,.24))));
      float terminator=smoothstep(.46-.93*reveal,.91-.55*reveal,key);
      c=fruit*(.16+.84*terminator)*(.62+.45*key) +vec3(1.,.44,.047)*
        (.46*pow(grazing,2.)+.42*pow(key,8.)*(1.-reveal));
      c+=vec3(.91,.73,.34)*pow(grazing,4.);
    }else{
      c=fog(c,d);
    }
    gl_FragColor=vec4(c,1.);
  }`;

export const stalk = common + `
  void main(){
    vec2 uv=vec2(st.x*62.,st.y*5.);
    float fibre=noiseAt(uv)+.37*noiseAt(uv*3.1)+.21*noiseAt(uv*7.6);
    vec3 bark=mix(vec3(.21,.079,.024),vec3(.81,.57,.22),fibre*.75);
    float light=.49+.42*dot(normalize(n),sun)+.2*st.y;
    gl_FragColor=vec4(fog(bark*light,length(p-cameraPosition)),1.);
  }`;

export const leaf = common + `
  void main(){
    vec3 rib=veins(st);
    vec2 uv=st*vec2(94.,35.);
    float flesh=.32*st.y+.33*st.x+.26*noiseAt(uv)+.14*noiseAt(uv*.28);
    vec3 green=mix(vec3(.11,.27,.032),vec3(.66,.87,.11),sat(flesh+.35*cover));
    green+=.11*sin(57.*st.x+st.y*3.)*vec3(.6,.78,.06);
    green+=vec3(.38,.27,.14)*(.99*rib.x+.83*rib.y+.51*(1.-rib.z));
    float ray=pow(sat(dot(normalize(p-cameraPosition),sun)),9.);
    green+=vec3(.73,.62,.09)*ray*(1.-rib.x);
    gl_FragColor=vec4(fog(green,length(p-cameraPosition)),1.);
  }`;

// Sample the actual illuminated terrain behind the dome. Estimate the
// refracted footprint on the local tangent, then project it back to the
// colour buffer. The ray never moves the camera or clips the water mesh.
export const ocean = common + `
  uniform sampler2D ground;
  uniform mat4 projectionMatrix;
  uniform vec2 pixels;
  uniform vec3 shore;
  void main(){
    vec3 N=normalize(n);
    vec3 V=normalize(cameraPosition-p);
    float facing=sat(dot(V,N));
    float fr=.045+.95*pow(1.-facing,3.);
    vec3 reflection=reflect(-V,N);
    vec3 under=refract(-V,N,.7502);
    float h=max(0.,dot(p-pool,shore)-2.45);
    vec3 floorPoint=p+under*min(10.,h/max(.31,-dot(under,shore)));
    vec4 clip=projectionMatrix*viewMatrix*vec4(floorPoint,1.);
    vec2 tex=mix(gl_FragCoord.xy/pixels,.5+.5*clip.xy/max(.01,clip.w),.86);
    vec3 lens=texture2D(ground,clamp(tex,.002,.998)).rgb;
    vec2 bed=floorPoint.xy+floorPoint.z*vec2(.5,.23);
    float pattern=noiseAt(bed*1.1)*.59+noiseAt(bed*3.)*.3+noiseAt(bed*9.)*.11;
    // Reconstruct the same lenticels when the refracted ray leaves the
    // screen. This avoids clamping a band of edge pixels across the water.
    vec2 uv=vec2(40.*atan(floorPoint.x,floorPoint.z),98.+floorPoint.y);
    vec2 w=uv*.61+vec2(noiseAt(uv*.71),noiseAt(uv.yx*.83))*.34;
    vec4 dots=texture2D(grains,(floor(w*.93)+.5)/256.);
    float pore=length(fract(w*.93)-.23-.54*dots.xy)/(.023+.115*dots.z*dots.z);
    float freckles=(1.-smoothstep(.24,1.25,pore));
    vec3 refracted=mix(vec3(.41,.42,.063),vec3(.99,.89,.23),smoothstep(.16,.83,pattern))*(1.-.53*freckles);
    float edge=smoothstep(.00,.12,min(min(tex.x,1.-tex.x),min(tex.y,1.-tex.y)));
    lens=mix(refracted,lens,edge*(1.-.78*air));
    vec3 reflected=mix(vec3(.15,.24,.18),vec3(.41,.72,.89),smoothstep(-.32,.42,dot(reflection,zenith)));
    // The foreshortened green underside spans a narrow solid angle in
    // the reflected sky. Keep the fold and veins legible at grazing angles.
    vec2 leafUV=blade(p,reflection);
    vec3 r=mat3(bladeSpace)*reflection;
    vec3 base=(bladeSpace*vec4(p,1.)).xyz;
    // Include a second, inverted image in the far side of the lens.
    vec3 projected=base+vec3(r.xy,-r.z)*(17.-base.y)/max(.001,r.y);
    float u=projected.x/53.;
    float width=pow(max(.0001,sin(3.14159*sat(u))),.78);
    float edgeWave=(.36*sin(53.*u)+.38*sin(29.*u))*width;
    vec2 leafImage=vec2(u,(projected.z-6.*u+edgeWave)/(15.*width+.0001));
    if(r.y>.01 && abs(leafImage.y)<1. && air>.01) leafUV=leafImage;
    vec3 rib=veins(leafUV);
    reflected=mix(reflected,vec3(.21,.53,.04)+vec3(.57,.36,.05)*(rib.x+.5*rib.y),
      .94*rib.z);
    float rim=1.-smoothstep(.0,.66,h);
    float sparkle=.4+.6*noiseAt(bed*1.9);
    float poolLight=pow(sat(dot(N,normalize(vec3(.29,-.39,.79)))),16.);
    vec3 gold=vec3(1.,.83,.28);
    vec3 c=mix(lens*vec3(.88,1.,.81)+gold*(.21+.27*poolLight),vec3(.02,.3,.44),.12+.22*air);
    c=mix(c,reflected,.07+.87*fr+.18*rib.z);
    c+=vec3(.28,.46,.43)*exp(-38.*abs(dot(reflection,zenith)+.11));
    float arc=dot(reflection,zenith);
    c=mix(c,mix(vec3(.05,.19,.29),vec3(.62,.87,.90),smoothstep(.22,.94,arc)),.44*air*smoothstep(.06,.49,arc)*(1.-.52*rib.z));
    c+=vec3(.32,.48,.44)*air*exp(-29.*abs(arc-.15));
    c=mix(c,vec3(.18,.42,.04)+vec3(.45,.39,.13)*(rib.x+.8*rib.y),.14*air*rib.z);
    c*=mix(.87,.45,air)+mix(.13,.55,air)*smoothstep(.28,1.47,h);
    c+=vec3(.94,.96,.52)*(.21*rim+.52*exp(-sq((h-.39)*9.)))*sparkle;
    vec3 eyeN=mat3(viewMatrix)*N;
    vec3 facingEye=normalize(mat3(viewMatrix)*(cameraPosition-pool));
    vec2 a=eyeN.xy-mix(vec2(-.31,.38),facingEye.xy+vec2(-.08,.282),air);
    a*=1.+air*1.26;
    float first=exp(-84.*(a.x*a.x+3.3*a.y*a.y));
    float second=exp(-235.*dot(a-vec2(.26,.078),a-vec2(.26,.078)));
    c+=vec3(.91,1.,1.)*(first*1.63+1.21*second+.14*pow(sat(eyeN.y),4.));
    c+=vec3(.87,1.,1.)*(.48*pow(1.-facing,7.)+.24*rim);
    gl_FragColor=vec4(mix(c,fog(c,length(p-cameraPosition)),.37),1.);
  }`;

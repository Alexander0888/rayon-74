import { daylight } from './sky.js';

// Like the inspection backdrop, these shaders write display colours
// directly to the tour's sRGB canvas. Distances are in millimetres.
export const vertex = `
  varying vec3 p, n, relative;
  varying vec2 st;
  #ifdef SKIN
    attribute vec4 peel;
    attribute float exposure;
    varying float direct;
    varying vec4 chart;
  #endif
  void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    n=mat3(modelMatrix)*(normal/vec3(dot(modelMatrix[0].xyz,modelMatrix[0].xyz),
      dot(modelMatrix[1].xyz,modelMatrix[1].xyz),dot(modelMatrix[2].xyz,modelMatrix[2].xyz)));
    st=uv;
    #ifdef SKIN
      chart=peel;
      direct=exposure;
    #endif
    relative=p-cameraPosition;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*relative,1.);
  }`;

export const common = `
  varying vec3 p, n, relative;
  varying vec2 st;
  uniform float time, air, detail, cover, micro, inset;
  uniform vec3 zenith, sun, pool, waterSize;
  uniform mat4 bladeSpace, dropSpace;
  uniform sampler2D grains;
  ${daylight}
  float noiseAt(vec2 a) {
    vec2 t=fract(a);
    vec2 uv=(floor(a)+t*t*(3.-2.*t)+.5)/256.;
    return textureGrad(grains,uv,dFdx(a)/256.,dFdy(a)/256.).r;
  }
  vec4 hashCell(vec2 cell){return texelFetch(grains,ivec2(cell) & 255,0);}
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  vec3 shoulder(vec3 c){
    vec3 s=max(vec3(0.),c-.79);
    return min(c,vec3(.79))+.215*(1.-exp(-s/.215));
  }
  vec3 fog(vec3 c, float d){
    float density=.032+micro*.49;
    float amount=air*(1.-exp(-d*density));
    return mix(c,horizon(normalize(p-cameraPosition)),amount*.85);
  }
  // Approximate the curved lamina in its measured coordinate frame, for
  // both the soft shadow and the reflections in the bead.
  vec2 blade(vec3 start, vec3 ray){
    vec3 a=(bladeSpace*vec4(start,1.)).xyz, b=mat3(bladeSpace)*ray;
    float t=(7.+.49*a.x-a.y-.99*a.z)/(b.y+.99*b.z-.49*b.x+.00001);
    vec3 r=a+t*b;
    float u=r.x/53.;
    float l=pow(max(.0001,sin(3.141593*sat(u))),.78);
    float v=(4.*l+6.*u*u-r.z)/(10.*l+.001);
    return vec2(u,t>0. && u>0. && u<1.?v:3.);
  }
  vec3 veins(vec2 uv){
    float a=abs(uv.y);
    float branch=9.*uv.x-1.52*pow(a,1.36)+.15*sin(16.*uv.x+uv.y);
    float rib=1.-smoothstep(.009,.039+.5*fwidth(a),a);
    float line=1.-smoothstep(.003,.027+.4*fwidth(branch),abs(fract(branch)-.5));
    return vec3(rib,line*(1.-sat(a)),1.-smoothstep(.83,1.,a));
  }
`;

// The same local chart continues below the water. Lenticels are sparsely
// distributed with independent sizes and softly pigmented russet margins.
export const pigment = `
  vec2 lenticel(vec2 uv){
    vec4 seed=hashCell(floor(uv));
    vec2 a=fract(uv)-(.21+.58*seed.xy);
    float r=length(a*vec2(1.,.81))/(.019+.121*seed.z*seed.z);
    float width=length(fwidth(uv));
    float fade=1.-smoothstep(.028,.246,width);
    return vec2(1.-smoothstep(.18,1.06+width,r),exp(-sq((r-.92)*2.55)))*fade;
  }
  vec3 complexion(vec2 uv, out vec2 marks){
    vec2 w=uv*.63+vec2(noiseAt(uv*.75),noiseAt(uv.yx*.83))*.265;
    float seed=noiseAt(w*.28)*.56+noiseAt(w*1.17)*.31+noiseAt(w*3.41)*.13;
    vec2 spots=w*1.16;
    marks=lenticel(spots)+.41*lenticel(uv*4.8+seed*.27);
    vec3 wax=mix(vec3(.618,.626,.31),vec3(.947,.792,.407),smoothstep(.23,.73,seed));
    wax+=vec3(.086,.076,.046)*(noiseAt(w*7.3)-.5);
    wax=mix(wax,vec3(.61,.345,.159),sat(.63*marks.y));
    return mix(wax,vec3(.30,.157,.071),sat(.87*marks.x));
  }
`;

export const peel = common + pigment + `
  varying vec4 chart;
  varying float direct;
  uniform sampler2D atlas;
  uniform vec3 tint;
  uniform float neighbour;
  uniform vec2 chartOrigin;

  // Unequal, tightly packed epidermal cells. The distance to a second
  // centre modulates fine wax ridges without cutting a tiled grid.
  vec3 cells(vec2 uv){
    vec2 a=floor(uv), b=fract(uv);
    vec3 best=vec3(9.,9.,0.);
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
      vec2 offset=vec2(float(i),float(j));
      vec3 seed=hashCell(a+offset).xyz;
      vec2 d=offset+.14+.72*seed.xy-b;
      float r=dot(d,d);
      if(r<best.x) best=vec3(r,best.x,seed.z);
      else best.y=min(best.y,r);
    }
    return vec3(sqrt(best.xy),best.z);
  }

  void main(){
    vec3 eye=-relative;
    float d=length(eye);
    eye/=d;
    vec3 N=normalize(n);
    vec2 uv=chart.xy;
    float near=1.-smoothstep(7.,66.,d);
    vec2 atlasUV=vec2((chartOrigin.x+uv.x/40.)/6.283185,(chartOrigin.y+uv.y/13.45)/15.);
    vec2 tile=(vec2(3.,3.)+.024+.952*vec2(fract(atlasUV.x),atlasUV.y))/vec2(4.,6.);
    vec2 scale=vec2(.952/4.,.952/6.);
    vec3 original=sqrt(max(vec3(.001),textureGrad(atlas,tile,dFdx(atlasUV)*scale,dFdy(atlasUV)*scale).rgb*tint));
    vec2 marks;
    vec3 wax=complexion(uv,marks);
    // The meridian compresses at the stem well. Switch to a local XZ
    // chart there to keep the pores round and add the russet collar.
    float well=smoothstep(.643,.772,atlasUV.y);
    float radius=length(p.xz-vec2(.98,0.));
    if(well>0. && neighbour<.5){
      vec2 dots;
      vec2 crown=p.xz+vec2(47.,-17.);
      vec3 colour=complexion(crown,dots);
      float cork=noiseAt(crown*1.27)*.61+noiseAt(crown*6.8)*.39;
      float stain=1.-smoothstep(2.8,6.9,radius+3.*(cork-.5));
      colour=mix(colour,vec3(.43,.246,.077)+.31*cork,stain);
      wax=mix(wax,colour,well);
      marks=mix(marks,dots,well);
      uv=mix(uv,crown,well);
    }
    float silk=.39*noiseAt(uv*6.1)+.33*noiseAt(uv*21.)+.28*noiseAt(uv*52.7);
    wax+=vec3(.135,.119,.09)*(silk-.47);
    wax=mix(wax,vec3(.473,.239,.097),smoothstep(.0,.89,chart.w)*.75);
    vec3 fruit=mix(original,wax,mix(.35,.988,near)*detail+.25*(1.-detail));
    float pit=sat(marks.x+chart.w);
    float close=1.-smoothstep(.84,3.,d);
    float bump=.0096*silk-.018*marks.x+.007*marks.y;
    float fleck=0.;
    if(close>0.){
      vec2 warp=vec2(noiseAt(uv*33.3),noiseAt(uv.yx*42.1));
      vec3 cell=cells(uv*vec2(38.,49.)+.245*warp);
      float width=length(fwidth(uv))*42.;
      float focus=close*(1.-smoothstep(.09,.59,width));
      float line=1.-smoothstep(.006,.065+.22*width,cell.y-cell.x);
      float resin=noiseAt(uv*156.)*.57+noiseAt(uv*438.)*.27+noiseAt(uv*920.)*.16;
      float grain=noiseAt(uv*17.4+warp*.31);
      float crack=line*pow(smoothstep(.56,.95,grain),2.);
      // Finer wax bloom: isolated grains in clusters rather than a second
      // rock texture. Keep them small enough to vanish on the large fruit.
      vec2 crystal=uv*514.+vec2(noiseAt(uv*206.),noiseAt(uv.yx*257.))*.32;
      vec4 crystalSeed=hashCell(floor(crystal));
      vec2 bead=fract(crystal)-.22-.56*crystalSeed.xy;
      float coat=smoothstep(.47,.89,crystalSeed.z+.27*(grain-.49));
      float hard=1.-smoothstep(.087,.26,length(fwidth(crystal)));
      float facet=1.-smoothstep(.062,.185,length(bead*vec2(1.,1.32)));
      fleck=facet*coat*hard;
      float dust=noiseAt(uv*2580.)-.5;
      float marbling=noiseAt(uv*29.7+warp*.45);
      fruit+=vec3(.081,.079,.094)*(marbling-.5)*focus;
      fruit+=vec3(.15,.135,.086)*dust*hard;
      fruit+=vec3(.09,.106,.16)*fleck;
      float core=exp(-12.*cell.x*cell.x);
      float bloom=core*smoothstep(.56,.89,cell.z);
      fruit+=vec3(.169,.142,.099)*(resin-.5)*focus;
      fruit+=vec3(.068,.065,.056)*focus*(cell.z-.42+.94*bloom);
      fruit*=1.-focus*(.024*line+.107*crack);
      bump+=focus*(.00112*resin+.00058*core+.00036*bloom-.000125*line-.00023*crack);
      bump+=.000156*fleck+.000163*dust*hard;
    }

    // Derivatives in the tangent plane are in mm. Suppress very fine
    // specular detail once it falls below the pixel footprint.
    vec3 dx=dFdx(relative),dy=dFdy(relative);
    vec3 a=cross(dy,N), b=cross(N,dx);
    float det=dot(dx,a);
    vec3 grad=(dFdx(bump)*a+dFdy(bump)*b)*sign(det)/max(1.e-16,abs(det));
    N=normalize(N-clamp(grad,vec3(-.44),vec3(.44))*near*.39);
    float lambert=dot(N,sun), grazing=1.-sat(dot(eye,N));
    float spec=sat(dot(N,normalize(eye+sun)));
    vec3 waterDelta=p-pool;
    float shadow=(1.-smoothstep(waterSize.x*.83,waterSize.y*1.07,
       length(waterDelta-sun*min(dot(waterDelta,sun),0.))))*(1.-smoothstep(1.8,4.9,length(waterDelta)));
    float foot=length(mat3(dropSpace)*waterDelta/waterSize);
    float meniscus=1.-smoothstep(.955,1.135,foot);
    vec3 ribs=veins(blade(p,normalize(vec3(.07,1.,.21))));
    float shade=ribs.z*smoothstep(24.,35.,p.y);
    float field=smoothstep(5.,7.9,time)*(1.-smoothstep(23.,25.,time));
    float room=.636+.424*smoothstep(-.71,.83,lambert)+.156*sat(dot(eye,N));
    float scatter=.463+.623*smoothstep(-.56,.93,lambert)*(.34+.66*direct);
    float light=mix(room,scatter,field)+.065*(silk-.4);
    light*=1.-mix(.13,.41,air)*shadow-.16*meniscus;
    light*=1.-.32*shade-.28*ribs.x*shade-.22*ribs.y*shade;
    light*=1.-well*(.39*(1.-smoothstep(1.,10.6,radius))+.19*(1.-smoothstep(27.,37.,p.y)));
    vec3 c=fruit*light;
    float rim=pow(grazing,4.);
    c+=vec3(.048,.068,.094)*(1.-air);
    c+=vec3(.067,.118,.17)*rim*(1.-air);
    c+=vec3(.146,.079,.011)*smoothstep(27.4,28.4,time)*(1.-smoothstep(29.9,31.5,time))*rim;
    c+=vec3(.058,.043,.015)*(1.-direct);
    // Cool sky bounce and a restrained, warm wax reflection.
    c+=vec3(.062,.08,.109)*(1.-sat(lambert))*air;
    c+=vec3(.98,.954,.841)*(.178*pow(spec,29.)+.287*pow(spec,192.)+.071*pow(grazing,3.))*
      (1.-.92*pit)*(1.-.85*shade)*(.22+.78*direct);
    c+=vec3(.079,.046,.012)*smoothstep(.025,.091,chart.z);
    c+=vec3(.89,.92,1.)*fleck*(.062+.24*direct*pow(spec,8.));
    c+=vec3(.07,.033,.006)*exp(-sq((chart.z-.045)*37.))*direct;
    c+=vec3(.13,.095,.03)*exp(-sq((foot-1.21)*7.))*sat(1.-3.*shadow);
    c*=mix(vec3(1.),vec3(.64,.96,.69),max(shade*.72,cover*.67));
    if(neighbour>.5){
      float reveal=smoothstep(28.52,29.94,time);
      float key=sat(dot(N,normalize(vec3(.11,1.,.24))));
      float terminator=smoothstep(.44-.91*reveal,.87-.53*reveal,key);
      c=fruit*(.124+.86*terminator)*(.66+.37*key)+vec3(1.,.48,.117)*
        (.46*pow(grazing,2.)+.42*pow(key,8.)*(1.-reveal));
      c+=vec3(.945,.782,.445)*rim;
      c+=vec3(.114,.092,.126)*(1.-terminator)*(1.-reveal);
      c+=vec3(.49,.261,.092)*pow(key,5.)*pow(grazing,1.2);
    }else{
      c=fog(c,d);
    }
    gl_FragColor=vec4(shoulder(c),1.);
  }`;

export const stalk = common + `
  void main(){
    vec2 uv=vec2(st.x*45.,st.y*7.);
    uv.x+=.43*sin(st.y*9.+st.x*12.)+.17*noiseAt(uv*.21);
    float fibre=.59*noiseAt(uv)+.28*noiseAt(uv*3.1)+.13*noiseAt(uv*7.6);
    float grain=noiseAt(st*vec2(227.,691.));
    vec3 bark=mix(vec3(.162,.081,.034),vec3(.697,.481,.237),fibre);
    bark+=.141*(grain-.48);
    float knots=noiseAt(st*vec2(19.,16.)+fibre*.21);
    bark*=.73+.43*knots+.18*noiseAt(uv*vec2(2.17,.26));
    float light=.56+.38*dot(normalize(n),sun)+.23*st.y;
    light+=.16*pow(1.-sat(dot(normalize(n),normalize(-relative))),3.);
    gl_FragColor=vec4(fog(bark*light,length(p-cameraPosition)),1.);
  }`;

export const leaf = common + `
  void main(){
    vec3 rib=veins(st);
    vec2 uv=st*vec2(94.,35.);
    float patchwork=noiseAt(uv*.097)*.52+noiseAt(uv*.28)*.31+noiseAt(uv)*.17;
    float a=abs(st.y);
    float fork=9.*st.x-1.52*pow(a,1.36)+.15*sin(16.*st.x+st.y);
    float tracery=abs(fract(21.4*a+1.51*sin(fork*3.14159)+.5*noiseAt(uv*.5))-.5);
    float fine=1.-smoothstep(.003,.049+fwidth(tracery)*.54,tracery);
    float width=length(fwidth(st))*59.;
    fine*=1.-smoothstep(.15,.78,width);
    float flesh=.19*st.y+.26*st.x+.51*patchwork;
    vec3 green=mix(vec3(.084,.217,.079),vec3(.59,.765,.213),sat(flesh+.21*cover));
    green+=.055*sin(6.283185*fork)*vec3(.6,.78,.06);
    green+=vec3(.387,.35,.192)*(.89*rib.x+.65*rib.y+.112*fine+.28*(1.-rib.z));
    green+=vec3(.076,.102,.062)*(noiseAt(uv*6.7)-.47);
    green*=.87+.17*(1.-a)+.059*patchwork;
    green+=vec3(.21,.26,.122)*exp(-sq((1.-a)*64.));
    float h=abs(fract(7.*a+1.27*abs(fract(fork+.25)-.5)+.13*noiseAt(uv*.173))-.5);
    float forklets=(1.-smoothstep(.0,.047+.32*fwidth(h),h))*(1.-a*a);
    green+=vec3(.089,.073,.018)*forklets;
    green*=1.-.05*smoothstep(.49,.66,patchwork)*noiseAt(uv*.71);
    float through=pow(sat(dot(normalize(relative),normalize(vec3(.84,.45,.22)))),12.);
    green+=vec3(.25,.147,.027)*through*(.4+.6*patchwork)*(1.-.54*rib.x);
    float ray=pow(sat(dot(normalize(p-cameraPosition),sun)),4.);
    green+=vec3(.45,.465,.112)*ray*(1.-rib.x);
    gl_FragColor=vec4(shoulder(fog(green,length(p-cameraPosition))),1.);
  }`;

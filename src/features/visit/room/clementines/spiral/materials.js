import { studio } from '../macro/studio.js';

// Object-space texture, screen-space gradient in mm. Using derivatives
// of the receiving surface keeps thin folds stable when the view rolls.
const relief = /* glsl */`
  uniform highp sampler3D tissue;
  uniform float relief;
  vec4 grain3(vec3 p) { return texture(tissue,p/64.); }
  vec3 raise(vec3 n, float height) {
    vec3 a = dFdx(-toEye), b = dFdy(-toEye);
    vec3 x = cross(b,n), y = cross(n,a);
    float d = dot(a,x);
    vec3 g = sign(d)*(dFdx(height)*x+dFdy(height)*y)/max(.0000002,abs(d));
    return normalize(n-relief*g/(1.+.64*length(g)));
  }
  float stroke(float p, float width) {
    float aa=max(.00001,.62*fwidth(p));
    return (1.-smoothstep(width*.3,width+aa,abs(p)))*min(1.,width/aa);
  }
`;

export const pith = studio + relief + /* glsl */`
  void main() {
    vec3 V=normalize(toEye);
    #ifdef WALL
      vec3 N=normalize(normalV);
    #else
      vec3 N=-normalize(normalV);
    #endif
    vec4 cloud=grain3(.72*local);
    vec4 clump=grain3(2.78*local+.81*cloud.rgb);
    vec4 air=grain3(local*7.61+.86*clump.zxy);
    vec4 flour=grain3(local*21.11+clump.rgb);
    vec4 vein=grain3(vec3(local.x*.61,local.y*4.65,local.z*2.22)+1.02*cloud.xyz);
    float capillary=stroke(vein.r-.69+.17*(clump.g-.5),.052);
    vec4 dry=grain3(.312*local+.265*cloud.xyz);
    float torn=smoothstep(.403,.739,.47*dry.y+.38*cloud.z+.15*clump.z);
    float foam=stroke(clump.x-.505,.117)*(.41+.54*torn);
    float pocket=smoothstep(.622,.818,.72*clump.g+.28*air.z);
    float hollow=smoothstep(.596,.84,.69*air.z+.31*clump.y);
    float pores=smoothstep(.635,.85,.69*clump.x+.31*cloud.b);
    float pulp=.46*cloud.a+.26*clump.b+.28*air.g;
    float pale=clamp(.53+.59*pulp-.34*pores-.39*hollow,0.,1.);
    float peel=0.;
    #ifdef WALL
      float w=st.y*st.x;
      peel=1.-smoothstep(.245,.548,w+.165*(air.x-.5)+.256*(clump.b-.5));
      pale*=smoothstep(.18,1.36,w)+.18;
    #endif
    vec3 albedo=mix(vec3(.864,.56,.206),vec3(.995,.927,.803),pale);
    albedo=mix(albedo,vec3(.947,.227,.015),peel);
    albedo*=1.+.34*(flour.y-.5)+.33*(air.y-.5)+.22*(clump.r-.5);
    albedo*=1.-.26*pores-.218*hollow-.217*pocket;
    albedo=mix(albedo,vec3(.985,.661,.233),.182*(1.-peel)*torn);
    albedo=mix(albedo,vec3(1.,.936,.81),.32*foam*(1.-peel));
    albedo=mix(albedo,vec3(.986,.848,.562),.36*capillary*(1.-peel));
    float h=.122*clump.r+.08*clump.z+.07*air.y+.024*flour.g
      -.053*hollow-.065*pores+.018*capillary+.035*foam-.083*pocket;
    N=raise(N,h);
    float lit=visibility(.00453), d=dot(N,L);
    float key=saturate1((d+.38)/1.38);
    float soft=.261+.073*N.y+.214*saturate1(dot(N,fill));
    vec3 diffuse=albedo*(vec3(soft)+intensity*(warm*key*(.173+.872*lit)
      +vec3(.29,.32,.383)*pow(max(0.,dot(N,edge)),1.82)));
    float card=pow(max(0.,dot(N,normalize(vec3(-.53,-.41,.74)))),2.);
    diffuse+=albedo*(vec3(.128,.072,.022)*saturate1(-N.y)+card*vec3(.144,.131,.116));
    float scatter=pow(1.-saturate1(dot(V,N)),3.)*(.31+.69*lit);
    vec3 gloss=warm*(.045*scatter+.039*intensity*panel(reflect(-V,N),.84)*lit);
    gl_FragColor=printColour(diffuse+gloss);
  }
`;

export const flesh = studio + relief + /* glsl */`
  varying vec2 layer;
  uniform vec2 heading;
  varying mat3 tissueView;
  uniform float opened, transmission;

  // Vascular fans run from the core to the outer shoulder. Vary their
  // spacing, union, thickness and fraying independently on both septa.
  vec2 fan(float v,float b,float side,vec4 cloud,vec4 fibre,vec4 fleck) {
    float salt=variation*17.+sign(side)*3.81;
    float turn=sin(salt)*b*.87+cos(9.5*v+salt)*.49*b+.36*cos(18.*v+b*4.1+3.*salt)*(1.-b);
    float a=v*(18.4+3.37*sin(salt))+salt+.25*sin(v*23.+salt)+.096*sin(v*39.+5.*salt)
      +turn+.29*sin(16.*v+8.*b+salt)*b+.142*(cloud.g-.5)+.069*(fibre.b-.5);
    float across=fract(a)-.5;
    vec4 seed=textureLod(grains,vec2(floor(a)+.5,floor(salt*22.)+.5)/256.,0.);
    float at=seed.x*.59+.21;
    float widening=1.-smoothstep(.014,.34,b);
    float split=smoothstep(at-.18,at+.2,b);
    float run=across+(.26*seed.w-.13)*b+.046*(fleck.r-.5);
    float width=(.024+.053*seed.r+.099*widening)*(.61+fibre.a*.75);
    float rib=stroke(run,width);
    float splitLine=abs(run)-(.19+.34*seed.x)*split-.082*(cloud.r-.5);
    float fork=stroke(splitLine,width*.59)*smoothstep(.027,.42,split)*seed.g;
    rib*=.18+.82*(1.-smoothstep(seed.b+.02,seed.b+.52,b))*(1.-.87*split);
    float trail=stroke(run-.034+.04*(fibre.x-.5),width*.46);
    float base=1.-smoothstep(.01,.19+.13*cloud.g,b+.057*(fibre.z-.5));
    float line=clamp(.88*rib+1.14*fork+.26*trail+.26*base,0.,1.)*(.59+.56*smoothstep(.19,.68,.61*cloud.g+.39*seed.r));
    return vec2(line,max(base,.37*stroke(run,width*2.22)));
  }
  // Two nearest juice sacs within a warped field following the arched
  // face of the segment. The same volume continues over both flanks.
  vec3 sacs(vec3 point) {
    ivec3 base=ivec3(floor(point));
    vec3 q=fract(point);
    float first=10., second=11., amber=.5;
    for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++) {
      ivec3 ijk=ivec3(x,y,z);
      vec4 rnd=texelFetch(tissue,(base+ijk)&ivec3(63),0);
      vec3 d=q-vec3(ijk)-.08-.84*rnd.xyz;
      float r=dot(d,d);
      if(r<first) { second=first; first=r; amber=rnd.w; }
      else second=min(second,r);
    }
    return vec3(sqrt(first),sqrt(second)-sqrt(first),amber);
  }
  void main() {
    vec3 N=normalize(normalV), V=normalize(toEye);
    float b=layer.x, back=layer.y;
    float y=local.y;
    float r=length(local.xz);
    float side=dot(local.xz,heading);
    float v=st.y;
    float end=1.-smoothstep(.02,.24,min(v,1.-v));
    vec4 cloud=grain3(.43*local+variation*16.);
    vec4 fibre=grain3(2.23*local+cloud.rgb*.94);
    vec4 fleck=grain3(7.08*local+fibre.rgb*.92);
    vec4 skin=grain3(18.06*local+fleck.yxz);
    float phi=atan(y,r+9.2);
    vec3 p=vec3(length(vec2(r+8.,y))*.359,phi*(22.1+r*.49),side*.997);
    p.y+=.31*sin(p.x*.84+.072*y+7.*variation);
    p.z-=.127*r*st.x;
    vec4 warp=grain3(.67*p+variation*21.);
    // The film refracts into a second layer of the same cellular
    // medium. Follow a short optical path, independent of screen UV.
    vec3 sampleP=p+vec3(.67,.61,.59)*(warp.rgb-.5)+.192*(cloud.rgb-.5)+.088*(fibre.xzy-.5);
    vec3 cell=sacs(sampleP);
    vec3 transmitted=transpose(tissueView)*refract(-V,N,1./1.366);
    float radial=dot(normalize(local.xz),transmitted.xz);
    vec2 polar=vec2(radial,transmitted.y);
    vec2 normalArc=vec2(cos(phi),sin(phi));
    vec3 path=vec3(.355*dot(polar,normalArc),
      dot(polar,vec2(-normalArc.y,normalArc.x)),dot(heading,transmitted.xz));
    vec3 deep=sacs(sampleP+(.692+.57*cloud.g)*path);
    float wall=bell(cell.y*8.4);
    float nearCell=1.-smoothstep(.047,.79,cell.x);
    float lumen=1.-smoothstep(.113,.81,deep.x);
    float vesicle=.69*nearCell+.31*lumen;
    float cluster=smoothstep(.27,.73,.51*warp.w+.49*cloud.r);
    float thick=smoothstep(.37,.707,.51*cloud.g+.31*fibre.g+.18*fleck.r);
    vec2 tracing=fan(v,b,st.x,cloud,fibre,fleck);
    vec2 flankUV=vec2((v*73.+1.86*b)*1.3,(b+.018*sin(15.*v))*17.);
    vec2 backUV=vec2(side*.98+.38*p.x,phi*13.6);
    vec4 bundledA=noiseAt(flankUV*vec2(.71,.114)+.23*cloud.gb);
    vec4 bundledB=noiseAt(backUV*vec2(1.18,.21)+.46*cloud.gb);
    vec4 bundle=mix(bundledA,bundledB,back);
    vec4 fg=noiseAt(flankUV*vec2(2.21,.593)+1.22*bundle.ba+.29*fibre.rg);
    vec4 fb=noiseAt(backUV*vec2(4.98,.72)+1.03*bundle.zy+.21*fibre.rg);
    vec4 filaments=mix(fg,fb,back);
    float thread=stroke(bundle.x-.46+.12*(filaments.y-.5),.059)*smoothstep(.31,.71,bundle.y);
    float trace=stroke(filaments.x-.57,.064)*smoothstep(.39,.74,filaments.b);
    float fold=.52*(bundle.a-.5)+.47*(filaments.y-.5)+.27*(fibre.g-.5);
    float fuzz=stroke(fibre.x-.56,.079)*smoothstep(.41,.69,cloud.r);
    float plasma=grain3(.184*local+11.*variation).g;
    float coat=smoothstep(.396,.655,.376*plasma+.25*cloud.g+.22*bundle.r+.154*fibre.g+.095*(fleck.y-.5));
    float bloom=smoothstep(.46,.76,.43*bundle.r+.39*cloud.y+.18*filaments.x+.19*(fibre.z-.5));
    float lip=1.-smoothstep(.0,.143,b+.087*(cloud.g-.52)+.025*(fibre.b-.49));
    float branches=(tracing.x+tracing.y*.18)*(1.-back);
    float membrane=.105+.22*end+.119*thick*back+.082*thick+.089*fold
      + .108*trace+.147*thread+.048*fuzz+.168*back+.51*lip;
    membrane+=.234*coat*back+.242*abs(st.x)*back;
    membrane=clamp(membrane,.031,.91);
    float web=clamp(branches*(.8+.23*fibre.z)+.78*lip+.52*end
      +back*(.68*bloom+.32*fuzz+.172*trace+.28*thread)*(.43+coat),0.,1.);
    vec3 juice=mix(vec3(.773,.098,.002),vec3(1.18,.355,.016),
      .105*cell.z+.117*deep.z+.395*cluster+.383*vesicle);
    juice*=.91+.124*vesicle+.089*(deep.z-.45)+.105*(cloud.b-.5);
    juice*=1.-.023*wall+.071*(fibre.r-.5);
    juice+=vec3(.036,.042,.004)*wall;
    vec3 gauze=mix(vec3(.994,.687,.34),vec3(1.,.924,.818),thick*.42+.43*back+.12*end);
    vec3 base=mix(juice,gauze,membrane*membrane*.52+membrane*.14);
    base*=1.-.227*tracing.y*(1.-back)*(1.-lip)*(.49+fibre.y);
    base=mix(base,vec3(1.,.916,.77),web*(.79+.159*fibre.z));
    base*=1.+.081*(fleck.g-.5)+.096*(skin.r-.5)+.073*(filaments.x-.5);
    float height=(.178*nearCell-.005*wall)*(1.-membrane*.61)
      +.081*fold+.019*thread+.013*trace+.017*fibre.b+.007*fleck.x+.003*skin.b+.051*web;
    vec3 baseN=N;
    N=raise(N,height);
    N=normalize(N+tissueView*(.147*(fibre.gbr-.5)+.164*(fleck.rgb-.5)+.115*(skin.yzw-.5)));
    float nv=saturate1(dot(N,V)), d=dot(N,L), lit=visibility(.00426);
    float pole=1.-smoothstep(.014,.117,min(v,1.-v));
    float cover=mix(.23+.77*back,1.,max(.76*pole,smoothstep(0.,.48,opened)));
    float root=mix(.51+.49*b,.936+.064*b,max(.72*pole,opened));
    float contact=cover*root*(.96+.04*lit);
    float rim=pow(max(0.,dot(N,edge)),2.);
    float wrap=saturate1((mix(d,dot(baseN,L),.68)+.29)/1.29);
    float thin=saturate1(.12+.46*end+.51*(1.-b)+.43*(1.-back)*abs(st.x));
    float warmEdge=thin*pow(1.-nv,1.26);
    vec3 ambient=vec3(.137+.041*N.y+.13*max(0.,dot(N,fill)))+vec3(.11,.053,.012)*saturate1(-N.y);
    vec3 indirect=vec3(.175,.048,.006)*max(0.,.57-d)*(.65+.35*cluster);
    vec3 scatter=transmission*(mix(juice,gauze,.25*membrane)*vec3(.81,.61,.32))*
      (.68*thin*saturate1(-d)+.39*warmEdge+.31*rim)*(.51+.49*lit);
    // Subsurface transport at a softer spatial scale than the film.
    float bulk=clamp(.83-.31*abs(st.x)+.21*cloud.r,.1,1.);
    float diffuseLight=.54+.46*dot(baseN,L);
    vec3 transport=vec3(1.,.263,.015)*(.163+.19*cluster+.137*vesicle)
      *(.67+.33*diffuseLight)*(.62+.38*lit)*(1.-web*.67);
    vec3 diffuse=base*(ambient+indirect+intensity*
      (warm*wrap*(.186+.938*lit)+vec3(.31,.344,.406)*rim));
    diffuse+=intensity*transmission*transport*bulk*(.97-.51*back);
    diffuse*=.984-.153*pow(1.-nv,2.)*(1.-web);
    vec3 R=reflect(-V,N);
    float reflection=max(0.,dot(R,L));
    float rough=clamp(.16+.237*membrane+.074*back+.092*fold+.294*web,.132,.73);
    float softbox=panel(R,rough);
    float fresnel=.029+.971*pow(1.-nv,5.);
    float gleam=(.674*softbox+.46*pow(reflection,37./softness)
      +3.68*pow(reflection,192./softness))*(.39+1.9*fresnel);
    vec3 gloss=warm*gleam*intensity*(.037+.963*lit)*sq(1.22-rough)
      +vec3(.21,.235,.302)*(.49+.51*fresnel)*pow(max(0.,dot(R,edge)),23.);
    vec3 card=normalize(vec3(.786,.23,.57));
    float strokeLight=max(0.,dot(R,card));
    float silk=pow(strokeLight,38.)*.39+pow(strokeLight,157.)*.94;
    gloss+=vec3(1.,.974,.961)*silk*sq(1.17-rough)*(.46+1.31*fresnel);
    gloss+=vec3(.128,.159,.19)*fresnel*(.5+.5*R.y);
    // Tall diffusers leave a broken slip of white on the curved wet
    // film, softer and wider under the leftover matte white fibres.
    float strip=pow(saturate1((dot(R,normalize(vec3(-.918,.14,-.362)))+.174*abs(R.y))/1.035),63.);
    float strip2=pow(saturate1((dot(R,normalize(vec3(.849,.318,-.389)))+.117*abs(R.y))/1.057),39.);
    float overhead=pow(saturate1(dot(R,normalize(vec3(.11,.886,.454)))),36.);
    float wet=(.36+.54*cloud.g+.36*fibre.b)*sq(1.12-rough);
    gloss+=vec3(.993,1.,1.04)*(.41*strip+.54*strip2+.38*overhead)*intensity*wet*(.55+2.54*fresnel);
    gloss+=vec3(.78,.836,.892)*pow(max(0.,dot(R,-V)),4.)*.113*wet;
    gloss*=.92+.45*fibre.r;
    gl_FragColor=printColour((diffuse+scatter*intensity+gloss)*contact);
  }
`;

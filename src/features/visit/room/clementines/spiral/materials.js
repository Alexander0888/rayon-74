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
  uniform highp sampler2DArray filling;
  uniform float page,transmission;
  uniform vec3 leftGap,rightGap;
  varying vec2 layer;
  varying mat3 tissueView;

  // Irregular, loosely packed pockets just under the film. Their
  // boundaries show through most clearly on the rounded outer face.
  vec3 pockets(vec3 q) {
    ivec3 origin=ivec3(floor(q));
    vec3 center=fract(q);
    float a=9., b=10., seed=.5;
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++) {
      ivec3 offset=ivec3(i,j,k);
      vec4 cell=texelFetch(tissue,(origin+offset)&ivec3(63),0);
      vec3 d=center-vec3(offset)-(.096+.808*cell.rgb);
      float r=dot(d,d);
      if(r<a) { b=a; a=r; seed=cell.w; }
      else b=min(b,r);
    }
    float edgeDistance=sqrt(b)-sqrt(a);
    return vec3(sqrt(a),edgeDistance,mix(.5,seed,smoothstep(.0,.182,edgeDistance)));
  }

  float card(vec3 ray,vec3 centre,vec2 halfSize,float blur) {
    vec3 t=normalize(cross(vec3(0.,1.,0.),centre));
    vec3 n=normalize(centre);
    float front=dot(ray,n);
    vec2 p=abs(vec2(dot(ray,t),dot(ray,cross(n,t))))/max(.032,front);
    vec2 light=1.-smoothstep(halfSize-vec2(blur),halfSize+vec2(blur),p);
    return light.x*light.y*saturate1(front);
  }

  void main() {
    vec3 N=normalize(normalV), V=normalize(toEye);
    float b=layer.x,back=layer.y,v=st.y;
    float tip=1.-smoothstep(.014,.172,min(v,1.-v));
    float side=step(0.,st.x);
    vec3 q=local+variation*21.3;
    vec4 cloud=grain3(q*.282);
    vec4 grain=grain3(q*1.67+cloud.rgb*.72);
    vec4 fleck=grain3(q*6.4+grain.zxy*.84);
    vec4 fine=grain3(q*16.6+fleck.rgb*.61);

    // The material coordinates are fixed to the septum. Only the
    // deeper sample moves with the refracted line of sight.
    vec2 uv=vec2(b,v)+vec2(.022,.008)*(cloud.gb-.5)+vec2(.0057,.0022)*(grain.rg-.5);
    // R relief, G veins, B pigment, A thickness. UV follows the morph.
    vec4 sacs=texture(filling,vec3(uv,page+side));
    vec3 T=transpose(tissueView)*refract(-V,N,1./1.354);
    vec3 cellP=vec3(.089,.073,.096)*q+.236*(cloud.bgr-.5)+.036*(grain.zxy-.5)+.018*(fleck.gbr-.5);
    // The broad pith network ends at the shoulder. The radial sacs
    // stop there too. Only in the rolled edge do we need both fields.
    vec3 cell=vec3(.5,1.,.5);
    if(b>.87) cell=pockets(cellP);
    vec3 below=pockets(vec3(.375,.307,.372)*q+.65*(cloud.brg-.5)+T*.546);
    // A second, finer population stretches out towards the wall of
    // each segment. A refracted line of sight sees past the top layer.
    float path=v-.069*sin(6.2831853*v)*(.78-b)+.0065*sin(18.*v+b*4.+variation*18.);
    vec3 lanes=vec3(b*(3.24+1.12*sin(v*3.14)),path*58.,page*.73+side*7.);
    lanes+=.451*(cloud.gbr-.5)+.119*(grain.gbr-.5);
    vec3 pulp=vec3(.5,1.,.5);
    if(back<.9999) pulp=pockets(lanes);
    float fineRib=bell(pulp.y*6.89);
    float bead=1.-smoothstep(.015,.815,pulp.x);
    float full=smoothstep(.015,.394,pulp.y);
    vec4 pigments=grain3(q*.116+.206*T+cloud.yxz*.151);
    float depth=.29*grain.b+.18*cloud.x+.39*below.z+.14*pigments.w;
    float fleshiness=1.-smoothstep(.11,.873,.22*mix(.5,cell.x,back)+.78*below.x);
    float seam=bell(cell.y*(23.88-14.09*cloud.z));
    float cap=1.-smoothstep(.016,.35,below.x);
    float pool=smoothstep(.028,.4,below.y);
    float pod=.4*sacs.x+.27*bead+.33*full;
    float lobe=mix(pod,.081*pool+.191*fleshiness+.068*cap+.165*cloud.y+.24*pigments.y+.19,back);
    float under=mix(.42*sacs.z+.17*depth+.146*fleshiness+.264*pulp.z,
      .18*depth+.038*fleshiness+.053*pool+.085*cloud.g+.271*pigments.x+.199,back);

    // Remnants of the spongy pith are clumped at the ends and grooves,
    // with clear windows between them over the convex back.
    vec4 paper=grain3(q*.112+grain.gba*.087);
    float cover=smoothstep(.56,.832,.67*paper.g+.21*cloud.y+.12*grain.r);
    float broken=smoothstep(.46,.72,.32*grain.w+.49*cloud.r+.19*fleck.g);
    float pearl=smoothstep(.36,.77,.47*grain.y+.31*fleck.b+.22*cloud.a);
    float clumps=cover*(.16+.52*broken+.43*pearl)+.41*broken*pearl;
    float torn=smoothstep(.39,.745,.22*grain.a+.26*grain.y+.21*fleck.x+.31*cloud.g);
    float net=seam*(.459+.934*broken+.912*cover)*(.56+1.21*torn);
    float crumbs=smoothstep(.544,.76,.336*grain.a+.358*fleck.r+.22*cloud.g+.086*fine.b);
    float pith=saturate1(net+.61*smoothstep(.482,.835,clumps)
      +crumbs*(.13+.74*clumps+.81*seam));
    pith*=.604+.381*fine.z+.283*torn;
    float joins=bell((grain.g-.49+.226*(fleck.g-.5)+.056*(fine.g-.5))*14.);
    pith=saturate1(pith+joins*(.053+.47*clumps+.765*seam)*(.41+.74*grain.r));
    float lip=1.-smoothstep(.01,.117,b+.066*(grain.x-.5)+.059*(cloud.g-.5));
    float edgeThread=1.-smoothstep(.038,.126,1.-b);
    float rib=saturate1(sacs.g*(.85+.72*(grain.y-.5)+.39*(fleck.x-.5)));
    float veil=pow(smoothstep(.13,.863,cloud.g*.67+grain.r*.33),2.);
    float web=mix(rib*(.232+1.27*veil)+.044*fineRib,pith,back);
    float groove=back*smoothstep(.43,.895,abs(st.x));
    float white=saturate1(.929*web+.764*lip+tip*(.059+.209*pearl)+.403*groove*(.16*pearl+cover+.54*seam+.17*joins)
      + .229*edgeThread*(1.-back)*(.13+.45*grain.g+1.04*pearl+1.15*pith));
    white=mix(white*(.706+.294*white),smoothstep(.129,1.,white),back);
    float depthFilm=(.011+.023*cloud.r+.033*grain.b)+ .194*sacs.a*(1.-back)
      +back*(.009+.02*cover+.058*seam)+.105*tip;

    // A fluid core filters blue much more strongly than red. Thinner
    // parts are honey-coloured, thicker pockets have a deeper heart.
    float hue=saturate1(.732*under+.151*grain.r+.102*cloud.z+.236*tip+.197*(1.-back)*smoothstep(.61,1.,b));
    float lightness=saturate1(.58*hue+.267*lobe+.146*cloud.b+.062*pigments.w);
    vec3 liquid=mix(vec3(.742,.048,.0006),vec3(1.27,.419,.0042),lightness);
    liquid*=.851+.248*lobe+.125*(cloud.b-.5)+.032*(fleck.x-.5);
    liquid.g*=.751+.304*lobe+.147*(variation-.5);
    liquid+=vec3(.129,.084,.004)*(fineRib*bead)*(1.-back);
    liquid.g*=1.-.144*back;
    liquid.g*=1.-.142*(1.-back)*smoothstep(.06,.32,b)*(1.-smoothstep(.43,.93,b));
    vec3 milk=vec3(.984,.813,.62)*(.89+.235*fine.y);
    vec3 level=mix(liquid,milk,depthFilm*depthFilm);
    vec3 base=mix(level,milk,white*.91);

    // The wet skin spans the soft sacs, with little wrinkles at the
    // raised white veins. Keep the normal of the volume for scattering.
    float h=mix(.377*sacs.x+.066*full+.056*bead,
      .036*pool+.033*cap+.062*fleshiness,back);
    h+=.028*grain.r+.006*fleck.g+.0018*fine.g+.031*web+.112*cloud.x;
    vec3 wetN=raise(N,h);
    float light=visibility(.0041);
    float nl=dot(mix(N,wetN,.53-.27*back),L),nv=saturate1(dot(wetN,V));
    float key=saturate1((nl+.23)/1.23);
    float lower=max(0.,dot(N,fill));
    float rim=max(0.,dot(N,edge));
    float nearPole=1.-smoothstep(.02,.116,min(v,1.-v));
    // Interpolate actual separation at the foot, middle and crown.
    vec3 slit=mix(leftGap,rightGap,side);
    float mm=max(0.,slit.y+max(1.5-3.*v,0.)*(slit.x-slit.y)
      +max(3.*v-1.5,0.)*(slit.z-slit.y));
    float opened=smoothstep(.02,6.3,mm);
    float depthIn=saturate1(.21+.64*(1.-b)+.41*sin(v*3.141593));
    float aperture=1.-exp(-mm/(1.3+3.5*depthIn));
    float contact=mix(.204+.796*back,1.,max(nearPole*.87,aperture));
    contact*=.832+.168*mix(b,1.,max(opened,nearPole));
    float width=saturate1(.15+.38*tip+.46*(1.-b)+.37*pow(1.-nv,2.)+.26*(1.-back));
    vec3 bounce=vec3(.268,.171,.053)*max(0.,-N.y);
    vec3 sky=vec3(.162+.053*N.y+.158*lower);
    vec3 direct=warm*key*(.137+.918*light)+vec3(.314,.353,.428)*rim*rim;
    vec3 diffusion=vec3(.47,.345,.136)*(.52+.48*light)*(.83+.24*under);
    vec3 scatter=vec3(.559,.514,.163)*(.27+.57*saturate1(-nl)+.27*rim)*width;
    vec3 warmFill=(diffusion+scatter)*transmission*(1.-.81*white);
    vec3 diffuse=base*(sky+bounce+intensity*(direct+warmFill));
    diffuse+=milk*white*intensity*(.17+.17*width)*(.84-.39*light);

    vec3 R=reflect(-V,wetN);
    float fresnel=.024+.976*pow(1.-nv,5.);
    // A thin water film breaks into glints under the key and the
    // softer bounce cards. Frayed pith broadens and mutes them.
    float damp=(.48+.45*cloud.b+.248*grain.a)*(1.-.817*white);
    // At a distance a pixel covers several small folds on the membrane.
    float footprint=max(length(dFdx(local)),length(dFdy(local)));
    float blur=smoothstep(.071,.38,footprint);
    float soft=.098+.084*back+.194*white+.073*blur;
    float primary=card(R,L,vec2(.237,.461)*sqrt(softness),soft);
    float lateral=card(R,vec3(.827,.283,.473),vec2(.153,.625),soft);
    float reflector=card(R,vec3(-.884,.213,-.416),vec2(.19,.77),soft);
    float ceiling=card(R,vec3(.13,.983,.11),vec2(.68,.187),soft);
    float strip=card(R,vec3(.891,.269,-.371),vec2(.212,.72),soft);
    float kicker=card(R,vec3(-.253,.485,.875),vec2(.39,.067),soft);
    float front=card(R,vec3(.552,-.54,.769),vec2(.262,.127),soft);
    float wet=mix(.19,1.64,smoothstep(.262,.76,.53*cloud.r+.3*grain.x+.17*fleck.g));
    float gloss=(.273+.727*light)*(24.2*primary+59.2*pow(max(0.,dot(R,L)),86.))
      +6.6*lateral+7.42*reflector+4.2*ceiling+7.3*strip+25.6*kicker+11.6*front;
    gloss*=(1.-.41*back)*mix(wet,.8,.32*blur);
    float beadGlint=pow(max(0.,dot(R,normalize(vec3(-.744,-.161,.645)))),92.);
    gloss+=26.*beadGlint*wet;
    gloss+=17.8*(.16+.84*wet)*pow(saturate1(dot(R,normalize(vec3(.49,.19,.74)))),236.);
    vec3 reflection=vec3(1.,.99,1.02)*min(.166,fresnel)*gloss*damp;
    reflection+=vec3(.46,.49,.52)*fresnel*damp*(.36+.35*R.y);
    gl_FragColor=printColour((diffuse+intensity*reflection)*contact);
  }
`;

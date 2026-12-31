import { bounce, newCuts, freshGel, paleHighlights } from './fresh/finish.js';
import { wetMaterials } from './drops.js';
import * as T from 'three';
import { randomSource } from '../../../model.js';

function granules() {
  // Independent bands of spatial frequencies. No screen-space grain.
  const n = 256,
    pixels = new Uint8Array(n * n * 4),
    random = randomSource(57831);
  for (let i = 0; i < pixels.length; i++) pixels[i] = random() * 256;
  const map = new T.DataTexture(pixels, n, n);
  map.generateMipmaps = true;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const varying = `
varying vec4 bladeUV;
varying vec4 detailUV;
varying vec3 localPoint;
varying vec3 onPlate;
`;
const library = `
uniform sampler2D grainMap;
uniform float cover;
uniform float contact;
vec4 fleck(vec2 p) {
  return texture2D(grainMap,p/256.)-.5;
}
float nearLine(float x,float r) {return 1.-smoothstep(0.,r,abs(x));}
float sq(float x){return x*x;}
vec3 ripples(vec3 p,vec3 n,float h) {
  vec3 x=dFdx(p), y=dFdy(p);
  vec3 r=cross(y,n),s=cross(n,x);
  float d=dot(r,x);
  vec3 grad=dFdx(h)*r+dFdy(h)*s;
  return normalize(n-clamp(sign(d)/max(abs(d),.000006),-80000.,80000.)*grad);
}
`;

const colour = `
  vec2 st=bladeUV.xy;
  float k=floor(bladeUV.z+.5);
  float ao=mix(1.,clamp(bladeUV.w,.08,1.),contact);
  vec3 p=localPoint;
  vec2 q=p.xz+p.y*vec2(.48,.29)+onPlate.xz*.18;
  vec2 q2=p.zy+vec2(.37,-.74)*p.x+onPlate.xz*.21;
  vec4 clouds=fleck(q*.136);
  vec4 flesh=fleck(q*.517+clouds.xy*.87);
  vec4 pulp=fleck(q2*1.62+flesh.rb*.72);
  vec4 pores=fleck(q*4.31+pulp.gb*.45);
  vec4 fine=fleck(q2*12.77);
  vec4 dust=fleck(q*24.63);
  float strain=clouds.x+.53*flesh.y+.24*pulp.y+.096*pores.b;
  float hd=1.-smoothstep(.064,.38,length(fwidth(q)));
  float scale=length(fwidth(q));
  float height=.003*fine.r;
  float grain=.033*dust.x+.051*fine.r+.078*pores.x;
  float scatter=.11, gloss=.08, rough=.42, lift=1.;
  vec3 tone=diffuseColor.rgb;
  if(k<=5.) {
    float side=abs(st.x);
    float veinPhase=st.y*(k==4.?16.:27.)+st.x*.113-2.81*pow(side,.83)+.15*flesh.x;
    float branch=nearLine(sin(veinPhase),.112+.08*hd)*(1.-side);
    float twig=nearLine(sin(3.*veinPhase+st.x*16.+.31*pulp.x),.113)*hd*(1.-side);
    float stem=nearLine(st.x+.015*flesh.r,mix(.11,.022,st.y));
    float rib=nearLine(st.x,.045);
    float split=sin(st.x*30.+st.y*4.6+2.*clouds.x+1.13*flesh.y);
    float tissue=pow(.5+.5*sin(2.6*veinPhase+2.*flesh.b+pulp.b),3.);
    height+=.104*stem+.054*branch+.018*twig+.017*pulp.g+.012*pores.r+.031*tissue;
    vec3 vein=k==3.?vec3(.931,.636,.741):vec3(.839,.947,.464);
    float veins=stem*.49*(1.-.77*st.y)+branch*.245+.067*twig;
    float cell=nearLine(flesh.r+.53*pulp.g+.147*pores.b,.063);
    float edge=pow(clamp(side,0.,1.),8.);
    height+=.012*cell;
    if(k==4.) {
      tone*=vec3(.92,.987,.62);
      tone=mix(tone,vein,(veins*.447+.06*rib)*(1.-.65*side));
      tone=mix(tone,vec3(.362,.611,.096),.364*(1.-smoothstep(.04,.33,st.y)));
      tone+=vec3(.023,.026,.001)*smoothstep(-.21,.46,strain);
      float lump=sin(veinPhase*1.96+.8*sin(st.x*3.));
      height+=.113*lump+.066*flesh.r+.029*pulp.b;
      rough=.307+.063*lump;
      gloss=.284;
      lift=1.03;
    } else if(k==5.) {
      float strand=sin(37.*st.x+.47*sin(st.y*6.)+flesh.r);
      tone=mix(tone,vein,.22+.077*strand);
      height+=.027*strand+.033*split;
      tone*=vec3(.98,1.,.72);
      gloss=.198;
    } else {
      if(k==2.) {
        height+=.061*split;
        veins=max(0.,veins+.072*split);
        tone=mix(tone,vec3(.981,.969,.718),.26);
      }
      if(k==3.) {
        tone*=vec3(1.38,.571,1.054);
        veins=veins*(1.-smoothstep(.16,.69,st.y))+.089*branch+.036*cell;
      }
      tone=mix(tone,vein,veins*.75);
      tone+=vec3(.014,.013,.006)*tissue;
      tone*=k==3.?vec3(1.12,.95,1.021):vec3(1.083,1.113,.924);
      rough=k==3.?.281:.342;
      gloss=.233;
    }
    float reverse=step(detailUV.w,-.5);
    tone=mix(tone,sqrt(max(tone,vec3(.001)))*.88,.35*reverse);
    scatter=.137+.076*side;
    grain+=.182*strain+.052*pulp.g+.027*cell+.066*edge;
`;
const originalCuts = `  } else if(k==6.) {
    // Thin draw marks follow the cutting plane and soften at the rim.
    float drag=sin(53.*p.x+31.*p.z+sin(4.*p.z)+.9*pulp.r);
    float cut=smoothstep(-.9,-.04,p.y);
    height+=.0027*drag*cut*hd+.00093*dust.g;
    if(p.y>-.5)tone*=vec3(1.,.998,.982);
    float halo=smoothstep(.602,.722,detailUV.y)*cut;
    float wipe=nearLine(sin(3.03*p.x+2.*p.z+.24*pulp.g+.07*pores.x),.139);
    float glow=smoothstep(-.05,.42,clouds.g+.22*flesh.g+.12*pores.y);
    float shade=smoothstep(.437,.6,detailUV.y);
    float crumbs=halo*smoothstep(.148,.51,pulp.r+.4*pores.r+.28*fine.g);
    tone=mix(tone,vec3(1.,.578,.091),(.17+.38*glow)*halo+crumbs*.46+wipe*glow*.18*shade);
    float scrape=nearLine(sin(11.*p.x+5.5*p.z+.08*pulp.r),.08)*hd;
    height+=.0039*scrape*cut+.036*crumbs;
    grain=grain*.22-.025*scrape+.012*wipe;
    tone.gb*=1.-.053*glow*shade;
    scatter=.188;
    rough=mix(.257,.335,cut)+.015*drag;
    gloss=.18;
  } else if(k==7.) {
    float island=abs(pulp.r+.38*pores.g+.15*fine.g);
    float fissure=nearLine(island,.074)*smoothstep(.04,.42,flesh.r);
    float crumb=smoothstep(.14,.43,pores.g+fine.b*.52);
    float flake=nearLine(flesh.g+pulp.g*.29,.052)*smoothstep(.11,.44,clouds.b);
    height=.079*pores.x+.034*fine.g+.006*dust.x-.078*fissure-.12*flake+.05*crumb;
    float flakeEdge=nearLine(flesh.g+.29*pulp.g,.142)*smoothstep(.11,.44,clouds.b);
    float fork=nearLine(flesh.x+.3*clouds.r+.16*pulp.g,.094)*smoothstep(.038,.35,clouds.g);
    float l=.407+.35*strain+.3*crumb+.178*flakeEdge;
    height+=.021*crumb-.054*fork;
    tone=mix(vec3(1.238,.286,.004),vec3(1.302,.593,.057),l);
    tone.gb*=1.-.23*fissure-.3*flake-.158*detailUV.w;
    tone.gb+=.043*pores.b;
    grain+=.172*pores.r+.067*fine.g-.22*flake+.095*crumb-.16*fork;
    rough=.87;
    gloss=.006;
    scatter=.195;
  } else if(k==8.) {
    // Pulled curd: nested fibres concentrate at the pinched moulding end.
    float knot=detailUV.w;
    float flow=(p.y+.26*p.x+.09*p.z)+1.5*sin(p.z*.52+.36*p.x)+.36*flesh.g;
    float strand=nearLine(sin(flow*4.24+sin(flow*2.1)+.39*pulp.r),.24);
    float sub=sin(flow*21.+pulp.g*1.46+pores.x);
    height+=.011*strand+.002*sub*hd+.038*pulp.r+.017*pores.g+.047*flesh.x;
    tone=mix(vec3(1.074,1.018,.844),vec3(1.,.762,.343),knot*.294+.061*strand+.087*flesh.g);
    grain=.034*fine.g+.064*pores.g-.031*strand-.155*knot+.05*flesh.x;
    float whey=smoothstep(-.23,.46,flesh.r+.42*pulp.x);
    rough=.236+.036*strand-.024*whey;
    gloss=.324+.237*whey;
    scatter=.323;
  } else if(k==9.) {
    float blossom=length(st);
    float scar=1.-smoothstep(.07,.158,blossom+.024*pores.x);
    tone*=vec3(1.04,.47,.56);
    tone=mix(tone,vec3(.384,.172,.012),scar);
    height=.007*pores.b+.011*pulp.r+.001*hd*dust.r+.027*scar*pulp.g;
    grain=.14*strain+.063*pores.y+.13*scar*fine.r;
    rough=.218+.051*pulp.b+.15*scar;
    gloss=.55;
    scatter=.194;
  } else if(k==10.) {
    float r=length(st);
    float rim=smoothstep(.71,.83,r);
    float rind=smoothstep(.946,.998,r+.007*pores.x);
    float septum=nearLine(st.x+.023*flesh.g+.034*sin(11.*st.y),.179)
      *(1.-smoothstep(.16,.8,r));
    float core=1.-smoothstep(.118,.501,r+.097*flesh.y+.074*pulp.r+.036*pores.g);
    float capillary=nearLine(flesh.g+.44*pulp.r+.25*pores.y,.09);
    float glisten=pow(.5+.5*sin(131.*r+4.7*flesh.b+3.18*pulp.r),5.);
    float tissue=detailUV.w;
    vec3 ruby=mix(vec3(.241,.0004,.008),vec3(.573,.003,.012),.32+.57*strain+.264*pulp.x);
    float cell=smoothstep(.125,.54,fine.g+.29*pores.r);
    tone=mix(tone,ruby,tissue*.72);
    tone=mix(tone,vec3(.633,.017,.012),.255*(1.-rim)+.078*clouds.g);
    tone=mix(tone,vec3(1.07,.237,.093),min(.94,.526*septum+.649*core+.082*cell+.033*capillary));
    tone=mix(tone,vec3(.818,.021,.036),.28*rim);
    tone+=vec3(.031,.015,.017)*nearLine(r-.852,.083);
    tone*=vec3(.941,.787,.726);
    tone=mix(tone,vec3(.57,.007,.014),rind);
    height=.013*pulp.b+.015*pores.x+.007*fine.r+.008*cell+.02*flesh.x;
    grain+=.221*strain+.154*cell+.065*capillary+.047*glisten;
    scatter=.228;
    rough=.245-.038*tissue;
    gloss=.263+.14*rim;
  } else if(k==11.) {
    float depth=clamp(detailUV.w*.88,0.,1.);
    float side=nearLine(detailUV.y-.61,.29);
    float edge=nearLine(abs(sin(detailUV.x*6.28318530718+.4))-.912,.21);
    tone=mix(tone,vec3(1.19,.647,.074),.52+.26*pulp.g+.118*fine.g+.13*side);
    float seedcoat=abs(detailUV.y-.58);
    tone=mix(tone,vec3(.667,.024,.004),smoothstep(.15,.44,seedcoat)*.92);
    tone=mix(tone,vec3(.715,.092,.006),.33*edge+.114*flesh.r);
    tone=mix(tone,vec3(.464,.002,.009),.91*depth*depth+.062);
    tone*=1.-.136*depth;
    grain+=.105*pores.g;
    height+=.011*pores.x;
    scatter=.29;
    rough=.32;
    gloss=.113;
  } else if(k==12.) {
    float fracture=smoothstep(.285,.66,tone.g);
    float furrow=pow(.5+.5*sin(4.13*p.z+1.6*sin(p.x*2.21)+p.y*.63+1.3*flesh.r+.5*pulp.b),8.);
    float crinkle=nearLine(pulp.g+.28*pores.g,.095);
    float line=nearLine(sin(2.01*p.z+.99*sin(p.x*1.4)+2.65*flesh.g+.85*pulp.g),.27)*smoothstep(-.13,.4,clouds.g+.38*pulp.x);
    float fold=detailUV.w;
    float craze=nearLine(flesh.r+.54*pulp.g+.16*pores.b+.081*fine.y,.074);
    float skin=1.-smoothstep(.185,.61,fracture);
    float toasted=smoothstep(.03,.42,clouds.g+.33*strain);
    tone*=vec3(1.32,1.206,.895);
    tone=mix(tone,vec3(.961,.706,.361),fracture*.44);
    tone*=1.-.478*line-.144*furrow-.27*fold;
    tone=mix(tone,vec3(.337,.099,.018),.184*toasted*skin);
    tone*=1.-(.081+.245*skin)*craze;
    grain+=.19*pulp.r+.25*strain+.28*pores.g+.17*fine.r;
    height=.037*furrow-.052*line-.022*crinkle+.039*pulp.x+.032*pores.r+.014*fine.g-.028*craze;
    scatter=.102;
    rough=.338+.181*fracture;
    gloss=.273-.191*fracture;
  } else if(k==13.) {
    float fat=smoothstep(.096,.58,detailUV.w+.344*flesh.g+.369*pulp.b+.161*pores.x);
    float marble=smoothstep(.184,.47,pulp.g+.55*pores.g+.32*flesh.x+.08*fine.g);
    float smoke=smoothstep(.204,.55,flesh.r+.46*pores.g+.59*clouds.r)*(1.-.64*fat);
    float edge=smoothstep(.69,.99,abs(st.y));
    float crust=clamp(smoke+edge*.64+.39*smoothstep(.81,.98,abs(st.x)),0.,1.);
    float fibre=sin(p.x*21.1+p.y*4.8+sin(p.z*3.)+3.5*flesh.b+pulp.g);
    float crisp=smoothstep(.16,.48,pores.b+.59*fine.r);
    vec3 deep=mix(vec3(.194,.012,.028),vec3(.973,.236,.24),.475+strain*.81+.31*flesh.g);
    deep=mix(deep,vec3(.896,.351,.269),marble*.51);
    tone=mix(deep,vec3(1.03,.575,.437),fat*(.851+.27*pulp.g));
    tone=mix(tone,mix(vec3(.264,.032,.007),vec3(.85,.186,.034),.49+.42*pulp.r),crust*.87);
    tone+=vec3(.213,.101,.072)*crisp+.061*marble;
    grain+=.543*pulp.r+.487*pores.r+.218*fine.b+.092*fibre;
    height=.037*pulp.x+.045*pores.b+.016*fine.g+.029*crisp+.007*fibre;
    scatter=.097+.147*fat;
    rough=.438-.23*fat+.172*crust;
    gloss=.165+.51*fat-.126*crust;
  }
`;
const materialEnd = `  diffuseColor.rgb=max(vec3(.0003),tone*(1.+grain));
  roughnessFactor=clamp(rough+.057*fine.y,.181,.95);
`;

const lighting = `
  vec3 eye=normalize(vViewPosition);
  vec3 reflected=reflect(-eye,normal)*mat3(viewMatrix);
  vec3 N=normal*mat3(viewMatrix);
  float facing=abs(dot(eye,normal));
  float fresnel=pow(1.-clamp(facing,0.,1.),3.5);
  float east=1.-smoothstep(.005,.044,abs(reflected.x+.39+.27*reflected.z));
  float box=east*smoothstep(.54,.8,reflected.y)*(1.-smoothstep(.32,.49,abs(reflected.z)));
  float window=smoothstep(.938,.998,dot(reflected,normalize(vec3(.48,.82,-.65))));
  float pin=smoothstep(.984,.999,dot(reflected,normalize(vec3(-.24,.98,.19))));
  float back=clamp(dot(N,normalize(vec3(.47,.28,-.76))),0.,1.);
  float thin=clamp(.7+.18*back+.3*fresnel,0.,1.);
  float lidShade=cover*(.028+.145*smoothstep(66.,83.,length(onPlate.xz)));
  vec3 bounced=diffuseColor.rgb*vec3(1.02,.976,.875)*(.104+scatter*thin);
  vec3 diffuseFood=.538*totalDiffuse+.76*bounced;
  vec3 through=sqrt(diffuseColor.rgb)*vec3(1.,.841,.69)*(.023*scatter+.053*fresnel*scatter);
  vec3 glossFood=.56*min(totalSpecular,vec3(.69))+
    vec3(1.,.961,.887)*gloss*(.56*box+.49*pin+.58*window+.224*fresnel);
  if(k==7.)glossFood*=.29;
  if(k==6.){
    float trail=smoothstep(-.276,.12,strain);
    glossFood*=.63+.32*trail;
    glossFood+=vec3(.099,.09,.08)*smoothstep(.872,.998,dot(reflected,normalize(vec3(-.61,.84,-.22))))*trail;
  }
  if(k==8.)glossFood*=.84;
  float materialAO=k==8.?.91:k==12.?1.19:k<=5.?1.31:1.33;
  float exposure=mix(.087,1.,pow(ao,materialAO))*(1.-lidShade);
  if(k==8.)through+=vec3(.033,.022,.012)*(1.-facing);
  if(k==9.||k==10.)through+=vec3(.044,.0008,.002)*(1.-facing);
  if(k<=5.)through+=vec3(.012,.021,.001)*back;
  vec3 lit=diffuseFood*exposure+through*ao;
`;
const shoulder = `  // A gentle shoulder preserves the white of the egg under a side light.
  vec3 high=max(lit-.61,vec3(0.));
  lit=min(vec3(.61),lit)+.35*(1.-exp(-high*2.65));
  if(k==9. || k==10.)lit.r*=1.065;
  outgoingLight=lit+glossFood*ao*ao;
`;

function shade(m, key, fragment, uniforms = {}, extra = '', pigments) {
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader =
      'attribute vec4 grain;attribute vec4 form;\n' +
      varying +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      bladeUV=grain; detailUV=form;
      localPoint=position*1000.;
      onPlate=(modelMatrix*vec4(position,1.)).xyz*1000.;
    `,
      );
    s.fragmentShader =
      varying +
      extra +
      s.fragmentShader.replace('#include <opaque_fragment>', fragment + '\n#include <opaque_fragment>');
    if (pigments) {
      s.fragmentShader = s.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + pigments)
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        normal=ripples(-vViewPosition*1000.,normal,height);
       `,
        );
    }
  };
  return m;
}

export function foodSurfaces(fresh = false) {
  const grainMap = granules();
  const cover = { value: 0 },
    contact = { value: 1 };
  const flesh = shade(
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      toneMapped: false,
      envMapIntensity: 0.53,
    }),
    fresh ? 'frais-chair-v2' : 'frais-chair-v1',
    lighting + (fresh ? bounce : '') + shoulder + (fresh ? paleHighlights : ''),
    { cover, contact, grainMap: { value: grainMap } },
    library,
    colour + (fresh ? newCuts : originalCuts) + materialEnd,
  );
  const gel = shade(
    new T.MeshStandardMaterial({
      roughness: 0.174,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      envMapIntensity: 0.73,
    }),
    fresh ? 'frais-gel-v2' : 'frais-gel-v1',
    fresh
      ? freshGel
      : `
    vec3 V=normalize(vViewPosition);
    vec3 R=reflect(-V,normal)*mat3(viewMatrix);
    float rim=pow(1.-abs(dot(V,normal)),2.);
    float spot=smoothstep(.96,.998,dot(R,normalize(vec3(-.31,1.,.417))));
    float stripe=1.-smoothstep(.002,.032,abs(R.x+.28*R.z-.28));
    float window=smoothstep(.992,.9999,dot(R,normalize(vec3(-.37,1.,.11))));
    float flare=smoothstep(.992,.9993,dot(R,normalize(vec3(.21,.77,-.56))));
    float spec=.135*spot+.186*stripe*smoothstep(.48,.7,R.y)+.215*rim+
      1.31*window+.78*flare+.5*min(1.,totalSpecular.r);
    float haze=smoothstep(.24,.54,abs(detailUV.y-.72));
    float mixPith=(1.-smoothstep(.23,.447,length(bladeUV.xy)));
    outgoingLight=mix(vec3(.535+.19*mixPith,.0015+.034*mixPith,.01),vec3(1.12,1.,.943),min(1.,spec));
    diffuseColor.a=clamp(detailUV.w*(.263+.691*spec+.098*haze),0.,.94);
  `,
  );
  gel.forceSinglePass = true;
  const wet = wetMaterials();
  return {
    flesh,
    gel,
    cover,
    contact,
    wet,
    dispose() {
      wet.dispose();
      grainMap.dispose();
      flesh.dispose();
      gel.dispose();
    },
  };
}

import * as T from 'three';
import { randomSource } from '../../../../../model.js';
import { fines } from './curves.js';

// Coupled colour and relief. The first two channels store the branching
// paths on opposite faces. The others supply independent scales of grain.
function pellicle() {
  const { size, inner, outer } = fines();
  const bytes = new Uint8Array(size * size * 4),
    random = randomSource(761231);
  for (let i = 0; i < inner.length; i++) {
    bytes[i * 4] = Math.round(255 * Math.exp(-5.7 * inner[i]));
    bytes[i * 4 + 1] = Math.round(255 * Math.exp(-5.7 * outer[i]));
    bytes[i * 4 + 2] = random() * 256;
    bytes[i * 4 + 3] = random() * 256;
  }
  const t = new T.DataTexture(bytes, size, size);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const shared = `
 varying vec4 vVein, vSkin;
 varying vec3 vMillimetres;
 varying float vDay;
`;
const library = `
 uniform sampler2D kernelMap;
 uniform float cover,contact;
 vec2 bits(vec2 q) { return texture2D(kernelMap,q/512.).ba-.5; }
 vec3 bumpSkin(vec3 p, vec3 n, float h){
   vec3 a=dFdx(p),b=dFdy(p);
   vec3 A=cross(b,n),B=cross(n,a);
   float area=dot(a,A);
   vec3 slope=A*dFdx(h)+B*dFdy(h);
   return normalize(n-slope*(sign(area)/max(.00001,abs(area))));
 }
`;

const colour = `
  vec3 p=vMillimetres;
  vec2 q=p.xz+vec2(.38,-.29)*p.y;
  vec2 r=p.zy+vec2(.265,.43)*p.x;
  vec2 t=p.xy+vec2(-.51,.377)*p.z;
  vec2 cloud=bits(q*.205+vec2(9.,-12.));
  vec2 mottle=bits(q*.708+cloud*.419);
  vec2 fibre=bits(r*1.92+mottle*.815);
  vec2 tooth=bits(q*5.57+fibre*.413);
  vec2 grit=bits(r*12.72+tooth*.33);
  vec2 dust=bits(q*29.47);
  vec2 crust=bits(t*8.61+bits(r*3.07)+bits(q*7.51));
  vec2 skin=bits(t*2.43+bits(q*1.43)*.662);
  vec2 micro=bits(t*21.06+bits(r*9.)*.49);
  float spec=smoothstep(.197,.478,crust.x+.51*micro.y+.31*dust.y);
  float scale=length(fwidth(q));
  float hd=1.-smoothstep(.087,.319,scale);
  float flicker=.26*mottle.x+.39*fibre.x+.32*tooth.y+.5*grit.x+.33*dust.x;
  float cut=smoothstep(.29,.66,vSkin.x+.77*flicker+.242*micro.x);
  float root=vSkin.y;
  float pit=vSkin.w*vVein.z;
  float fold=vVein.w;
  vec2 vein=texture2D(kernelMap,vVein.xy+(.055*fibre+.036*tooth+.025*grit)/32.).rg;
  // Helper fragments can extrapolate the mask outside [0,1] across a
  // thin edge. Clamp before fractional powers or the bump gets NaNs.
  float line=clamp(mix(vein.g,vein.r,vVein.z)*(1.-root),0.,1.);
  float lace=1.-smoothstep(.01,.057,abs(fibre.x+.225*tooth.x+.121*grit.x));
  float threads=smoothstep(.015,.291,mottle.y+.31*fibre.y)*lace;
  float membrane=pow(line,1.54)*(.968+.509*mottle.x+.286*tooth.y);
  float core=1.-smoothstep(.17,2.56,length((vVein.xy-.5)*32.+vec2(-.025,2.63)));
  core*=vVein.z*(1.-.91*root)*(.91+.163*fibre.x+.21*tooth.y);
  vec2 d=(vVein.xy-.5)*32.+vec2(-.22,2.74);
  vec2 spoke=d+vec2(.0001);
  float spokeAngle=atan(spoke.y,spoke.x);
  float innerFan=(1.-smoothstep(2.,7.,length(d)))*vVein.z*(1.-root);
  float phase=spokeAngle*23.+.39*length(d)+.36*mottle.x+.48*fibre.x+.14*tooth.x;
  float rays=innerFan*(1.-smoothstep(.04,.39,abs(sin(phase))))*hd;
  float brownVein=clamp(.71+.47*cloud.y+.56*fibre.x,0.,1.);
  float speck=smoothstep(.30,.42,tooth.x+.494*skin.x+.21*crust.y)*(.6+.4*hd);
  float outside=1.-vVein.z;
  float shade=clamp(.06*fold+.215*pit+.383*core+(.607+.597*outside)*membrane*brownVein+.167*line+.064*threads+.419*rays,0.,1.);
  // Fine creases in the translucent seed coat run across and between
  // the broad folds, following different paths on the two faces.
  vec2 radial=vec2(dot(d,vec2(.624,.82)),dot(d,vec2(-.82,.624)));
  vec2 layer=bits(radial*vec2(1.48,.68)+.863*cloud+.358*mottle);
  vec2 bark=bits(radial*vec2(3.43,1.51)+.45*layer+.94*mottle+.352*fibre);
  float streak=layer.y+.317*bark.x+.082*tooth.x;
  float scratch=(1.-smoothstep(.016,.079+.072*scale,abs(streak)))*smoothstep(-.12,.216,mottle.x+.316*layer.x)*hd;
  float shellEdge=(1.-smoothstep(.036,.139,abs(layer.x-.43*mottle.y+.17*bark.y)));
  shellEdge*=smoothstep(.02,.284,.366*layer.y+bark.x+.34*bark.y)*hd;
  float hatching=(1.-smoothstep(.035,.153,abs(sin(dot(d,vec2(.791,-2.14))+cloud.y*2.51+.729*mottle.x+.277*fibre.x))));
  float hairline=hd*hatching*smoothstep(.086,.416,skin.x+.517*cloud.x+.218*fibre.x);
  float honey=clamp(.579+.665*cloud.x+.524*mottle.x+.322*fibre.y+.179*tooth.x+.16*grit.y-.053*outside,0.,1.);
  float flake=smoothstep(.34,.52,fibre.x*.93+.837*tooth.y+.679*grit.x);
  float dry=smoothstep(.067,.317,cloud.y+.37*mottle.y);
  vec3 husk=mix(vec3(.46,.126,.015),vec3(1.089,.679,.243),honey);
  husk=mix(husk,vec3(.112,.023,.005),shade);
  float edge=smoothstep(.31,.73,vSkin.x+.29*crust.x)*(1.-cut);
  float peel=smoothstep(.21,.47,layer.y*.52+crust.y*.69+skin.y*.31+micro.x*.22);
  husk*=vec3(1.022,1.,.932)*(1.-.258*scratch-.169*shellEdge-.29*edge);
  husk=mix(husk,vec3(1.16,.883,.597),.142*peel);
  float scrape=smoothstep(.318,.45,mottle.y*.683+.62*fibre.x+.36*tooth.x+.19*grit.x);
  husk=mix(husk,vec3(1.02,.819,.503),.591*flake*(.22+.72*dry)+.37*scrape);
  husk*=1.-.262*speck-.316*hairline-.464*smoothstep(.42,.531,.513*tooth.x+.741*fibre.y+.43*mottle.y);

  float crumb=smoothstep(.092,.429,.67*skin.y+.58*crust.x+.47*grit.y+.36*micro.y);
  vec3 pith=vec3(1.074,.823,.473)*(.92+.224*skin.x+.395*micro.x+.322*crust.y-.26*spec+.229*crumb);
  float height=.043*fibre.x+.014*tooth.x+.006*grit.x+.0029*dust.y-.015*scratch-.008*shellEdge+.006*peel
    -.016*threads-.022*membrane+.013*flake+.021*scrape-.009*speck+.002*micro.x-.009*rays;
  height=mix(height,.036*crust.y+.015*grit.x+.016*micro.x+.027*tooth.y-.032*spec+.047*crumb,cut);
  diffuseColor.rgb=mix(husk,pith,cut)*(1.+.136*flicker+.144*grit.x+.131*dust.y);
  roughnessFactor=mix(clamp(.302+.046*dry+.147*tooth.x+.049*fold+.032*fibre.x-.058*peel,.207,.547),.532,cut);
`;

const finish = `
  float valley=clamp(.243*vSkin.z+.09*line+.087*pit+.09*core,0.,.68)*(1.-cut);
  float daylight=mix(1.,.156+.844*vDay,contact);
  float bounce=.143+.078*cut;
  vec3 ambient=vec3(1.03,.907,.813)*diffuseColor.rgb;
  vec3 lit=totalDiffuse*.705+bounce*ambient;
  // Warm, thin, translucent edges of the lobes, scattered within the
  // kernel. The much drier break diffuses the softbox instead.
  vec3 N=normal*mat3(viewMatrix);
  float edgeGlow=smoothstep(-.32,.87,dot(N,normalize(vec3(.26,.52,-.62))));
  float wax=smoothstep(.21,.94,vDay)*(.684+.316*edgeGlow);
  lit+=vec3(.062,.045,.013)*wax*(1.-.61*cut)*(.672+.631*honey);
  float facing=abs(dot(normal,normalize(vViewPosition)));
  float shallow=1.-smoothstep(.1,.68,facing);
  lit+=sqrt(max(diffuseColor.rgb,vec3(.0)))*vec3(.070,.048,.024)*(.723+shallow)*(.36+.64*honey);
  lit*=mix(1.,1.-valley,contact)*(1.+.059*cover)*daylight;
  vec3 high=max(vec3(0.),lit-.692);
  lit=min(lit,vec3(.692))+.342*(1.-exp(-high*2.62));
  outgoingLight=lit+min(totalSpecular,vec3(.94))*(.783+.48*tooth.x)*(1.-.61*cut)*(1.-valley);
  vec3 mirror=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
  float window=smoothstep(.953,.998,dot(mirror,normalize(vec3(-.34,1.,.112))));
  float strip=smoothstep(.955,.998,dot(mirror,normalize(vec3(.26,.66,-.711))));
  float keyLight=(1.-smoothstep(.031,.117,abs(mirror.x+.36*mirror.z-.21)))*smoothstep(.78,.971,mirror.y);
  outgoingLight+=vec3(1.,.935,.891)*(.289*window+.193*strip+.161*keyLight)*(1.-valley)*(1.-.91*cut)*(.722+.67*tooth.y+.38*peel);
  outgoingLight=mix(lit,outgoingLight,daylight*daylight);
`;

export function walnutSurface({ cover, contact }) {
  const map = pellicle();
  const mat = new T.MeshStandardMaterial({ toneMapped: false, envMapIntensity: 0.53 });
  mat.name = 'Noix · cerneaux';
  mat.customProgramCacheKey = () => 'cerneau-peau';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { cover, contact, kernelMap: { value: map } });
    s.vertexShader =
      'attribute vec4 chart,patina;attribute float sky;\n' +
      shared +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvVein=chart; vSkin=patina; vMillimetres=position*1000.;vDay=sky;',
      );
    s.fragmentShader =
      shared +
      library +
      s.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + colour)
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\nnormal=bumpSkin(-vViewPosition*1000.,normal,height);',
        )
        .replace('#include <opaque_fragment>', finish + '\n#include <opaque_fragment>');
  };
  mat.addEventListener('dispose', () => map.dispose());
  return mat;
}

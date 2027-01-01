import { randomSource } from '../../../model.js';
import { DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { printMap } from './labels.js';
import { caseProfile, shelfValue } from '../shelves.js';

const common = `
  varying float vSurface;
  varying vec3 vCabinet, vLocal;
  varying vec2 vPrint;
`;
const highlights = `
  vec3 viewDir = normalize(vViewPosition);
  vec3 n = normal * mat3(viewMatrix);
  vec3 reflected = reflect(-viewDir,normal)*mat3(viewMatrix);
  float facing = clamp(dot(normal,viewDir),0.,1.);
  float rim = pow(1.-facing,3.);
  float s = vCabinet.y;
  float d = ${((caseProfile.rear-caseProfile.bumper)/2).toFixed(4)} - vCabinet.z;
  vec2 lamp = ${shelfValue('s',l=>'vec2('+l.light.map(v=>v.toFixed(4)).join(',')+')')};
  float wash = .74+.23*exp(-3.7*abs(lamp.x-d))-.31*smoothstep(.60,.979,d);
  float rail = pow(max(0.,cos(reflected.y*9.3 + reflected.x*4.7 + reflected.z*3.6)),48.);
  float track = pow(max(0.,cos(9.51*reflected.x+1.4*reflected.y+vCabinet.x*1.03)),21.);
  float line = 1.-smoothstep(.004,.039,abs(reflected.y-.46-.087*reflected.z));
  float shine = (.21+.79*track)*rail + .46*line + .33*pow(max(0.,reflected.y),28.);
  vec3 lightColor = vec3(1.01,1.018,1.056);
`;

const solid = `
  vec3 dye = diffuseColor.rgb;
  float topLight = .66+.37*n.y+.082*n.x+.15*max(0.,dot(n,vec3(.45,.8,-.4)));
  float amount = .021;
  if(vSurface > .5 && vSurface < 2.5 || vSurface > 5.5) {
    // Two spatial frequencies, filtered at grazing angles. Grain stays in
    // the product as the visitor walks, like the small veins on the flesh.
    vec3 p = vLocal*1000.;
    float scale = length(fwidth(p));
    vec3 noisePoint=fract(floor(p*1.6)*vec3(.1031,.0973,.11369));
    noisePoint+=dot(noisePoint,noisePoint.yzx+33.33);
    float grain=fract((noisePoint.x+noisePoint.y)*noisePoint.z)-.5;
    float mottling = sin(p.x*.85+p.z*.28+sin(p.y*.93))*sin(p.z*1.73+p.y*.86);
    float cloud = sin(p.z*.46+p.x*.08)*sin(p.y*.23+p.x*.41+sin(p.z*.31));
    grain *= 1.-smoothstep(.24,1.85,scale);
    mottling *= 1.-smoothstep(.51,3.7,scale);
    if(vSurface < 1.5) {
      dye *= 1.+.47*grain+.16*mottling+.079*cloud;
      amount = .074;
    } else if(vSurface < 2.5) {
      dye *= 1.+.24*grain+.05*mottling+.027*cloud;
    } else if(vSurface < 6.5) {
      float toasted = clamp(.26+.29*cloud+.14*mottling+grain*.33,0.,.87);
      dye *= (1.+.28*grain+.21*mottling)*mix(vec3(1.12,1.13,.97),vec3(.47,.19,.086),toasted);
      amount = .079;
    } else {
      dye *= 1.+.36*grain+.083*mottling+.10*cloud;
      amount = .16;
    }
  } else if (vSurface>2.5 && vSurface<3.5) {
    amount = .19;
    dye += .015*rim;
  } else if(vSurface>3.5 && vSurface<4.5) {
    float fold = cos(dot(vLocal.xz,vec2(1711.,1040.)));
    dye *= .54+.44*track+.34*line+.122*fold;
    amount = .45;
  } else if(vSurface>4.5) {
    topLight = .87+.16*n.y;
    amount = .016;
  }
  float led = (.58+.445*wash)*topLight;
  vec3 pigment = dye*lightColor*led;
  outgoingLight = .84*pigment + .135*min(outgoingLight,1.10*dye)
    + lightColor*amount*(shine+.25*rim) + .086*min(totalSpecular,vec3(.33));
`;

const plastic = `
  float edge = 1.-step(.35,abs(vSurface+3.));
  float film = 1.-step(.35,abs(vSurface+4.));
  float snap = .5+.5*sin(vLocal.y*1750.+vLocal.x*55.);
  float streak = shine + .37*line + .21*track;
  float bar = 1.-smoothstep(.009,.071+fwidth(reflected.z),abs(reflected.z-.42+.10*sin(5.*vCabinet.x)));
  float shineLine = bar*smoothstep(.02,.39,reflected.y);
  float gleam = clamp(streak+.29*edge*snap+.62*shineLine,0.,1.);
  outgoingLight = lightColor*mix(vec3(.116,.146,.158),vec3(1.),.33+.66*gleam);
  diffuseColor.a = min(.86,.071+edge*(.26+.11*snap)+.36*rim + .315*gleam + .19*shineLine + film*.17);
`;

const honeyGlaze = `
  vec2 loc = vec2(vLocal.x + .54*vLocal.y, vLocal.z - .68*vLocal.y);
  float glowY = smoothstep(0.,.074,vLocal.y);
  if (vSurface > 7.5) {
    vec3 rough = texture2D(pores,loc*1.39).rgb;
    vec3 mid = texture2D(pores,loc*.356).rgb;
    vec3 slow = texture2D(pores,loc*.109).rgb;
    float glaze = smoothstep(.26,.81,mid.x*.56+slow.r*.44);
    float blister = smoothstep(.628,.914,rough.g*.70+mid.y*.30);
    float roast = .18+.72*glaze+.15*slow.b;
    vec3 amber = mix(vec3(1.22,1.55,1.16),vec3(.41,.156,.066),roast);
    float oil = smoothstep(.29,.92,mid.b+.32*rough.r);
    float gloss = pow(max(0.,dot(n,normalize(vec3(.32,1.,-.29)))),13.);
    if(vSurface < 8.5) {
      dye *= amber*(1.-.33*blister)*(.79+.43*rough.r);
      float fleck=smoothstep(.897,.965,rough.y*.76+mid.x*.24);
      float crust=smoothstep(.45,.835,slow.z*.43+mid.g*.46+rough.r*.11);
      dye *= mix(vec3(1.),vec3(.58,.31,.18),crust*.82);
      dye *= 1.-.77*fleck;
      dye += vec3(.11,.051,.018)*oil*gloss;
    } else if(vSurface < 9.5) {
      float fibres=sin((vLocal.x*.26+vLocal.y*.66+vLocal.z)*3712.+8.*mid.y);
      dye *= .77+.16*fibres+.31*rough.x;
    } else if(vSurface < 10.5) {
      float marks = cos(vLocal.x*361.+vLocal.z*146.+1.3*slow.g+.43*mid.x);
      float stripes=smoothstep(.64,.954,marks)*(.31+.67*glaze);
      dye *= mix(amber,vec3(.146,.05,.034),stripes)*(.86+.23*rough.x);
    } else {
      dye *= mix(vec3(1.14,1.1,.93),vec3(.54,.30,.23),glaze) * (.86+.28*rough.b);
      dye += vec3(.035,.015,.006)*oil;
    }
    amount = .026+.139*oil;
    topLight = .39+.681*max(0.,n.y)+.27*max(0.,dot(n,vec3(-.44,.81,-.48)));
    dye *= (.49+.54*glowY);
  }
`;

// A small tile of independent noise channels for the blistered skin and
// seasoning. The texture follows the other department material resources.
function spice(stock) {
  const rand=randomSource(3317);
  const map=new DataTexture(Uint8Array.from({length:256*256*4},()=>Math.floor(rand()*256)),256,256);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=LinearMipmapLinearFilter;
  map.magFilter=LinearFilter;
  map.needsUpdate=true;
  if(stock.textures)stock.textures['emporter-peau']=map;
  return map;
}

function stockMaterial(stock, map, transparent, warm, pores) {
  const m = stock.material({ vertexColors:true, map, transparent, roughness:.52, toneMapped:false,
    side:DoubleSide, depthWrite:!transparent, forceSinglePass:true });
  m.customProgramCacheKey=()=> 'emporter-stock-'+(transparent?'pet':'ink')+(warm?'-hot':'');
  m.onBeforeCompile=shader=>{
    if (pores) shader.uniforms.pores={value:pores};
    shader.vertexShader=common+'attribute float finishCode;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vCabinet = (instanceMatrix * vec4(transformed,1.)).xyz;
      vLocal = position;
      vSurface = finishCode;
      vPrint = uv;
    `);
    const color = warm&&!transparent?solid.replace('float led =', honeyGlaze+'float led ='):solid;
    shader.fragmentShader=(pores?'uniform sampler2D pores;\n':'')+common+shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        if (abs(vSurface-5.)<.1) {
          diffuseColor *= texture2D(map,vPrint);
          if(diffuseColor.a<.44)discard;
        }
      #endif
    `).replace('#include <opaque_fragment>',highlights+(warm?`
      lightColor = vec3(1.29,.934,.615);
      wash = .84+.26*cos(vCabinet.x*7.)*cos(vCabinet.z*9.);
      shine += .216*track + .26*smoothstep(.94,1.,cos(reflected.y*7.1+2.*reflected.x));
    `:'')+(transparent?plastic:color)+'\n#include <opaque_fragment>');
  };
  return m;
}

export function counterMaterials(stock,shared) {
  const map=printMap(shared);
  const contact=stock.material({color:0x120d09,transparent:true,depthWrite:false,toneMapped:false});
  contact.customProgramCacheKey=()=>'emporter-tray-contact';
  contact.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 vFoot;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvFoot = position.xy*2.;');
    shader.fragmentShader='varying vec2 vFoot;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float r=length(abs(vFoot)*abs(vFoot));
      diffuseColor.a=.68*(1.-smoothstep(.4,1.,r));
      #include <opaque_fragment>
    `);
  };
  const inscription=stock.material({map,roughness:.58,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.29});
  const hot = { solid:stockMaterial(stock,map,false,true,spice(stock)),
    clear:stockMaterial(stock,null,true,true), contact };
  return { inscription, hot, stand:shared.glass, solid:stockMaterial(stock,map,false,false), clear:stockMaterial(stock,null,true,false), contact };
}

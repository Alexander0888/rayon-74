import * as THREE from 'three';
import { randomSource } from '../../model.js';

// Mips filter the finest fibres, pores and highlights as the camera retreats.
function grains() {
  const n = 256,
    data = new Uint8Array(n * n * 4),
    rnd = randomSource(262734);
  for (let i = 0; i < data.length; i++) data[i] = Math.floor(rnd() * 256);
  const map = new THREE.DataTexture(data, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

const varying = 'varying vec4 saladSurface; varying vec3 localMM;\n';
const textureDetail = `
  float kind = floor(saladSurface.z+.5);
  float ao = clamp(saladSurface.w,0.,1.);
  vec2 st = saladSurface.xy;
  vec2 q = localMM.xz + localMM.y*vec2(.38,-.52);
  vec4 grain = texture2D(crumb, q*.0196)-.5;
  vec4 mottle = texture2D(crumb, q*.0021)-.5;
  vec3 jitter = grain.rgb*.77 + mottle.gba*.23;
  float clear = 1.-smoothstep(.20,.95,length(fwidth(q)));
  float fresher = 1.;
  float cloudy = texture2D(crumb,q*.00071).r-.5;
  float wrinkle = (mottle.y+.17*grain.x);
  float crack=1.-smoothstep(.012,.068,abs(wrinkle));
  float rough = .45;
  float relief = .14;
  float wet = .045;
  float glow = .017;
  if (kind<=4.) {
    float s=abs(st.x), t=st.y;
    float phase = t*(kind==4.?21.:33.) - 3.9*pow(s,.81) + .4*sin(7.*st.x+t*21.);
    float spine = 1.-smoothstep(.013,.062+.043*(1.-t),s);
    float branch = (1.-smoothstep(.018,.125,abs(sin(phase))))*(1.-s);
    float fibers = sin(st.x*51.+sin(8.*t)+5.*s+1.25*mottle.x);
    float vein = .57*spine*(1.-.84*t) + .15*branch*clear;
    if (kind==2.) vein += .082*fibers;
    vec3 rib = kind==4. ? vec3(.47,.709,.103) : vec3(.98,.96,.74);
    if (kind==3.) rib = vec3(.85,.38,.58);
    diffuseColor.rgb=mix(diffuseColor.rgb,rib,max(.0,vein)*.59);
    fresher += .069*mottle.g+.126*grain.r+.044*fibers*clear;
    if (kind==4.) {
      float secondary=1.-smoothstep(.012,.069,abs(s-.33*sin(3.21*t)));
      fresher += .193*cloudy + .26*branch*clear + .096*secondary*(1.-t);
      diffuseColor.rgb+=vec3(.025,.033,.001)*(.5+.5*cloudy);
    }
    rough=kind==4.? .337:.412;
    relief=.158;
    glow=.034;
    wet=.116;
  } else if (kind==6.) {
    float slice=.7*st.x+.3*st.y;
    fresher += .031*mottle.x+.008*grain.r+.018*clear*sin(228.*slice+1.13*cloudy);
    rough=.39;
    relief=.067;
    wet=.132;
  } else if (kind==7.) {
    float ring = length(st+vec2(.11,.16))+.038*mottle.x+.014*grain.x;
    float crumble = (1.-smoothstep(.0,.091,abs(sin(ring*15.))))*.16;
    float fissure=crack*smoothstep(-.02,.21,cloudy)*.16;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.662,.147),.146+.29*mottle.g);
    diffuseColor.gb*=1.-fissure-.54*crumble;
    rough=.875;
    relief=.61;
    fresher += .34*grain.g + .16*mottle.y - .65*crumble-.28*fissure;
    wet=.008;
  } else if (kind==8.) {
    float seam=sin(st.y*34.+sin(5.*st.x+2.*st.y)*2.+st.x*7.+1.4*mottle.b);
    fresher += .016*seam+.065*grain.w+.033*mottle.r;
    float pulled = .5+.5*sin(18.*st.x+11.*st.y+4.*sin(6.*st.y)+1.6*mottle.x);
    fresher -= .044*pow(pulled,4.);
    rough=.253;
    relief=.143;
    wet=.217;
  } else if (kind==9.) {
    rough=.246;
    relief=.041;
    wet=.24;
    fresher += .067*mottle.r+.039*grain.b;
  } else if (kind==10.) {
    float r=length(st);
    float edge=smoothstep(.77,.89,r);
    float flesh=1.-smoothstep(.04,.14,abs(r-.865+.023*cloudy));
    float split=abs(st.x+.028*mottle.x+.063*sin(st.y*6.));
    float pith=(1.-smoothstep(.035,.129,split))*(1.-smoothstep(.2,.815,r));
    float core=1.-smoothstep(.023,.395,r+.084*mottle.r+.038*grain.b);
    vec3 juice=mix(vec3(.488,.002,.016),vec3(.90,.032,.005),.54+cloudy*.62);
    diffuseColor.rgb=mix(diffuseColor.rgb,juice,.61*(1.-edge));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.252,.092),.54*pith+.41*core);
    diffuseColor.rgb+=vec3(.112,.048,.013)*flesh*(.83+cloudy);
    fresher += .17*mottle.r+.25*grain.r+cloudy*.20;
    rough=.268+.105*edge;
    relief=.098+.183*edge;
    wet=.229-.135*edge;
    glow=.038;
  } else if (kind==11.) {
    relief=.124;
    wet=.154;
    rough=.237;
  } else if (kind==12.) {
    float grooves=cos(st.y*21.+3.2*sin(st.x*7.+cloudy)+.94*mottle.y);
    float crease=(1.-smoothstep(0.,.2,abs(grooves)))*clear;
    fresher+=.32*grain.r+.24*mottle.g-.31*crease;
    relief=.30;
    wet=.153;
    rough=.493;
  } else if (kind==13.) {
    float crisp=smoothstep(.15,.43,grain.g-.28*mottle.b);
    float marble=smoothstep(.22,.43,mottle.x+cloudy*.4+.37*grain.g);
    fresher+=.41*grain.r+.43*mottle.g+.21*cloudy;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.036,.025),marble*.56);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.544,.244),.34*crisp);
    relief=.43;
    wet=.27;
    rough=.312+.118*cloudy;
  }
  diffuseColor.rgb *= fresher;
  roughnessFactor=clamp(rough+.078*grain.x,.18,1.);
`;
const light = `
  vec3 V=normalize(vViewPosition);
  vec3 R=reflect(-V,normal)*mat3(viewMatrix);
  float edge=pow(1.-abs(dot(V,normal)),3.);
  float strip=1.-smoothstep(.018,.135,abs(R.x+.325));
  float strip2=1.-smoothstep(.012,.06,abs(R.x+.41));
  float spot=smoothstep(.979,.999,dot(R,normalize(vec3(.29,1.,-.32))));
  float glints=wet*smoothstep(.02,.7,R.y)*(.097*strip+.084*strip2+spot);
  vec3 body=.164*diffuseColor.rgb+.59*totalDiffuse;
  // Soft shoulder before the white point. Keep the albumen translucent
  // and the curds warm even directly underneath a light.
  vec3 shoulder=max(vec3(0.),body-.59);
  body=min(body,vec3(.59))+.35*(1.-exp(-shoulder/.41));
  float bead=smoothstep(.975,.999,dot(R,normalize(vec3(-.37,1.,.12))));
  float gel = 1.-smoothstep(.16,.36,abs(kind-10.));
  float pearl=1.-smoothstep(.16,.36,abs(kind-8.));
  vec3 sheen=min(vec3(.71-.49*gel),totalSpecular*(.65-.35*gel))+vec3(glints+glow*edge);
  sheen+=vec3(.99,.921,.843)*(.23*gel+.27*pearl)*bead;
  if (kind==10.) {
    // Wet pinpoints at the outer meniscus, without bleaching a whole locule.
    float rim=smoothstep(.67,.83,length(st));
    float beadlet=smoothstep(.22,.46,grain.x+.19*mottle.b);
    sheen*=.36+.28*rim+.77*beadlet;
    body.r*=.945+.105*rim;
  }
  if (kind==8.) body+=vec3(.046,.032,.009);
  if (kind==9. || kind==10.) {
    body.gb*=.74;
    body.r=body.r*(.96+.115*cloudy)+.061;
  }
  outgoingLight=body*ao+sheen*ao*ao;
`;

export function foodMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false });
  const map = grains();
  m.userData.castShadow = false;
  m.customProgramCacheKey = () => 'salad-food';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.crumb = { value: map };
    shader.vertexShader =
      'attribute vec4 salad;\n' +
      varying +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      saladSurface=salad;
      localMM=1000.*position;
    `,
      );
    shader.fragmentShader =
      'uniform sampler2D crumb;\n' +
      varying +
      shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + textureDetail)
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\nnormal=normalize(normal+relief*jitter);',
        )
        .replace('#include <opaque_fragment>', light + '\n#include <opaque_fragment>');
  };
  m.addEventListener('dispose', () => map.dispose());
  return m;
}

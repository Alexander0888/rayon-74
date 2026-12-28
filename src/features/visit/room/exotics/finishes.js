import * as THREE from 'three';
import { oakFace, screws, seatZ } from './plateMount.js';

// Keep the original contact volume and oak/pine photographs. The high
// resolution grain runs along each board, even on the short ends of a crate.
const grainNoise = `
  float hashGrain(vec2 p) {
    vec3 r = fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    r += dot(r, r.yzx + 33.33);
    return fract((r.x+r.y)*r.z);
  }
  float grainAt(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hashGrain(i),hashGrain(i+vec2(1.,0.)),f.x),
               mix(hashGrain(i+vec2(0.,1.)),hashGrain(i+1.),f.x), f.y);
  }
`;
// Contact penumbrae below the resolution of the room shadow map.
// All coordinates in this function are millimetres on the receiving face.
const mounting = `
  uniform vec3 mount[3];
  float stampDistance(vec2 p) {
    vec2 q = abs(p) - vec2(33.86,15.35);
    return max(max(q.x,q.y),.7071*(q.x+q.y+1.96));
  }
  float headOcclusion(vec2 p, vec3 head, float base) {
    float height = max(0.,head.z-base);
    vec2 axis = vec2(.32,-.61);
    vec2 delta = p-head.xy;
    float blur = .32+height*.194;
    float d = length(delta-axis*(height+.81));
    float contact = 1.-smoothstep(1.90,3.24,length(delta));
    float shade = 1.-smoothstep(2.24-blur,2.24+blur,d);
    float stem = length(delta-axis*clamp(dot(delta,axis)/dot(axis,axis),max(0.,height-9.56),height));
    float core = 1.-smoothstep(.86-blur*.5,1.43+blur,stem);
    return (.33*shade/(1.+height*.112) + .32*core/(1.+height*.055)
      + .27*contact*exp(-height*1.09)) * (1.-smoothstep(18.,48.,height));
  }
  float mountShadow(vec2 point, bool onOak) {
    vec2 p = point*1000.;
    vec3 back = mount[0]*1000.;
    vec2 direction = vec2(.32,-.61);
    float value = 1.;
    if (onOak) {
      float lift = max(back.z,0.);
      float blur = 1.05+lift*.34;
      float fall = 1.-smoothstep(3.,94.,lift);
      float penumbra = stampDistance(p-back.xy-direction*(lift+3.1));
      float contact = stampDistance(p-back.xy-direction*.84);
      value -= .41*fall*(1.-smoothstep(-blur,blur,penumbra))
             + .44*exp(-lift*.29)*(1.-smoothstep(-.47,1.37,contact));
    }
    float deckZ = onOak ? 0. : 4.3;
    float strength = onOak ? 1. : 1.-smoothstep(.1,8.,back.z);
    return max(.17,value*(1.-strength*(headOcclusion(p,mount[1]*1000.,deckZ)
      +headOcclusion(p,mount[2]*1000.,deckZ))));
  }
`;


const wood = `
  vec2 q = fibre.yz + vec2(.122,.043);
  float endFace = smoothstep(.61,.98,abs(fibre.w));
  float radius = length(q * vec2(.87,1.35));
  float drift = grainAt(vec2(fibre.x*11.,radius*36.))-.5;
  float vessel = radius + .0012*drift + .00033*sin(fibre.x*29.+radius*170.);
  float ring = vessel*386. + .14*grainAt(q*113.);
  float pores = smoothstep(.48,.92,grainAt(vec2(fibre.x*187.,vessel*5030.)));
  float ribbons = grainAt(vec2(fibre.x*46.,vessel*2650.));
  float groove = pow(.5+.5*cos(6.283*ring), 6.);
  float speckle = grainAt(vec2(fibre.x*1410.,vessel*7850.));
  float cut = grainAt(q*3100.);
  float detail = 1.-smoothstep(.00015,.00145,length(fwidth(fibre.xyz)));
  float heart = .14*drift + .12*(ribbons-.5);
  float grain = .3*(ribbons-.42) - .34*pores + .2*(speckle-.5) - .14*groove;
  float endGrain = .33*(cut-.5) - .32*groove;
  outgoingLight *= 1.+detail*mix(grain,endGrain,endFace)+heart*.6-.18*endFace;
  outgoingLight += vec3(.013,.006,.0025) * (1.+grain*detail);
  // Broad reflected light on the moving plank, caught by its chamfer.
  if (liftTime < -2.5 && timberPoint.z > .016 && abs(timberPoint.x)<.16)
    outgoingLight *= mountShadow(timberPoint.xy,true);
  float stage = travel - liftTime;
  float edge = smoothstep(.07,.89,1.-abs(normal.y));
  float catchLight = smoothstep(0.,.115,stage)*(1.-smoothstep(.128,.44,stage));
  outgoingLight += vec3(1.,.62,.26)*catchLight*(.038+.086*edge);
`;

const metal = `
  vec3 eye = normalize(vViewPosition);
  vec3 reflection = reflect(-eye, normal);
  float grazing = pow(1.-clamp(dot(normal,eye),0.,1.), 3.);
  vec2 p = bench.xy + bench.z*vec2(.28,.63);
  float radial = length(bench.xz);
  float cut = sin(radial*23540. + .68*sin(bench.y*417.));
  float fine = 1.-smoothstep(.00019,.00135,length(fwidth(p)));
  float grain = fract(sin(dot(floor(p * vec2(1380.,10100.)), vec2(12.9898,78.233))) * 43758.5) - .5;
  float scratch = sin(p.y*13000.+sin(p.x*63.) + 2.*grain);
  float strip = smoothstep(.775,.992, dot(reflection, normalize(vec3(-.74,.47,.43))));
  float card = 1.-smoothstep(.016,.19,abs(reflection.x-.25*reflection.y-.65));
  float floorBounce = smoothstep(.35,.96,-reflection.y);
  float worn = .7+.3*sin(bench.x*131.+sin(bench.y*51.)+bench.z*192.);
  outgoingLight *= 1.+fine*(.235*grain+.059*scratch+.063*cut);
  float seam = 1.-smoothstep(.012,.075,abs(reflection.y+.14*reflection.x-.35));
  outgoingLight += polish * (.046*seam + .011) * (.75+.25*cut*fine);
  outgoingLight += polish * (
    vec3(.86,.907,1.) * (.174*card+.057*floorBounce) +
    vec3(1.,.846,.617) * (.23*strip+.017) +
    vec3(.77,.84,.91) * (.18*grazing*worn+.016*grain*fine));
  // The flanks are blackened, the fillets burnished. Limit the broad
  // reflection when all fourteen spoke flats line up with the key light.
  float sheen = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
  float fillet = 1.-smoothstep(.86,.996,flatness);
  float knee = .072 + .21*fillet + .15*grazing;
  float excess = max(0., sheen-knee);
  float glancing = .5+.5*cos(4.1*reflection.x + 3.6*reflection.y);
  outgoingLight += mechanism * blued * vec3(.88,.94,1.) *
    (.006+.013*glancing + fillet*(.045 + .114*glancing) + .072*grazing);
  outgoingLight *= mix(1., (knee+.086*excess/(.086+excess))/max(sheen,.0001), blued*step(knee,sheen));
`;

const engraving = `
  // Brushed brass and bevels respond only to the studio and viewing angle.
  float s = reflection.x - .29*reflection.y + 9.*bench.x;
  float reflected = .36 + .34*cos(s*2.6) + .22*cos(s*5.9+.65);
  float rim = 1.-smoothstep(.81,.997,abs(faceNormalZ));
  float brush = grainAt(bench.xy * vec2(125.,8420.))-.5;
  float glint = smoothstep(.17,.98,dot(normal,normalize(vec3(-.5,.82,.31))));
  float shade = smoothstep(.2,.84,dot(normal,normalize(vec3(.31,-.92,.24))));
  outgoingLight *= (1.-.36*shade) * (.86 + .36*brush*fine + .26*sin(bench.x*84.+s));
  outgoingLight += vec3(1.,.646,.218) * (.04+.23*reflected+rim*(.05+1.47*glint));
  outgoingLight *= mountShadow(bench.xy,false);
  // A ruled line stops just inside the clipped corners.
  vec2 rule = abs(bench.xy) - vec2(.03255,.01405);
  float outline = max(max(rule.x,rule.y),rule.x+rule.y+.002);
  float stroke = 1.-smoothstep(.00007,.00019,abs(outline));
  outgoingLight *= 1.-.64*stroke*fine;
  outgoingLight += vec3(.45,.22,.07) * fine * (1.-smoothstep(.00005,.00015,abs(outline+.00023)));
`;

function patch(material, key, uniforms, effect = '') {
  const setup = material.onBeforeCompile;
  const program = material.customProgramCacheKey();
  const variant = effect === metal ? 'alloy' : key;
  material.customProgramCacheKey = () => 'charrette-' + variant + '-' + program;
  material.onBeforeCompile = shader => {
    setup.call(material, shader);
    Object.assign(shader.uniforms, uniforms);
    const plaque = effect.endsWith(engraving);
    const varying = effect === wood ? 'varying vec4 fibre; varying float liftTime; varying vec3 timberPoint;\n' : 'varying vec3 bench; varying float flatness;\n' + (plaque ? 'varying float faceNormalZ;\n' : '');
    const vertex = effect === wood
      ? 'timberPoint = position; liftTime = liftAt; fibre = vec4(grainAxis.xyz + vec3(0.,.012*fract(grainOrigin*9.7),0.),grainAxis.w);'
      : 'bench = position; flatness = max(abs(normal.x),max(abs(normal.y),abs(normal.z)));' + (plaque ? 'faceNormalZ = normal.z;' : '');
    shader.vertexShader = (effect === wood ? 'attribute vec4 grainAxis; attribute float grainOrigin; attribute float liftAt;\n' : '') + varying +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex);
    shader.fragmentShader = (effect === wood || plaque ? grainNoise + mounting : '') + varying + 'uniform float blued, mechanism, travel; uniform vec3 polish;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', effect + '\n#include <opaque_fragment>');
  };
  return material;
}

export function finishes() {
  const mechanism = { value: 0 }, time = { value: 0 };
  const rest = [new THREE.Vector3(), ...screws.map(({x}) => new THREE.Vector3(x,0,seatZ-oakFace))];
  const mount = { value: rest };
  const materials = new Set(), borrowed = new Map();
  function install(key, material, effect, color = 0xffffff, blued = 0) {
    materials.add(material);
    material.name = 'Charrette · ' + key;
    return patch(material, key, { mount, mechanism, travel: time, blued: { value: blued }, polish: { value: new THREE.Color(color) } }, effect);
  }
  function alloy(key, color, metalness, roughness, shine, { plate = false, blued = 0 } = {}) {
    const mat = new THREE.MeshStandardMaterial({ color, metalness, roughness });
    return install(key, mat, metal + (plate ? engraving : ''), shine, blued);
  }
  function timber(original) {
    if (!borrowed.has(original)) {
      const mat = original.clone();
      mat.onBeforeCompile = original.onBeforeCompile;
      mat.customProgramCacheKey = original.customProgramCacheKey.bind(original);
      mat.roughness = .54;
      mat.bumpScale *= .57;
      borrowed.set(original, install('bois', mat, wood));
    }
    return borrowed.get(original);
  }
  return {
    mount, rest, mechanism, time, timber,
    iron: alloy('fer bruni', 0x39373a, .66, .38, 0xb9c1c9, { blued: .91 }),
    black: alloy('acier bleui', 0x1d2026, .53, .46, 0x858f9a, { blued: .96 }),
    steel: alloy('acier satiné', 0x989d9e, .82, .29, 0xe2ecff),
    brass: alloy('laiton tourné', 0xd7a24d, .78, .275, 0xffcd83),
    plate: alloy('laiton brossé', 0xd09a47, .79, .33, 0xffd28b, { plate: true }),
    slot: install('fond de fente', new THREE.MeshStandardMaterial({ color: 0x111823, roughness: .76, metalness: .26 }), ''),
    recess: install('gravure', new THREE.MeshStandardMaterial({ color: 0x311d11, roughness: .68 }), ''),
    dispose(release = material => material.dispose()) { for (const m of materials) release(m); },
  };
}

import { DoubleSide, RepeatWrapping, Vector2 } from 'three';
import { paintedTexture } from '../../../texture.js';
import { randomSource } from '../../../model.js';

// Textures belong to this one visit and are disposed with its other prints.
// Keep the headless geometry tests independent of a browser canvas.
export function paint(stock, key, w, h, draw) {
  if (!stock.textures || typeof document === 'undefined') return null;
  const name = 'emporter-cuisine-' + key;
  if (stock.textures[name]) return stock.textures[name];
  const map = paintedTexture(w, h, draw);
  map.anisotropy = 4;
  stock.textures[name] = map;
  return map;
}

function brushed(stock) {
  const map = paint(stock, 'brossage', 1024, 1024, (ctx, w, h) => {
    const rand = randomSource(742);
    ctx.fillStyle = '#bcbcbc';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5300; i++) {
      const x = rand() * w,
        y = rand() * h;
      ctx.fillStyle = rand() > 0.48 ? 'rgba(255,255,246,.125)' : 'rgba(33,28,25,.083)';
      ctx.fillRect(x, y, 7 + rand() * 359, 0.25 + rand() * 0.85);
    }
    for (let i = 0; i < 550; i++) {
      const x = rand() * w,
        y = rand() * h,
        a = rand() * 6.28,
        d = rand() * 77 + 10;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + 0.54 * d * Math.cos(a + 0.13),
        y + 0.54 * d * Math.sin(a + 0.13),
        x + d * Math.cos(a),
        y + d * Math.sin(a),
      );
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,.54)' : 'rgba(37,29,23,.27)';
      ctx.lineWidth = 0.48 + rand() * 0.86;
      ctx.stroke();
    }
    // Wipe arcs and a few dried droplets, distinct from the straight grain.
    for (let i = 0; i < 65; i++) {
      const x = rand() * w,
        y = rand() * h,
        r = rand() * 3 + 0.6;
      ctx.fillStyle = 'rgba(247,246,247,.13)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 6.3);
      ctx.fill();
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = 'rgba(22,27,25,.19)';
      ctx.beginPath();
      ctx.arc(x, y, r, 1, 4);
      ctx.stroke();
    }
    for (let i = 0; i < 13; i++) {
      const x = rand() * w,
        y = rand() * h,
        r = rand() * 250 + 40,
        t = rand() * 6.28;
      for (let j = 0; j < 14; j++) {
        ctx.beginPath();
        ctx.arc(x, y, r + rand() * 27, t, t + rand() * 0.9 + 0.45);
        ctx.strokeStyle = 'rgba(255,250,241,.052)';
        ctx.lineWidth = rand() * 3;
        ctx.stroke();
      }
    }
  });
  if (map) map.wrapS = map.wrapT = RepeatWrapping;
  return map;
}

// Reflected gallery opposite the oven doors. The table, two LCDs, black
// rails, pools of light and shelving are painted entirely from primitives.
function environment(stock) {
  const map = paint(stock, 'reflets', 1536, 768, (ctx, w, h) => {
    const rand = randomSource(305);
    const band = (x, y, r, s, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, r, s);
    };
    band(0, 0, w, h, '#928e84');
    for (let i = 0; i < 18; i++) {
      const x = i * 92;
      band(x, 0, 91, 252, i % 2 ? '#676361' : '#726d65');
      band(x, 118, 91, 5, '#3c382e');
      for (const cy of [122, 193]) {
        band(x + 33, cy, 14, 13, '#242528');
        band(x + 35, cy + 10, 10, 3, '#ffe9ac');
      }
      band(x, 229, 91, 174, '#333237');
      for (let row = 0; row < 4; row++) {
        for (let j = 0; j < 11; j++) {
          const y = 245 + row * 33;
          band(
            x + j * 8,
            y + rand() * 8,
            7,
            19,
            ['#ad5122', '#879247', '#c17436', '#cab164', '#572923', '#d9c7a9'][Math.floor(rand() * 6)],
          );
        }
        band(x, 269 + row * 33, 90, 3, '#ffe7c3');
      }
    }
    band(0, 363, w, 14, '#bc9567');
    band(0, 377, w, 86, '#48484a');
    for (const x of [440, 893]) {
      band(x + 29, 421, 15, 46, '#24232a');
      band(x, 380, 78, 52, '#1d1c23');
      band(x + 5, 385, 68, 41, '#a4dacf');
      band(x + 10, 399, 22, 18, '#83b8b4');
      band(x + 40, 397, 25, 4, '#d9e5d5');
    }
    band(0, 463, w, 12, '#ccbfa8');
    for (let i = 0; i < 19; i++) {
      band(i * 83, 475, 82, 126, '#8f8b83');
      band(i * 83 + 2, 477, 79, 6, '#48474a');
      band(i * 83, 601, 84, 30, '#363538');
      band(i * 83, 631, 82, 137, '#c6bba9');
    }
  });
  if (map) map.wrapS = RepeatWrapping;
  return map;
}

const surface = `
  vec3 V=normalize(vViewPosition);
  vec3 N=normal * mat3(viewMatrix);
  vec3 R=reflect(-V,normal) * mat3(viewMatrix);
  R.x=-R.x;
  float rim=pow(clamp(1.-dot(normal,V),0.,1.),3.);
  vec3 p=vBench;
  vec2 xy=vec2(p.x+p.z*.31,p.y+p.z*.14);
  if(abs(N.y)>.74)xy=vec2(p.x,p.z);
  else if(abs(N.x)>.74)xy=vec2(p.z,p.y);
  float wear=texture2D(satinMap,xy*vec2(1.48,2.5)).r-.504;
  float brush=texture2D(satinMap,xy*vec2(.64,1.14)+.14).g-.504;
  float wave=.0028*sin(p.x*59.+p.y*34.+p.z*51.)+.002*sin(p.y*111.+p.z*13.);
  R.y+=wave+.046*wear;
  vec2 q=vec2(p.x+.83*R.x,p.y+1.19*R.y);
  vec2 sampleAt=vec2((q.x+1.03)*.106,clamp(.19+.203*q.y,.02,.98));
  vec3 store=texture2D(hallMap,sampleAt,polish+.72).rgb;
  float horizon=smoothstep(-.17,.27,R.y);
  float upper=smoothstep(.12,.91,R.y);
  vec3 sun=vec3(1.,.816,.572);
  vec3 sky=vec3(.80,.90,1.0);
  float rail=abs(R.y-.37+.064*R.x-.052*R.z);
  float glint=.64*exp(-rail*37.)+.43*exp(-abs(R.x+.36+.2*R.y)*25.);
  float track=pow(max(0.,cos(R.x*10.+R.y*2.8+R.z*7.46+p.x*.9)),16.);
  float strip=pow(max(0.,cos(R.z*8.4-R.y*13.+p.y*.79)),17.);
  float led=pow(max(0.,R.y),13.);
  vec3 beam=sun*(.52*track+.34*led)+sky*(.35*glint+.39*strip);
`;

const steel = `
  float gloss=clamp(1.-.198*polish,0.,1.);
  float sweep=.5+.5*sin(6.78*R.x-2.43*R.z+3.85*R.y+.7*p.x);
  vec3 inox=mix(vec3(.272,.23,.191),vec3(.189,.22,.255),horizon);
  inox*=.57+.51*sweep+.15*upper;
  inox+=mix(.076,.54,gloss)*store+beam*(.48+.42*gloss);
  inox+=vec3(1.,.98,.94)*(.013+rim*.075+.133*max(0.,N.y));
  inox*=clamp(1.+.68*wear+.39*brush,.54,1.43);
  float feet=.62+.38*smoothstep(.06,.58,p.y);
  inox*=feet*(.87+.13*smoothstep(-.32,.22,N.y));
  // The warm ribbons above the workstation run parallel to its edge.
  float counter=smoothstep(.79,.98,N.y)*(1.-smoothstep(.04,.37,abs(p.y-.915)));
  float pool=pow(max(0.,cos((p.x+R.x*.92)*3.83+.86)),21.);
  inox+=counter*sun*(.083+.32*pool+.24*strip)*vec3(1.,.769,.437);
  inox*=1.+counter*(1.085*wear+.68*brush);
  float pendant=pow(max(0.,cos(4.02*(p.x+R.x*1.38)-1.15)),32.);
  inox+=vec3(.91,.411,.087)*pendant*counter*(.25+.53*upper);
  if(p.z<1.91 && p.y<.929 && p.y>.68) {
    float keel=1.-smoothstep(.90,.923,p.y);
    float seam=smoothstep(1.12,1.32,p.z);
    inox*=1.-.39*keel-.14*(1.-seam);
  }
  float hollow=(1.-smoothstep(.745,.92,p.y))*smoothstep(.51,.71,p.y)*smoothstep(.2,.66,abs(N.y)+.32);
  inox*=1.-.41*hollow;
  // The steel behind each door receives much less light from the aisle.
  float chamber=smoothstep(3.37,3.82,p.z)*smoothstep(.83,1.05,p.y)*(1.-smoothstep(1.77,1.85,p.y));
  chamber*=smoothstep(3.51,3.58,p.x)*(1.-smoothstep(5.32,5.42,p.x));
  inox*=1.-.69*chamber;
  float cabinet=(1.-smoothstep(.65,.875,p.y))*smoothstep(3.35,3.94,p.z);
  inox*=1.-.45*cabinet;
  float trays=(1.-smoothstep(.77,.91,p.y))*smoothstep(2.5,2.585,p.z)*(1.-smoothstep(3.02,3.07,p.z));
  trays*=(1.-smoothstep(.78,.93,p.x));
  inox*=1.-trays*(.39+.175*(1.-N.y));
  float endWall=(1.-smoothstep(.28,.42,p.x))*smoothstep(2.41,2.66,p.z);
  inox*=1.-.29*endWall;
  outgoingLight=diffuseColor.rgb*inox*.78+.064*min(outgoingLight,vec3(.67));
`;
// Broad reflections on curved cookware. The flat cabinet light strips
// otherwise curl down the bowl like extra wires from the whisk.
const spun = `
  float sweep = .5 + .5 * sin(4.1 * R.x - 2.2 * R.z + .94 * R.y + .19 * p.x);
  float key = pow(max(0., .91 * R.x + .41 * R.z), 10.);
  float fill = pow(max(0., -.68 * R.x + .73 * R.z), 13.);
  vec3 pan = mix(vec3(.052,.047,.045), vec3(.383,.389,.406), sweep);
  pan += .086 * store + .39 * key * sky + .49 * fill * sun + .134 * glint;
  float bottom = smoothstep(.74,.98,N.y);
  pan = mix(pan, vec3(.268,.249,.232) + .127 * glint, bottom);
  pan *= clamp(.94 + .82 * wear + .58 * brush, .54, 1.37);
  pan *= .65 + .35 * smoothstep(.916,.994,p.y);
  outgoingLight = pan + .13 * rim + .095 * min(outgoingLight,vec3(.76));
`;

const glass = `
  vec3 glintColor=store+.49*beam+vec3(.023,.041,.057);
  outgoingLight=glintColor*diffuseColor.rgb;
  diffuseColor.a=min(.72,diffuseColor.a+.13*rim+.092*glint+.073*track+.17*abs(brush));
`;

function reflected(stock, uniforms, polish, opacity = 1, color = 0xffffff, finish = steel) {
  const clear = opacity < 1;
  const m = stock.material({
    roughness: 0.31,
    metalness: 0.42,
    toneMapped: false,
    transparent: clear,
    side: DoubleSide,
    depthWrite: !clear,
    forceSinglePass: true,
    opacity,
    color,
  });
  m.customProgramCacheKey = () => (clear ? 'atelier-vitre' : finish === spun ? 'atelier-bol' : 'atelier-metal');
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { polish: { value: polish } });
    shader.vertexShader =
      'varying vec3 vBench; uniform vec2 originBench;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      vec3 worldBench=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      vBench=vec3(originBench.x-worldBench.x,worldBench.y,worldBench.z-originBench.y);
    `,
      );
    shader.fragmentShader =
      'varying vec3 vBench; uniform sampler2D hallMap,satinMap;uniform float polish;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        surface + (clear ? glass : finish) + '\n#include <opaque_fragment>',
      );
  };
  return m;
}

// Browning follows the bird as a whole. Use the existing seasoning noise,
// with a soft key above each spit and falloff towards the back of the drum.
function skin(stock) {
  const material = stock.material({ vertexColors: true, roughness: 0.45, toneMapped: false, side: DoubleSide });
  material.customProgramCacheKey = () => 'atelier-peau-doree';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: stock.textures['emporter-peau'] };
    const vary = 'varying vec3 vFood,vGrill,vSkinNormal;\n';
    shader.vertexShader =
      vary +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      vFood=position;
      vSkinNormal=normal;
      vGrill=(instanceMatrix*vec4(transformed,1.)).xyz;
    `,
      );
    shader.fragmentShader =
      vary +
      'uniform sampler2D grain;\n' +
      'vec3 pores(vec3 p,vec3 axes){return axes.x*texture2D(grain,p.yz).xyz+axes.y*texture2D(grain,p.zx).xyz+axes.z*texture2D(grain,p.xy).xyz;}\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 p=vFood;
      vec3 axes=pow(abs(vSkinNormal),vec3(3.));
      axes/=max(.0001,dot(axes,vec3(1.)));
      p+=.037*vGrill;
      vec3 fine=pores(p*1.72,axes);
      vec3 medium=pores(p*.516,axes);
      vec3 broad=pores(p*.148,axes);
      float toasted=smoothstep(.19,.84,.27*medium.y+.13*fine.z+.60*broad.x);
      float fleck=smoothstep(.608,.861,fine.r*.72+medium.z*.28);
      float blister=smoothstep(.54,.92,medium.x*.68+fine.z*.32);
      vec3 dye=diffuseColor.rgb*mix(vec3(1.25,1.34,1.05),vec3(.27,.099,.046),toasted);
      dye*=1.-.76*fleck-.27*blister;
      dye*=.64+.68*fine.g;
      vec3 N=normalize(normal*mat3(viewMatrix));
      vec3 L=normalize(vec3(.45,.84,-.33));
      float direct=max(0.,dot(N,L));
      float side=max(0.,dot(N,vec3(-.56,.53,-.62)));
      float shine=pow(max(0.,dot(normal,normalize(normalize(vViewPosition)+mat3(viewMatrix)*L))),18.);
      float oil=smoothstep(.18,.86,medium.z+.31*fine.x);
      vec3 gloss=vec3(1.,.64,.29)*shine*oil*(.052+.38*blister+.23*fine.x);
      float facing=.51+.49*smoothstep(-.25,.144,vGrill.z);
      float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.);
      vec3 golden=vec3(1.28,.926,.583)*dye*(.31+direct*.648+side*.398+.18*rim);
      outgoingLight=(golden+gloss)*facing+.031*min(outgoingLight,vec3(.56));
      #include <opaque_fragment>
    `,
      );
  };
  return material;
}

export function kitchenFinishes(stock, shared, finishes, plan) {
  const uniforms = {
    originBench: { value: new Vector2(plan.origin.x, plan.origin.z) },
    hallMap: { value: environment(stock) },
    satinMap: { value: brushed(stock) },
  };
  const make = (key, w, h, draw, options = {}) => {
    const map = paint(stock, key, w, h, draw);
    return stock.material({
      map,
      roughness: 0.56,
      toneMapped: false,
      emissiveMap: map,
      emissive: 0xffffff,
      emissiveIntensity: 0.29,
      ...options,
    });
  };
  const shade = make(
    'ombre',
    160,
    160,
    (c, w, h) => {
      const gradient = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      gradient.addColorStop(0, 'rgba(52,42,31,.37)');
      gradient.addColorStop(0.62, 'rgba(41,35,27,.22)');
      gradient.addColorStop(1, 'rgba(46,38,29,0)');
      c.fillStyle = gradient;
      c.fillRect(0, 0, w, h);
    },
    { emissiveIntensity: 0, transparent: true, depthWrite: false },
  );
  return {
    ...shared,
    make,
    shade,
    contact: finishes.contact,
    roast: skin(stock),
    inox: reflected(stock, uniforms, 4.0),
    trim: reflected(stock, uniforms, 2.56),
    spun: reflected(stock, uniforms, 3.0, 1, 0xffffff, spun),
    polished: reflected(stock, uniforms, 1.62),
    etched: reflected(stock, uniforms, 4.6, 1, 0xb9b8b5),
    pane: reflected(stock, uniforms, 0.55, 0.106),
    smoked: reflected(stock, uniforms, 2.19, 0.41, 0x776f6a),
    polymer: stock.material({ color: 0xffffff, roughness: 0.39, metalness: 0.07, side: DoubleSide }),
    dark: stock.material({ color: 0x28262a, roughness: 0.35, metalness: 0.22, emissive: 0x100e10 }),
    enamel: stock.material({ color: 0x201e21, roughness: 0.17, metalness: 0.34, emissive: 0x131319 }),
    amber: stock.material({ color: 0xffd181, emissive: 0xffbc61, emissiveIntensity: 2.27, toneMapped: false }),
    ovenSteel: stock.material({ color: 0x62554c, metalness: 0.42, roughness: 0.56, emissive: 0x211e1c }),
    hearth: reflected(stock, uniforms, 2.56, 1, 0xd5995d),
  };
}

import * as THREE from 'three';
import { plane, randomSource } from '../../model.js';
import { loadDisplayTextures, paintedTexture } from '../../texture.js';
import { mapped } from './surface.js';

const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });

// A thin specular layer over the contents, separate from the opaque ink.
// Work in view space and reflect the strip lights in world space. Plastic
// highlights then move with the camera and never hide the whole label.
function plastic(stock, foil, welded) {
  const material = stock.material({ transparent: true, depthWrite: false, roughness: 0.19, toneMapped: false });
  material.customProgramCacheKey = () => 'four-m-film-' + welded;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.creases = { value: foil };
    shader.vertexShader = `
      varying vec2 filmUv;
      varying vec2 foldUv;
      varying vec3 filmRay;
      varying vec3 filmNormal;
      #include <fog_pars_vertex>
      void main(){
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        #include <fog_vertex>
        filmNormal = transformedNormal;
        filmRay = -mvPosition.xyz;
        filmUv = uv;
        vec3 seed = instanceMatrix[3].xyz;
        vec3 offset = fract(seed * vec3(51.23,172.091,34.827));
        vec2 corner = mix(uv,1.0-uv,step(vec2(.5),offset.xz));
        foldUv = corner * .914 + offset.yz * .086;
      }`;
    shader.fragmentShader = `
      uniform sampler2D creases;
      varying vec2 filmUv;
      varying vec2 foldUv;
      varying vec3 filmRay;
      varying vec3 filmNormal;
      #include <fog_pars_fragment>
      void main(){
        vec2 p = filmUv;
        vec3 eye = normalize(filmRay);
        vec3 n = normalize(filmNormal);
        float side = smoothstep(0.21,0.48,abs(p.x-0.5));
        float end = smoothstep(0.31,0.5,abs(p.y-0.5));
        vec3 fold = texture2D(creases,foldUv).rgb - .5;
        float fade = 1.0-smoothstep(0.006,0.038,length(fwidth(p)));
        vec2 crease = fold.xy * (.24 + .22 * (side + end)) * fade;
        n = normalize(n + vec3(crease,0.0));
        vec3 r = reflect(-eye,n) * mat3(viewMatrix);
        float rim = pow(1.0-clamp(dot(n,eye),0.0,1.0),3.6);
        // An overhead softbox, the cool rail and the dark gaps between strips.
        float sky = smoothstep(.24,.85,r.y);
        float panel = smoothstep(.73,.98,dot(r,vec3(.35,.897,-.267)));
        float strip = 1.0 - smoothstep(.0,.21,abs(r.z+.24));
        float edge = 1.0 - smoothstep(.0,.15,abs(r.x-.726));
        float spot = smoothstep(.974, .998, dot(r,vec3(-.51,.829,.231)));
        float glint = smoothstep(.26,.66,2.30*length(crease) + .45*abs(fold.z));
        float gloss = (panel * .20 + spot * .58 + .16 * strip * strip + .27 * edge * edge) * sky;
        float crinkle = smoothstep(.21,.94,side + end + fold.z);
        float weld = ${welded ? 'smoothstep(0.44,0.464,abs(p.y-.5))' : '0.0'};
        float ribs = weld*(.048+.091*(.5+.5*sin(521.0*p.y)*fade));
        float alpha = .008 + .27*rim + ribs + .025*crinkle + gloss * (.39+crinkle) + glint*(.081+.39*sky);
        vec3 light = mix(vec3(.35,.426,.44),vec3(.93,.972,1.0),max(sky,.56*weld));
        gl_FragColor = vec4(light,min(alpha,.83));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`;
  };
  return material;
}

// Reflect the ceiling in both sides of the end glass, most strongly at grazing angles.
function displayGlass(stock) {
  const material = stock.material({ color: 0xa8c0c6, transparent: true, roughness: 0.16, opacity: 0.07,
    side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 ray = normalize(vViewPosition);
      vec3 reflection = reflect(-ray,normal) * mat3(viewMatrix);
      float falloff = pow(1.0-clamp(dot(ray,normal),0.0,1.0),3.0);
      float lamp = 1.0-smoothstep(.0,.081,abs(reflection.z-.295));
      float highlight = lamp * smoothstep(.08,.8,reflection.y);
      outgoingLight = mix(vec3(.108,.18,.18),vec3(.81,.95,1.0),.24 + .76 * highlight);
      diffuseColor.a = .053 + .19 * falloff + .23 * highlight;
      #include <opaque_fragment>
    `);
  };
  return material;
}

function oak(stock, map, color) {
  return stock.material({ map, color, roughness: 0.66, bumpMap: map, bumpScale: 0.00068 });
}

function detailMaps(stock, textures) {
  function draw(name, w, h, paint) {
    const map = paintedTexture(w, h, paint);
    map.anisotropy = 4;
    stock.textures['4m-' + name] = map;
    return map;
  }
  const ticket = draw('ticket', 256, 104, (ctx) => {
    ctx.fillStyle = '#fffbf7';
    ctx.fillRect(0, 0, 256, 104);
    ctx.fillStyle = '#596062';
    const rand = randomSource(811);
    for (const [i, w] of [164, 102, 72, 88, 69].entries()) {
      for (let x = 12; x < w; x += 2.8) ctx.fillRect(x, 14 + i * 9.5, 1.1 + rand() * 2, 3 + rand() * 4);
    }
    for (let i = 0; i < 15; i++) ctx.fillRect(214 + i * 2.14, 11, i % 4 ? 1 : 2.2, 83);
    for (let i = 0; i < 32; i++) ctx.fillRect(12 + i * 2.25, 83, 0.6 + rand(), 5);
    ctx.fillStyle = '#484546';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('–.––', 148, 79);
  });
  const vents = draw('vents', 1536, 128, (ctx) => {
    ctx.fillStyle = '#8b8f90';
    ctx.fillRect(0, 0, 1536, 128);
    for (let x = 2; x < 1536; x += 12) {
      for (const [y, h] of [[4, 43], [54, 69]]) {
        ctx.fillStyle = '#cdd4d4';
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 2, 8.0, h + 1, 4);
        ctx.fill();
        ctx.fillStyle = '#17181b';
        ctx.beginPath();
        ctx.roundRect(x, y, 7.3, h, 3.6);
        ctx.fill();
      }
    }
  });
  const punched = draw('back', 96, 96, (ctx) => {
    ctx.fillStyle = '#28282f';
    ctx.fillRect(0, 0, 96, 96);
    ctx.fillStyle = '#090a0e';
    for (let y = 3; y < 96; y += 6) for (let x = 3; x < 96; x += 6) {
      ctx.beginPath(); ctx.arc(x, y, 1.82, 0, 2 * Math.PI); ctx.fill();
    }
  });
  punched.wrapS = punched.wrapT = THREE.RepeatWrapping;
  punched.repeat.set(14, 9);
  const ao = draw('pack-shadow', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#09080af2'); g.addColorStop(0.38, '#08080ac7'); g.addColorStop(1, '#08080a00');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  });
  const dressing = draw('dressing', 512, 512, (ctx) => {
    const speck = randomSource(514701);
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    for (const [p, c] of [[0, '#dbdbda'], [0.27, '#fffefa'], [0.7, '#eeede5'], [0.93, '#dcd7c9'], [1, '#695451']]) g.addColorStop(p, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1120; i++) {
      ctx.fillStyle = i % 3 ? '#80602083' : '#25351c86';
      ctx.beginPath();
      ctx.ellipse(speck() * 512, speck() * 512, speck() * 1.9, 0.6 + speck() * 2.1, speck() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const shadow = stock.material({ map: ao, transparent: true, depthWrite: false, roughness: 1 });
  return {
    courge: stock.material({ roughness: 0.6, toneMapped: false, vertexColors: true }),
    lid: stock.material({ color: 0xe1ebf4, metalness: 0.24, transparent: true, opacity: 0.095,
      roughness: 0.14, depthWrite: false, toneMapped: false }),
    lip: stock.material({ color: 0xf0f0ff, metalness: 0.2, transparent: true, opacity: 0.48,
      roughness: 0.21, depthWrite: false, toneMapped: false }),
    sauce: stock.material({ map: dressing, roughness: 0.26 }),
    lacquer: stock.material({ color: 0xf7f8ff, roughness: 0.116, metalness: 0.2,
      opacity: 0.066, transparent: true, depthWrite: false }),
    ticket: stock.material({ map: ticket, roughness: 0.67, color: 0xd1c8bd }),
    tape: stock.material({ map: textures.strip, roughness: 0.49, color: 0xe9e8e5 }),
    vents: stock.material({ map: vents, metalness: 0.33, roughness: 0.48, bumpMap: vents, bumpScale: 0.0018 }),
    back: stock.material({ map: punched, roughness: 0.78 }),
    // The front vent is already 1 mm above the lowest deck.
    contact(model, x, y, z, w, d) { model.put(plane, shadow, [x, y + 0.0018, z], [w, d, 1], [-Math.PI / 2, 0, 0]); },
  };
}

export function saladMaterials(stock, textures) {
  textures.foil.colorSpace = THREE.NoColorSpace;
  return {
    film: plastic(stock, textures.foil, true),
    contents: mapped(stock, textures.contents, 4, 8, { vertexColors: true, light: 0.65 }),
    ink: mapped(stock, textures.wrappers, 4, 7, { vertexColors: true, alphaTest: 0.4, light: 0.43, roughness: 0.70 }),
  };
}

export async function chilledMaterials(stock, m, renderer, signal) {
  const textures = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, '4m-');
  if (!textures) return null;
  return {
    ...m,
    ...detailMaps(stock, textures),
    ...saladMaterials(stock, textures),
    cellophane: plastic(stock, textures.foil, false),
    rack: stock.paint(0x20212b, 0.43, 0.2),
    pizzas: mapped(stock, textures.pizzas, 4, 3, { light: 0.38, roughness: 0.38 }),
    bottles: mapped(stock, textures.bottles, 4, 4, { light: 0.4, roughness: 0.48 }),
    trays: mapped(stock, textures.trays, 4, 6, { light: 0.50 }),
    clear: stock.material({ color: 0xd9ebf5, metalness: 0.24, transparent: true, opacity: 0.16, roughness: 0.18,
      side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true }),
    edge: stock.material({ color: 0x739b92, metalness: 0.4, transparent: true, opacity: 0.68, depthWrite: false }),
    steelTrim: stock.paint(0xb9ae93, 0.29, 0.76), shelfMetal: stock.paint(0x474553, 0.55, 0.5),
    glass: displayGlass(stock),
    deepOak: oak(stock, textures.fascia, 0xfff1d9),
    counter: oak(stock, textures.counter, 0xe6dac7),
    woodGrain: oak(stock, stock.textures['bakery-oak'], 0xb9b1a4),
    blue: stock.paint(0x374a71, 0.40, 0.12),
  };
}

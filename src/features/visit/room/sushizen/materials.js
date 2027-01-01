import * as THREE from 'three';
import { decalOffset } from '../../model.js';
import { loadDisplayTextures, paintedTexture } from '../../texture.js';
import { mapped } from '../fourM/surface.js';

// Narrow ceiling strips reflected in the curved glass. One pass, no new
// lights, environment captures or refraction render targets in the tour.
function polish(material, strength, glass = false) {
  material.customProgramCacheKey = () => 'boissons-' + strength + '-' + glass;
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 eye = normalize(vViewPosition);
      vec3 reflected = reflect(-eye, normal) * mat3(viewMatrix);
      float edge = pow(1.0-clamp(dot(eye, normal),0.0,1.0),3.0);
      float lights = max(0.0, .46 + .54*reflected.y);
      float strip = 1.0 - smoothstep(.003,.089,abs(abs(reflected.x)-.68));
      float spot = 1.0 - smoothstep(.01,.097,length(abs(reflected.xy) - vec2(.31,.76)));
      float bands = smoothstep(.51,.98,cos(reflected.z*13.+1.4)) * smoothstep(.82,.96,cos(9.*reflected.y));
      float gloss = lights * (.26*strip*strip + 1.54*spot + .16*bands) + .085*edge;
      outgoingLight *= .59 + .51*smoothstep(.0,.67,dot(eye, normal));
      outgoingLight += vec3(.93, .98, 1.0) * gloss * ${strength};
      ${glass ? 'diffuseColor.a = min(.89, diffuseColor.a + edge * .51 + gloss * .97);' : ''}
      #include <opaque_fragment>
    `);
  };
  return material;
}

export async function sushiMaterials(stock, m, renderer, signal) {
  const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
  const textures = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'sushizen-');
  if (!textures) return null;
  const { labels, pine } = textures;
  const print = stock.material({ map: labels, roughness: .49, emissiveMap: labels, emissive: 0xffffff,
    emissiveIntensity: .16, toneMapped: false });
  const lacquer = stock.material({ map: labels, roughness: .35, metalness: .08, emissiveMap: labels,
    emissive: 0xfffafa, emissiveIntensity: .12, toneMapped: false });
  const shading = paintedTexture(96, 96, ctx => {
    const grad = ctx.createRadialGradient(48, 48, 12, 48, 48, 48);
    grad.addColorStop(0, '#1f1208e6');
    grad.addColorStop(.55, '#261604b0');
    grad.addColorStop(1, '#190d0200');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 96, 96);
  });
  stock.textures['sushizen-contact'] = shading;
  const contact = stock.material({ map: shading, transparent: true, opacity: .76, depthWrite: false, roughness: 1 });
  contact.userData.stockOrder = -2;
  const glass = polish(stock.material({ color: 0x7c8281, roughness: .085, metalness: .34,
    transparent: true, opacity: .13, depthWrite: false }), 1.68, true);
  glass.userData.stockOrder = 2;
  const amber = polish(stock.material({ transparent: true, opacity: .855, roughness: .16, metalness: .07,
    vertexColors: true, emissive: 0xcc7001, emissiveIntensity: .35 }), .88);
  const juice = stock.material({ roughness: .54, vertexColors: true, toneMapped: false });
  juice.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 pulp;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      pulp = position;
    `);
    shader.fragmentShader = 'varying vec3 pulp;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = 1.0 - abs(dot(normalize(vViewPosition),normal));
      float occlusion = .48 + .53*smoothstep(.001,.037,pulp.y);
      float fiber = fract(sin(dot(floor(pulp.xy*2600.),vec2(28.1,91.3)))*7334.);
      float level = smoothstep(.124,.198,pulp.y);
      vec3 color = diffuseColor.rgb * vec3(1., .78+.23*level, .64+.32*level);
      outgoingLight = (color * (.63 - .53*rim*rim) + outgoingLight * .38) * occlusion;
      outgoingLight += smoothstep(.97,1.,fiber)*vec3(.063,.05,.033);
      #include <opaque_fragment>
    `);
  };
  const wine = polish(stock.material({ roughness: .155, metalness: .22, vertexColors: true }), .69);
  const drink = mapped(stock, labels, 8, 8, { inset: .021, light: .64, response: .39, roughness: .28 });
  const cold = polish(stock.material({ roughness: .17, metalness: .2, vertexColors: true }), 1.53);
  const perforations = paintedTexture(512, 256, ctx => {
    ctx.fillStyle = '#6a7481'; ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#212839';
    for (let i = 0; i < 64; i++) for (let j = 0; j < 32; j++) {
      ctx.beginPath(); ctx.arc(4 + 8*i, 4 + 8*j, 2.1, 0, Math.PI * 2); ctx.fill();
    }
  });
  perforations.wrapS = perforations.wrapT = THREE.RepeatWrapping;
  perforations.repeat.set(4, 4);
  stock.textures['sushizen-grille'] = perforations;
  return { ...m, print, lacquer, drink, glassBottle: glass, wine, juice, amber, cold, contact,
    grille: stock.material({ map: perforations, roughness: .68, metalness: .18 }),
    lightWood: stock.material({ map: m.wood.map, emissiveMap: m.wood.map, emissive: 0xffddbc, emissiveIntensity: .55 }),
    darkOak: stock.material({ map: m.wood.map, roughness: .39, color: 0x38363b, bumpMap: m.wood.map, bumpScale: .0007 }),
    pane: polish(stock.material({ roughness: .155, transparent: true, opacity: .12, color: 0x688ab0,
      side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }), .46, true),
    pine: mapped(stock, pine, 1, 6, { inset: .059, bumpMap: pine, bumpScale: .00047,
      light: .045, response: .95, roughness: .75, toneMapped: true }),
    edge: stock.paint(0xc09562, .68),
    // Thin carton seams, fasteners and pull tabs sit on their host surfaces.
    nail: stock.material({ color: 0x777169, roughness: .45, metalness: .45, ...decalOffset }),
    black: stock.paint(0x242326, .34, .52), ivory: stock.paint(0xfff5df, .44),
    perforated: stock.material({ color: 0x404147, roughness: .46, side: THREE.DoubleSide }),
    plastic: stock.paint(0x34353c, .35, .09),
    trim: stock.paint(0xd8d6c9, .25, .62), brass: stock.paint(0xe7b357, .24, .66),
    foil: stock.paint(0x343431, .32, .61), chilledMetal: stock.material({ color: 0xbcc8cf,
      emissive: 0x6080a1, emissiveIntensity: .17, roughness: .33, metalness: .48 }),
  };
}

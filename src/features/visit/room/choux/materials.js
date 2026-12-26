import * as THREE from 'three';
import { loadDisplayTextures } from '../../texture.js';
import { crateShadows } from './shelter.js';
import { mapped } from '../fourM/surface.js';

const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });

// Tight wrap gathers below the florets. The folds catch different
// ceiling spots as the camera moves, especially along the stalk.
function stretchFilm(stock) {
  const material = stock.material({
    map: stock.textures['4m-foil'], roughness: 0.15, transparent: true, depthWrite: false, toneMapped: false,
  });
  material.customProgramCacheKey = () => 'choux-stretch-film';
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 ray = normalize(vViewPosition);
      vec3 folds = diffuseColor.rgb - .5;
      float tension = 1.0 - smoothstep(.1, .54, vMapUv.y);
      vec3 n = normalize(normal + vec3(folds.xy * (.386 + tension * .611),0.));
      vec3 r = reflect(-ray, n) * mat3(viewMatrix);
      float edge = pow(1. - clamp(dot(ray, n), 0., 1.), 2.8);
      float spot = max(dot(r,vec3(-.377,.92,.104)), dot(r,vec3(.252,.903,-.347)));
      float strip = 1. - smoothstep(.008, .077, abs(r.x + .24));
      float sky = smoothstep(.23, .64, r.y);
      float glint = smoothstep(.988,.999,spot) + strip * .295 * sky;
      float flash = smoothstep(.17,.479,length(folds)) * (.213 + .327 * sky);
      outgoingLight = mix(vec3(.61,.68,.77), vec3(1.1), sky);
      diffuseColor.a = min(.94, .029 + .077*tension + .289*edge + .795*glint + flash);
      #include <opaque_fragment>
    `);
  };
  return material;
}

function jarSurface(stock, metal) {
  const material = stock.material(metal
    ? { color: 0x11111a, roughness: 0.21, metalness: 0.56 }
    : { color: 0xcbba71, transparent: true, depthWrite: false, roughness: 0.14 });
  material.customProgramCacheKey = () => 'choux-jar-' + metal;
  material.onBeforeCompile = (shader) => {
    if (!metal) {
      shader.vertexShader = 'varying vec2 jar;\n' + shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        jar = vec2(uv.x, position.y);
      `);
      shader.fragmentShader = 'varying vec2 jar;\n' + shader.fragmentShader;
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye,normal)*mat3(viewMatrix);
      float rim = pow(1.0-clamp(dot(eye,normal),0.0,1.0), 3.);
      // The long lights over the aisle and the warm spots over the cart.
      float strip = 1.0 - smoothstep(.007,.064,abs(ray.x-.17));
      float point = max(dot(ray,vec3(.517,.804,-.289)),dot(ray,vec3(-.589,.8,.112)));
      float sky = smoothstep(.08,.62,ray.y);
      float window = 1. - smoothstep(.007,.069,abs(ray.z + .55));
      float glint = smoothstep(.986,.999,point) + .36 * strip * sky
                  + .14 * window * smoothstep(-.24,.28,ray.y);
      ${metal ? `
      outgoingLight += vec3(.043,.046,.055)*(.25*sky + .36*rim) + vec3(1.72,1.84,1.98)*glint;
      ` : `
      // Moulded flutes under the foot fade out before they alias at aisle distance.
      float phase = jar.x * 128. * 6.283185;
      float foot = 1. - smoothstep(.004,.01,jar.y);
      float ribs = foot * (.5 + .5*cos(phase)) * (1. - smoothstep(1.,4.,fwidth(phase)));
      float neck = smoothstep(.107,.111,jar.y);
      float meniscus = 1. - smoothstep(.0004,.0029,abs(jar.y-.111));
      float edge = 1. - smoothstep(.1,.58,dot(eye, normal));
      float shelf = 1. - smoothstep(.002,.022,abs(ray.x + .85));
      float lightBar = 1. - smoothstep(.008,.055,abs(ray.z - .106));
      float gloss = glint + .12*ribs + .11*window + .135*shelf + .32*lightBar;
      vec3 liquid = mix(vec3(.67,.57,.21),vec3(.26,.17,.027),neck + .7*foot);
      float thread = smoothstep(.114,.116,jar.y) * (1. - smoothstep(.116,.119,jar.y));
      liquid *= (1. - .83*meniscus - .3*edge) * (1. + .79*thread - .62*smoothstep(.118,.122,jar.y));
      float shade = (1. - smoothstep(.006,.015,jar.y)) + smoothstep(.098,.11,jar.y);
      liquid *= 1. - .41*shade;
      outgoingLight = mix(liquid,vec3(1.,1.06,1.12),min(1., .54*rim+2.5*gloss));
      diffuseColor.a = min(.97,.16 + .71*edge + gloss + .56*foot + .58*neck + .16*shade);
      `}
      #include <opaque_fragment>
    `);
  };
  return material;
}

export async function vegetableMaterials(stock, cold, renderer, signal) {
  const textures = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'choux-');
  if (!textures) return null;
  const skin = mapped(stock, textures.skins, 7, 6, {
    light: 0.191, response: 0.658, vertexColors: true, roughness: 0.548,
    side: THREE.DoubleSide, bumpMap: textures.skins, bumpScale: 0.00075,
  });
  return {
    cream: cold.cream, produce: cold.produce, cellophane: cold.cellophane, contact: cold.contact,
    skin, shade: crateShadows(stock, skin), wrap: stretchFilm(stock),
    slate: mapped(stock, textures.slates, 5, 4, { light: 0.61, response: 0.32, inset: 0.005, roughness: 0.92 }),
    goods: mapped(stock, textures.goods, 5, 8, {
      light: 0.34, response: 0.58, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.33, roughness: 0.59,
    }),
    lid: jarSurface(stock, true),
    cardonPaper: stock.material({ map: textures['cardon-label'], color: 0xadb5ca, roughness: 0.47,
      emissiveMap: textures['cardon-label'], emissive: 0xaaaaaa, toneMapped: false }),
    cardon: stock.material({
      map: textures['cardon-stems'], color: 0xd7dce5, vertexColors: true, roughness: 0.49, toneMapped: false,
      emissive: 0xffffff, emissiveMap: textures['cardon-stems'], emissiveIntensity: 0.19,
    }),
    brass: stock.paint(0xc68f35, 0.42, 0.53),
    label: stock.paint(0xeee5cb, 0.84),
    brine: jarSurface(stock, false),
  };
}

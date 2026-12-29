import * as THREE from 'three';
import { loadDisplayTextures } from '../../texture.js';
import { crateShadows } from './shelter.js';
import { mapped } from '../fourM/surface.js';

// The 28 December bakery cart no longer needs the two cardoon-jar maps.
const urls = import.meta.glob(['./assets/*.webp', '!./assets/cardon-*.webp'], { eager: true, query: '?url', import: 'default' });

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
  };
}

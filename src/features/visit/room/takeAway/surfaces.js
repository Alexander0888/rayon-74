import { DoubleSide } from 'three';
import { sachetKit } from './salads/sachets.js';
import { coldFinishes } from './coldFinishes.js';

// Local materials share the department's lifetime and texture cache. A
// broad reflected strip separates adjacent steel faces without extra lights.
export function takeAwaySurfaces(stock, m) {
  const steel = stock.material({ color: 0xb9bdc1, metalness: .66, roughness: .34 });
  steel.customProgramCacheKey = () => 'emporter-inox';
  steel.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 r = reflect(-normalize(vViewPosition), normal) * mat3(viewMatrix);
      float sky = smoothstep(-.34, .46, r.y);
      float shine = .5 + .5 * cos(r.x * 7.1 + r.y * 3.4 + r.z * 5.7);
      float band = exp(-18. * abs(.46 * r.z + r.x - .21));
      outgoingLight *= .66 + .27 * shine;
      outgoingLight += mix(vec3(.09,.07,.055), vec3(.09,.11,.14), sky)
        * (.16 + shine) + vec3(.24,.22,.185) * band;
      #include <opaque_fragment>
    `);
  };
  return {
    ...m, ...coldFinishes(stock, m), steel,
    sachets: sachetKit(stock,m),
    endPanel: stock.material({ color: 0x222325, roughness: .37, side: DoubleSide }),
    backPanel: stock.material({ color: 0x484c50, roughness: .48, metalness: .22 }),
    shelf: stock.material({ color: 0x95a4b5, roughness: .51, metalness: .38, vertexColors: true, emissive: 0x181e2c }),
    warm: stock.material({ color: 0x714738, roughness: .34, metalness: .60, emissive: 0x2d150b }),
    warmLamp: stock.material({ color: 0xffdda0, emissive: 0xffbf6f, emissiveIntensity: 2 }),
    wood: stock.material({ map: m.wood.map, roughness: .54, emissiveMap: m.wood.map,
      emissive: 0xffd4a0, emissiveIntensity: .36 }),
  };
}

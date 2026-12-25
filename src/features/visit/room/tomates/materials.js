import * as THREE from 'three';
import { atlasUV, plane } from '../../model.js';
import { loadDisplayTextures } from '../../texture.js';
import { clearFilm } from '../champignons/surface.js';
import { crateShadows } from '../choux/shelter.js';

const prints = new Map();
export function panel(tile) {
  if (!prints.has(tile)) prints.set(tile, atlasUV(plane.clone(), tile, 6, 7, 0.009, 0.012));
  return prints.get(tile);
}

export function tomatoMaterials(stock, { skins, print }) {
  const flesh = stock.material({
    map: skins, vertexColors: true, roughness: 0.48, toneMapped: false,
    bumpMap: skins, bumpScale: 0.57, side: THREE.DoubleSide,
  });
  // The same ceiling streaks look different in waxy pepper skin, the dark
  // mirror finish of an aubergine and the dull, speckled courgette rind.
  flesh.customProgramCacheKey = () => 'soleil-skins';
  flesh.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        if (uv.x > .5 && uv.y > .25 && uv.y < .5) vColor.xyz /= max(instanceColor, vec3(.001));
      #endif
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float tile = floor((1.-vMapUv.y)*4.) * 4. + floor(vMapUv.x*4.);
      bool leaf = tile==10. || tile==11. || tile>13.;
      bool plum = tile==7. || tile==9.;
      float gloss = leaf ? .065 : plum ? .96 : tile==8. ? .42 : tile<4. ? .51 : .7;
      vec3 eye = normalize(vViewPosition);
      vec3 r = reflect(-eye,normal)*mat3(viewMatrix);
      float edge = pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      float spot = max(0.,max(dot(r,normalize(vec3(-.47,.84,-.33))),dot(r,normalize(vec3(.41,.86,.25)))));
      float strip = (1.-smoothstep(.0,.058,abs(r.x-.16*r.z+.156))) * smoothstep(.57,.93,r.y);
      float lobe = .16*pow(spot,34.) + .86*smoothstep(.985,.999,spot) + .064*edge;
      float reflection = lobe + strip*(plum ? .296 : .095);
      float light = min(1.,max(max(vColor.r,vColor.g),vColor.b));
      outgoingLight = .126*diffuseColor.rgb + .736*reflectedLight.directDiffuse
        + .625*reflectedLight.indirectDiffuse + (.15+.43*gloss)*totalSpecular
        + vec3(1.,.99,.96)*gloss*light*reflection;
      #include <opaque_fragment>
    `);
  };
  const paper = stock.material({
    map: print, roughness: 0.76, toneMapped: false, alphaTest: 0.46, side: THREE.DoubleSide,
  });
  paper.customProgramCacheKey = () => 'soleil-print';
  paper.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = .62 * diffuseColor.rgb + .29 * outgoingLight;
      #include <opaque_fragment>
    `);
  };
  return {
    stem: stock.paint(0x648028, 0.72),
    produce: stock.paint(0xffffff, 0.66),
    leaves: stock.material({ map: skins, side: THREE.DoubleSide, vertexColors: true, roughness: 0.73 }),
    flesh, paper, film: clearFilm(stock, true),
    shade: crateShadows(stock, flesh, {
      textureName: 'soleil-contact', columns: 6, rows: 4, width: 96, depth: 144, density: 223,
    }),
    plastic: stock.paint(0x26252b, 0.56), lip: stock.paint(0x18191d, 0.39),
    base: stock.paint(0x16171c, 0.67), steel: stock.paint(0x4b5054, 0.45, 0.4),
  };
}

export async function loadTomatoes(stock, renderer, signal) {
  const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
  const maps = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'soleil-');
  return maps && tomatoMaterials(stock, maps);
}

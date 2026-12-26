import * as THREE from 'three';
import { atlasUV, plane } from '../../model.js';
import { loadDisplayTextures } from '../../texture.js';
import { wrappingFilm } from './wrapping.js';
import { crateShadows } from '../choux/shelter.js';

const prints = new Map();
export function panel(tile) {
  if (!prints.has(tile)) prints.set(tile, atlasUV(plane.clone(), tile, 6, 7, 0.009, 0.012));
  return prints.get(tile);
}

export function tomatoMaterials(stock, { skins, print }) {
  const flesh = stock.material({
    map: skins, vertexColors: true, roughness: 0.41, toneMapped: false,
    bumpMap: skins, bumpScale: 0.62, side: THREE.DoubleSide,
  });
  // The same ceiling streaks look different in waxy pepper skin, the dark
  // mirror finish of an aubergine and the dull, speckled courgette rind.
  flesh.customProgramCacheKey = () => 'soleil-skins';
  flesh.onBeforeCompile = (shader) => {
    // The local orientation stays fixed when the display is moved, copied
    // or switched to its fitted, lower-detail geometry.
    const ripeness = 'varying float maturity;\n';
    shader.vertexShader = ripeness + shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      maturity = fract(dot(normalize(instanceMatrix[0].xyz), vec3(8.37, 11.3, 7.72)));
      // Ripe Camone use the red skin in cell 0 instead of cell 3.
      // Keep their short stalk and the contact geometry of the pile.
      if (uv.x > .75 && uv.y > .75 && maturity < .28) {
        vMapUv.x -= .75;
        vBumpMapUv.x -= .75;
      }
      #ifdef USE_INSTANCING_COLOR
        if (uv.x > .5 && uv.y > .25 && uv.y < .5) vColor.xyz /= max(instanceColor, vec3(.001));
      #endif
    `);
    shader.fragmentShader = ripeness + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float tile = floor((1.-vMapUv.y)*4.) * 4. + floor(vMapUv.x*4.);
      float latitude = fract((1.-vMapUv.y)*4.);
      if (tile == 0. || tile == 4.) {
        // An orange cheek on a few of the red fruit.
        float blush = smoothstep(.66,1.,maturity) * smoothstep(.24,.91,diffuseColor.r);
        diffuseColor.g += blush * (tile == 4. ? .143 : .083);
      } else if (tile == 1. || tile == 3. || tile == 13.) {
        // Keep a dark green shoulder around the stem. The ribs of Marinda
        // and the exposed end of Camone ripen first.
        float turning = smoothstep(.65,.95,latitude + .358*diffuseColor.r + .39*maturity - .21);
        float amber = smoothstep(tile==3. ? .14 : .65,1.,maturity) * turning;
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1., .134, .005), amber*.91);
      }
    `).replace('#include <opaque_fragment>', `
      bool leaf = tile==10. || tile==11. || tile>13.;
      bool plum = tile==7. || tile==9.;
      float gloss = leaf ? .082 : plum ? .95 : tile==8. ? .51 : tile<4. ? .54 : .74;
      gloss *= .83 + .29*maturity;
      vec3 eye = normalize(vViewPosition);
      vec3 r = reflect(-eye,normal)*mat3(viewMatrix);
      float edge = pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      float spot = max(0.,max(dot(r,normalize(vec3(-.47,.84,-.33))),dot(r,normalize(vec3(.41,.86,.25)))));
      float strip = (1.-smoothstep(.012,.11,abs(r.x-.16*r.z+.156))) * smoothstep(.54,.96,r.y);
      float lobe = .281*pow(spot,38.) + .84*smoothstep(.98,.999,spot);
      float reflection = lobe + strip*(plum ? .4 : .137) + (.044+.085*max(r.y,0.))*edge;
      float light = clamp(max(max(vColor.r,vColor.g),vColor.b),0.,1.);
      outgoingLight = .143*diffuseColor.rgb + .814*reflectedLight.directDiffuse
        + .667*reflectedLight.indirectDiffuse + (.13+.37*gloss)*totalSpecular*light
        + vec3(1.,.98,.941)*gloss*light*reflection;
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
    frame: stock.paint(0xffffff, 0.49),
    stem: stock.paint(0x648028, 0.72),
    produce: stock.paint(0xffffff, 0.66),
    leaves: stock.material({ map: skins, side: THREE.DoubleSide, vertexColors: true, roughness: 0.73 }),
    flesh, paper, film: wrappingFilm(stock),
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

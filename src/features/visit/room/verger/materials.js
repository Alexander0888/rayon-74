import * as THREE from 'three';
import { loadDisplayTextures } from '../../texture.js';
import { clearFilm } from '../champignons/surface.js';
import { contactLight } from './contact.js';

// A tight reflection from the ceiling on waxy apples, a wider one on
// russeted pears. Use the same occlusion as the skin in deep contacts.
function fruitSkin(stock, map) {
  const material = stock.material({
    map, vertexColors: true, toneMapped: false, roughness: 0.47,
    bumpMap: map, bumpScale: 0.16,
  });
  material.customProgramCacheKey = () => 'verger-peel';
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float wax = vMapUv.y > .5 ? .91 : .41;
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye,normal) * mat3(viewMatrix);
      float l = max(0., max(dot(ray,normalize(vec3(-.45,.862,-.193))),
                             dot(ray,normalize(vec3(.347,.913,.225)))));
      float glint = .122 * pow(l, 32.) + .352 * smoothstep(.991, .9999, l);
      float rim = pow(1. - clamp(dot(eye,normal),0.,1.),3.);
      float shine = clamp(max(vColor.r, vColor.g),0.,1.);
      outgoingLight = .129 * diffuseColor.rgb + .75 * reflectedLight.directDiffuse
        + .628 * reflectedLight.indirectDiffuse + (.16 + wax * .41) * totalSpecular
        + vec3(1.,.98,.916) * shine * (.032 * rim + wax * glint);
      #include <opaque_fragment>
    `);
  };
  return material;
}

// Both diagonals of the foam lattice widen near the gathered ends. Fade
// subpixel diamonds to their mean coverage instead of flickering on motion.
function foam(stock) {
  const material = stock.material({
    color: 0xfff9e9, vertexColors: true, transparent: true,
    side: THREE.DoubleSide, depthWrite: false, toneMapped: false, roughness: 0.84,
  });
  material.customProgramCacheKey = () => 'verger-foam';
  material.onBeforeCompile = (shader) => {
    const varying = 'varying vec2 weave;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      weave = uv;
    `);
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 g = weave * vec2(27., 9.);
      vec2 yarn = vec2(g.x+g.y,g.x-g.y);
      vec2 d = abs(fract(yarn + .5) - .5);
      float end = smoothstep(.28,.49,abs(weave.y-.5));
      float r = .176 + .089*end;
      vec2 f = max(fwidth(yarn), vec2(.0001));
      vec2 w = clamp((r-d)/f+.5,0.,1.);
      w = mix(min(w,2.*r/f),vec2(2.*r),smoothstep(.36,1.1,f));
      float bead = 1. - smoothstep(.015, r, min(d.x,d.y));
      outgoingLight = (.28*diffuseColor.rgb + .48*outgoingLight) *
        (1. + (.26*bead-.14)*(1.-smoothstep(.18,.5,f.x)));
      diffuseColor.a = w.x + w.y - w.x*w.y;
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function orchardStock(stock, { skins, print, contact }) {
  const flesh = fruitSkin(stock, skins);
  const paper = stock.material({ map: print, roughness: 0.75, vertexColors: true,
    toneMapped: false, side: THREE.DoubleSide });
  paper.customProgramCacheKey = () => 'verger-print';
  paper.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = .64 * diffuseColor.rgb + .25 * outgoingLight;
      #include <opaque_fragment>
    `);
  };
  contact.colorSpace = THREE.NoColorSpace;
  contact.minFilter = THREE.LinearFilter;
  contact.generateMipmaps = false;
  contact.anisotropy = 1;
  const lit = new Set();
  function litMaterial(material) {
    lit.add(material);
    return contactLight(material, contact);
  }
  return {
    lit, flesh: litMaterial(flesh), paper, foam: litMaterial(foam(stock)), film: clearFilm(stock, true),
    plastic: stock.paint(0x222328, 0.51), lip: stock.paint(0x18191f, 0.43), base: stock.paint(0x101117, 0.67),
    green: stock.material({ color: 0x479555, roughness: 0.64, side: THREE.DoubleSide }),
    veneer: litMaterial(stock.material({ color: 0xdab480, side: THREE.DoubleSide, vertexColors: true, roughness: 0.83 })),
    kraft: litMaterial(stock.material({ color: 0xcba063, roughness: 0.83 })),
    carton: litMaterial(stock.material({ color: 0xfff9ef, roughness: 0.81, side: THREE.DoubleSide })),
    pulp: litMaterial(stock.material({ color: 0xe6d5b6, roughness: 0.95 })),
    insert: litMaterial(stock.material({ color: 0x4d4d56, roughness: 0.70 })),
  };
}

export async function loadOrchardStock(stock, renderer, signal) {
  const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
  const maps = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'verger-');
  return maps && orchardStock(stock, maps);
}

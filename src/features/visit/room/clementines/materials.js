import * as THREE from 'three';
import { loadDisplayTextures } from '../../texture.js';
import { clearFilm, shape } from '../champignons/surface.js';
import { crateShadows } from '../choux/shelter.js';
import { clementineSkin } from './rind.js';

// Shared with the neighbouring oranges and lemons. Keep their atlas coordinates.
const regions = {
  peel: [0, 0, 1024, 512], shell: [1024, 0, 512, 512],
  leaf: [0, 512, 768, 256], stem: [768, 512, 256, 256], kraft: [1024, 512, 512, 256],
};

export function surface(region, u, v, brightness = 1) {
  const [x, y, w, h] = regions[region];
  return [(x + 3 + u * (w - 6)) / 1536, 1 - (y + 3 + v * (h - 6)) / 768, brightness];
}

export const ink = {
  calabria: 0, espagne: 1, tacle: 2, badge: 3,
  peanutGold: 4, alixBio: 5, corse: 6, tag: 7,
  lid: 8, side: 9, end: 10, kraft: 11,
  black: 12, green: 13, seal: 14, seam: 15,
};
const cards = new Map();
export function panel(key) {
  if (!cards.has(key)) {
    cards.set(key, shape(key, (add) => {
      add(ink[key], 1, 1, (u, v) => [u - 0.5, 0.5 - v, 0, u, v], true);
    }));
  }
  return cards.get(key);
}

// Integrate each diagonal over its screen footprint. Subpixel strands fade
// to their area coverage instead of producing a moiré pattern down the aisle.
function netting(stock) {
  const mat = stock.material({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, roughness: 0.31,
  });
  mat.customProgramCacheKey = () => 'alix-red-mesh';
  mat.onBeforeCompile = (shader) => {
    const vary = 'varying vec2 yarn;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      yarn = uv;
    `);
    shader.fragmentShader = vary + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 p = yarn*vec2(41.,22.);
      p += .038*sin(p.yx*2.41+p*1.22);
      vec2 strands = vec2(p.x+p.y,p.x-p.y);
      vec2 dist = abs(fract(strands+.5)-.5);
      vec2 filterWidth = max(fwidth(strands),vec2(.0001));
      float ends = smoothstep(.32,.5,abs(yarn.y-.5));
      float radius = .045+.062*ends;
      vec2 line = clamp((radius - dist)/filterWidth+.5,0.,1.);
      line = min(line,2.*radius/filterWidth);
      line = mix(line,vec2(2.*radius),smoothstep(.36,1.,filterWidth));
      float coverage = line.x+line.y-line.x*line.y;
      float twist = .5+.5*cos(p.x*41.-p.y*29.);
      float luster = .26*line.x*line.y+.14*twist;
      outgoingLight = vec3(.415,.002,.008)+vec3(.66,.21,.23)*luster+totalSpecular*.35;
      diffuseColor.a = coverage*.958;
      #include <opaque_fragment>
    `);
  };
  return mat;
}

export const contactField = {
  textureName: 'clementine-contact', columns: 6, rows: 3, width: 100, depth: 148, density: 218, height: 0.529,
};

export function clementineMaterials(stock, { skins, print, relief = stock.textures['clementines-relief'] }) {
  const flesh = clementineSkin(stock, skins, relief, contactField);
  const paper = stock.material({ map: print, roughness: 0.79, toneMapped: false,
    vertexColors: true, side: THREE.DoubleSide });
  paper.customProgramCacheKey = () => 'clementines-print';
  paper.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = .56 * diffuseColor.rgb + .304 * outgoingLight;
      #include <opaque_fragment>
    `);
  };
  return {
    flesh, paper, net: netting(stock),
    shade: crateShadows(stock, flesh, contactField),
    film: clearFilm(stock, true),
    lip: stock.paint(0x1d2126, 0.38), plastic: stock.paint(0x24252a, 0.52),
    base: stock.paint(0x16181b, 0.64), steel: stock.paint(0x40444a, 0.47, 0.48),
    pin: stock.paint(0xb3b4b2, 0.34, 0.61), tie: stock.paint(0x95182b, 0.31),
  };
}

export async function loadClementines(stock, renderer, signal) {
  const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
  const maps = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'clementines-');
  return maps && clementineMaterials(stock, maps);
}

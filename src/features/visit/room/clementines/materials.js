import * as THREE from 'three';
import { loadDisplayTextures } from '../../texture.js';
import { clearFilm, shape } from '../champignons/surface.js';
import { crateShadows } from '../choux/shelter.js';

// One texture and contact field for all the parts of a pile. The microstructure
// of the skin and the veins of the leaves also modulate the reflected lights.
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

function rind(stock, map) {
  const mat = stock.material({
    map, vertexColors: true, toneMapped: false, roughness: 0.56,
    bumpMap: map, bumpScale: 0.71, side: THREE.DoubleSide,
  });
  mat.customProgramCacheKey = () => 'clementine-peel';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      bool peel = vMapUv.y > .3333 && vMapUv.x < .6667;
      bool leaf = vMapUv.y < .3333 && vMapUv.x < .5;
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye,normal) * mat3(viewMatrix);
      float spot = max(0.,max(dot(ray,normalize(vec3(-.42,.85,-.25))),
                              dot(ray,normalize(vec3(.312,.905,.37)))));
      float edge = pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      float gloss = peel ? .9 : leaf ? .31 : .115;
      float lobe = .084*pow(spot,32.) + .62*smoothstep(.987,.9997,spot) + .033*edge;
      float visibility = min(1.,max(vColor.r,vColor.g));
      outgoingLight = .173*diffuseColor.rgb + .805*reflectedLight.directDiffuse
        + .653*reflectedLight.indirectDiffuse + (.1+.39*gloss)*totalSpecular
        + vec3(1.,.966,.86)*gloss*lobe*visibility;
      #include <opaque_fragment>
    `);
  };
  return mat;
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

export function clementineMaterials(stock, { skins, print }) {
  const flesh = rind(stock, skins);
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
    shade: crateShadows(stock, flesh, {
      textureName: 'clementine-contact', columns: 6, rows: 3, width: 100, depth: 148, density: 218, height: 0.529,
    }),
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

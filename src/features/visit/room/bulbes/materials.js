import * as THREE from 'three';
import { loadDisplayTextures } from '../../texture.js';
import { crateShadows } from '../choux/shelter.js';
import { onionMaterials } from './onions.js';

function skins(stock, map) {
  const skin = stock.material({
    map, vertexColors: true, side: THREE.DoubleSide, toneMapped: false,
    roughness: 0.53, bumpMap: map, bumpScale: 0.4,
  });
  skin.customProgramCacheKey = () => 'bulbes-skins';
  skin.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      // The roots and torn pieces of dry skin are straw-coloured, even
      // on a dark red onion. Keep the contact lighting from crateShadows.
      #ifdef USE_INSTANCING_COLOR
        if (uv.y < .33333 && uv.x > .5) vColor.rgb /= max(instanceColor,vec3(.001));
      #endif
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      // The satin layer on an onion catches individual overhead lights.
      // Keep the much broader, softer highlights of a potato or a garlic clove.
      bool onion = vMapUv.y > .33333 && vMapUv.y < .66667;
      bool potato = vMapUv.y >= .66667;
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye, normal) * mat3(viewMatrix);
      float highlight = max(0., max(dot(ray, normalize(vec3(-.52,.94,-.18))),
                                    dot(ray, normalize(vec3(.34,.9,.35)))));
      float rim = pow(1.-clamp(dot(eye,normal),0.,1.), 3.);
      float glint = .086*pow(highlight, 32.) + .48*smoothstep(.986,.9998,highlight) + .036*rim;
      float gloss = onion ? .83 : potato ? .21 : .19;
      float visible = clamp(vColor.r*1.5,0.,1.);
      outgoingLight = .18*diffuseColor.rgb + .79*reflectedLight.directDiffuse
        + .67*reflectedLight.indirectDiffuse + (.12+.56*gloss)*totalSpecular
        + vec3(1.,.94,.84)*glint*visible*gloss;
      if (onion) {
        float paper = smoothstep(.75,.97,fract(3.*vMapUv.y));
        outgoingLight = mix(outgoingLight,vec3(.76,.46,.19)*visible,.28*paper);
      }
      #include <opaque_fragment>
    `);
  };
  return skin;
}

// UV units are strands, not metres. Fade to integrated coverage once a
// strand is smaller than a pixel. The window in a paper sack has a square
// weave, the gathered nets have two diagonal yarns.
function weave(stock, square) {
  const net = stock.material({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    roughness: 0.56, toneMapped: false });
  net.forceSinglePass = true;
  net.customProgramCacheKey = () => square ? 'bulbes-window' : 'bulbes-net';
  net.onBeforeCompile = (shader) => {
    const vary = 'varying vec2 knot;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      knot = uv;
    `);
    shader.fragmentShader = vary + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 uv = knot + .046*sin(knot.yx*1.23+knot*.91);
      vec2 lines = ${square ? 'uv' : 'vec2(uv.x+uv.y,uv.x-uv.y)'};
      vec2 width = max(fwidth(lines), vec2(.0001));
      float radius = ${square ? '.039' : '.063'};
      vec2 gap = abs(fract(lines+.5)-.5);
      vec2 thread = min(2.*radius/width, clamp((radius-gap)/width+.5,0.,1.));
      thread = mix(thread,vec2(2.*radius),smoothstep(.43,1.1,width));
      float crossLight = thread.x*thread.y;
      diffuseColor.a = .94*(thread.x+thread.y-crossLight);
      outgoingLight = .56*diffuseColor.rgb + .46*outgoingLight + vec3(.21*crossLight);
      #include <opaque_fragment>
    `);
  };
  return net;
}

function ink(stock, map, chalk, seal = false) {
  const mat = stock.material({ map, roughness: 0.84, toneMapped: false,
    vertexColors: true, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => chalk ? 'bulbes-slates' : seal ? 'mignonne-seal' : 'bulbes-paper';
  mat.onBeforeCompile = (shader) => {
    if (seal) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        if (length(vMapUv - .5) > .5) discard;
        vec2 artwork = vec2(1.,3.) + .024 + .952 * vec2(vMapUv.x,1.-vMapUv.y);
        diffuseColor *= texture2D(map, artwork / vec2(4.,5.));
      `);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = ${chalk ? '.79*diffuseColor.rgb + .137*outgoingLight'
        : '.346*diffuseColor.rgb + .51*outgoingLight'};
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// Reflections in the taut film move with the viewer. Creases remain
// concentrated at the corners where the sheet is pulled over the rim.
function trayFilm(stock) {
  const mat = stock.material({ transparent: true, depthWrite: false, roughness: 0.17, toneMapped: false });
  mat.customProgramCacheKey = () => 'mignonne-wrap';
  mat.onBeforeCompile = (shader) => {
    const vary = 'varying vec2 sheet; varying float phase;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      sheet = uv;
      phase = dot(instanceMatrix[3].xz,vec2(41.,-63.));
    `);
    shader.fragmentShader = vary + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 edge = abs(2. * sheet - 1.);
      float gather = smoothstep(.31, 1., edge.x * edge.y);
      vec2 pleat = sin(sheet.xy * vec2(92.,87.) + sheet.yx * vec2(-39.,102.) + phase);
      vec3 eye = normalize(vViewPosition);
      vec3 n = normalize(normal + vec3(pleat,0.) * (.009 + .15*gather));
      vec3 ray = reflect(-eye,n) * mat3(viewMatrix);
      float rim = pow(1. - clamp(dot(eye,n),0.,1.), 3.);
      float strip = 1. - smoothstep(.003,.027,abs(ray.x+.25*ray.z-.27));
      float spot = max(dot(ray,normalize(vec3(-.43,.91,-.32))),dot(ray,normalize(vec3(.48,.86,.33))));
      float crease = smoothstep(.85,.992,abs(pleat.x * pleat.y));
      float glint = .4 * smoothstep(.997,.99995,spot) + .19 * strip * smoothstep(.25,.87,ray.y);
      outgoingLight = vec3(1.,.996,.93);
      diffuseColor.a = min(.74,.012 + .235*rim + glint + gather*(.054+.27*crease));
      #include <opaque_fragment>
    `);
  };
  return mat;
}

export function bulbMaterials(stock, textures) {
  const flesh = skins(stock, textures.skins);
  return {
    onions: onionMaterials(stock, textures.onions),
    flesh, paper: ink(stock, textures.packs, false), chalk: ink(stock, textures.slates, true),
    wrap: trayFilm(stock), seal: ink(stock, textures.packs, false, true),
    net: weave(stock, false), window: weave(stock, true),
    shade: crateShadows(stock, flesh, {
      textureName: 'bulbes-contact', columns: 6, rows: 5, width: 112, depth: 160, density: 235, height: 0.32,
    }),
    bin: stock.material({ vertexColors: true, roughness: 0.465 }),
    plastic: stock.paint(0x222226, 0.51), base: stock.paint(0x17181d, 0.66),
    lip: stock.paint(0x1c1e22, 0.37), steel: stock.paint(0x46474a, 0.46, 0.46),
    pin: stock.paint(0xaba99e, 0.36, 0.58),
  };
}

export async function loadBulbs(stock, renderer, signal) {
  const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
  const maps = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'bulbes-');
  return maps && bulbMaterials(stock, maps);
}

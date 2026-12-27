import * as THREE from 'three';
import { atlasUV, plane } from '../../model.js';
import { loadDisplayTextures } from '../../texture.js';
import { crateShadows } from '../choux/shelter.js';

const panels = new Map();

export function label(index) {
  if (!panels.has(index)) {
    const face = atlasUV(plane.clone(), index, 4, 8, 0.006, 0.006);
    face.name = index < 16 ? 'Ardoise • ' + index : 'Étiquette • ' + index;
    panels.set(index, face);
  }
  return panels.get(index);
}

// A single family of skins lets the smaller pieces share the same crate
// shadow. Vary the wax, bloom and reflected light by region of the atlas.
function skins(stock, map) {
  const mat = stock.material({
    map, bumpMap: map, bumpScale: 0.21, roughness: 0.55, toneMapped: false,
    vertexColors: true, side: THREE.DoubleSide,
  });
  mat.customProgramCacheKey = () => 'baies-skins';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 tile = floor(vec2(vMapUv.x, 1. - vMapUv.y) * 4.);
      float id = tile.x + 4. * tile.y;
      bool grape = id == 6. || id == 7. || id == 14.;
      float wax = (id == 3. || id == 4. || id == 5.) ? 1. : id == 9. ? .71 :
        id == 1. ? .64 : grape ? .53 : id == 2. ? .32 : id == 0. ? .18 : .077;
      vec3 sight = normalize(vViewPosition);
      vec3 ray = reflect(-sight, normal) * mat3(viewMatrix);
      float edge = 1. - max(0., dot(sight,normal));
      float bulb = max(dot(ray,normalize(vec3(-.36,.91,.19))),dot(ray,normalize(vec3(.57,.83,-.36))));
      float lights = .095*pow(max(0.,bulb),18.) + .69*smoothstep(.982,.999,bulb);
      float strip = (1. - smoothstep(.012,.083,abs(ray.z+.28*ray.x+.18))) * smoothstep(.7,.99,ray.y);
      float opening = min(1.,max(max(vColor.r,vColor.g),vColor.b));
      vec3 tint = (grape || id == 4.) ? vec3(.32,.23,.12) : vec3(.078);
      float sky = (normal * mat3(viewMatrix)).y;
      float light = mix(.52,1.03,smoothstep(-.43,.85,sky));
      outgoingLight = .79*reflectedLight.directDiffuse + .625*reflectedLight.indirectDiffuse
        + (.11 + edge*edge*tint) * diffuseColor.rgb;
      outgoingLight = outgoingLight * light + (.13+.33*wax)*totalSpecular
        + vec3(1.,.978,.92) * (lights+.103*strip+.064*edge*edge) * wax * opening;
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// One thin PET surface, with a stronger reflection on the pressed ridges.
// A clear centre leaves the fruit legible even under the overhead light.
function transparentPET(stock) {
  const mat = stock.material({ transparent: true, depthWrite: false, toneMapped: false, roughness: 0.25 });
  mat.customProgramCacheKey = () => 'baies-pet';
  mat.onBeforeCompile = (shader) => {
    const varying = 'varying vec3 mould; varying vec3 shell;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      shell = position;
      mould = vec3(uv, dot(instanceMatrix[3].xz,vec2(93.,71.)));
    `);
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 eye = normalize(vViewPosition);
      bool cup = shell.y <= 0.;
      vec2 p = shell.xz;
      float d = cup ? length(p) : max(abs(p.x),abs(p.y));
      float ripple = sin(mould.z + 14.*p.x + sin(21.*p.y));
      float flute = sin(244.*(p.x+p.y)+ripple*1.6);
      float fold = smoothstep(.298,.47,d);
      vec3 n = normalize(normal + vec3(.016*ripple+.07*flute*fold, .019*sin(29.*p.y+mould.z), 0.));
      vec3 r = reflect(-eye,n)*mat3(viewMatrix);
      float rim = pow(1.-max(0.,dot(eye,n)),2.8);
      float lamp = max(dot(r,normalize(vec3(-.25,.94,.12))), dot(r,normalize(vec3(.43,.82,-.38))));
      float gleam = smoothstep(.994,.9998,lamp) + .18*smoothstep(.90,.9998,lamp);
      float strip = (1.-smoothstep(.003,.024,abs(r.x+.27*r.z-.41))) * smoothstep(.25,.80,r.y);
      float width = max(.005,fwidth(d));
      float ridge = 1.-smoothstep(0.,width,abs(d-(cup ? .334 : .406)));
      float bevel = max(0.,mould.x-1.) + .28*ridge*min(1.,.008/width);
      float shine = .5 + .5*sin(dot(p,vec2(26.,-45.))+mould.z + ripple*1.8);
      outgoingLight = vec3(.82,.894,.947) * (.51 + .42*smoothstep(-.3,.6,r.y))
        + vec3(gleam + strip*.5 + bevel*.18);
      diffuseColor.a = min(.9,.028+.51*rim+.41*gleam+.26*strip+.57*bevel
        + fold*(.033 + .083*shine + .18*pow(max(flute,0.),6.)*shine));
      #include <opaque_fragment>
    `);
  };
  return mat;
}

export function berryMaterials(stock, maps) {
  const flesh = skins(stock, maps.skins);
  const print = stock.material({ map: maps.print, alphaTest: 0.43, toneMapped: false, roughness: 0.83 });
  print.customProgramCacheKey = () => 'baies-print';
  print.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = .62 * diffuseColor.rgb + .32 * outgoingLight;
      #include <opaque_fragment>
    `);
  };
  return {
    flesh, print, pet: transparentPET(stock),
    shade: crateShadows(stock, flesh, {
      textureName: 'baies-contact', columns: 5, rows: 4, width: 128, depth: 192, density: 311, height: 0.262,
    }),
    kraft: stock.material({ map: maps.skins, vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }),
    plastic: stock.paint(0x212124, 0.48), base: stock.paint(0x141518, 0.66), lip: stock.paint(0x252528, 0.39),
  };
}

export async function loadBerries(stock, renderer, signal) {
  const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
  const maps = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'baies-');
  return maps && berryMaterials(stock, maps);
}

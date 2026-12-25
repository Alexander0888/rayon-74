import * as THREE from 'three';
import { tau } from '../../model.js';
import { crateShadows } from '../choux/shelter.js';
import { shape, covered, clearFilm } from '../champignons/surface.js';

export const peel = (name, build) => shape(name, build, 5);
export const print = (name, build) => shape(name, build, 10);
export const artwork = {
  tropicalAvocado: 0,
  duo: 1,
  hass: 2,
  manga: 3,
  premium: 4,
  xl: 5,
  physalis: 6,
  grenade: 7,
  mango: 8,
  charentais: 9,
  litchi: 10,
  redPack: 11,
  redKiwi: 12,
  gold: 13,
  mini: 14,
  plantain: 15,
  wrapped: 16,
  bananaBio: 17,
  banana: 18,
  mures: 19,
  avocadoSticker: 20,
  tropicalSticker: 21,
  premiumSticker: 22,
  xlSticker: 23,
  greenSticker: 24,
  goldSticker: 25,
  redSticker: 26,
  sleeve: 27,
  sleeveSide: 28,
  miniPack: 29,
  wrap: 30,
  baby: 31,
  litchiPack: 32,
  chiquita: 33,
  organic: 34,
  snack: 35,
  packing: 36,
  hit: 37,
  blue: 38,
  yellow: 39,
};

const cards = new Map();
export function panel(name) {
  if (!cards.has(name)) {
    cards.set(
      name,
      print(name, (add) => {
        add(artwork[name], 1, 1, (u, v) => [u - 0.5, 0.5 - v, 0, u, v], true);
      }),
    );
  }
  return cards.get(name);
}

// Apply the same areas of blush, ribs and cut surfaces at both resolutions.
// Instance tint is still free to vary ripeness from one piece to the next.
export function glaze(surface, colorAt) {
  for (const shape of new Set([surface, covered(surface)])) {
    const { color, position } = shape.attributes;
    for (let i = 0; i < position.count; i++) {
      const tint = colorAt(position.getX(i), position.getY(i), position.getZ(i), i);
      if (!tint) continue;
      const l = color.getX(i);
      color.setXYZ(i, l * tint.r, l * tint.g, l * tint.b);
    }
  }
  return surface;
}

export const fold = (v) => 1 - Math.abs((v % 2) - 1);
export const shade = (hex, value = 1) => new THREE.Color(hex).multiplyScalar(value);

// A horizontal oval centred on the curved upper surface, with no rectangular
// photo background. Used for both Wisha and the small kiwi stickers.
export function oval(tile, width, depth, project, inset = 0.038) {
  return print(tile, (add, far) => {
    add(
      artwork[tile],
      far ? 10 : 26,
      far ? 2 : 6,
      (u, v) => {
        const a = u * tau;
        const x = v * Math.sin(a),
          z = v * Math.cos(a);
        const p = project((x * width) / 2, (z * depth) / 2);
        return [...p, 0.5 + (0.5 - inset) * x, 0.5 + (0.5 - inset) * z];
      },
      true,
      true,
    );
  });
}

function enamel(stock, map, kind) {
  const fruit = kind === 'crate' || kind === 'mat';
  const ink = kind === 'ink';
  const mat = stock.material({
    map,
    vertexColors: true,
    toneMapped: false,
    roughness: ink ? 0.62 : 0.55,
    ...(fruit ? { bumpMap: map, bumpScale: 0.00047 } : { side: THREE.DoubleSide }),
  });
  mat.customProgramCacheKey = () => 'tropical-' + kind;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      fruit
        ? `
      // Broad waxy reflections, weaker on the fuzzy kiwis and the banana peel.
      vec2 tile = floor(vec2(vMapUv.x, 1. - vMapUv.y) * vec2(4.,5.));
      float glossy = tile.y == 0. || tile.y == 4. ? .97 : tile.y == 2. ? .31 : .15;
      if (tile.y == 1. && tile.x < 2.) glossy = .646;
      vec3 eye = normalize(vViewPosition);
      vec3 r = reflect(-eye,normal) * mat3(viewMatrix);
      float spot = max(0., max(dot(r,vec3(-.439,.864,-.245)),dot(r,vec3(.356,.844,.401))));
      float edge = pow(1. - clamp(dot(eye,normal), 0., 1.), 3.);
      float glow = (.061*pow(spot,28.)+.34*smoothstep(.99,.9995,spot)+.052*edge)*glossy;
      outgoingLight = .145 * diffuseColor.rgb + .717 * reflectedLight.directDiffuse
        + .692 * reflectedLight.indirectDiffuse + (.185 + .48 * glossy) * totalSpecular
        + vec3(1.,.976,.94) * glow * min(1., max(vColor.r,vColor.g));
      #include <opaque_fragment>
    `
        : `
      outgoingLight = ${ink ? '.68' : '.235'} * diffuseColor.rgb + ${ink ? '.21' : '.573'} * outgoingLight;
      #include <opaque_fragment>
    `,
    );
  };
  return mat;
}

// Tiny changes in the film normal catch the ceiling strips at the folds.
// Most of the sheet stays transparent, including the outline at grazing angles.
function stretchMaterial(stock) {
  const mat = stock.material({ transparent: true, depthWrite: false, roughness: 0.18, toneMapped: false });
  mat.customProgramCacheKey = () => 'tropical-stretch';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 foil; varying float shift;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
        #include <uv_vertex>
        foil=uv;
        shift=dot(instanceMatrix[3].xz,vec2(65.,31.));
      `,
      );
    shader.fragmentShader =
      'varying vec2 foil; varying float shift;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float end=smoothstep(.18,.51,abs(foil.y-.5));
        float turn=foil.x*6.2831853;
        float ripple=sin(7.*turn+foil.y*21.+shift)*cos(foil.y*32.-3.*turn);
        float fold=sin(foil.y*167.+5.1*sin(2.*turn+shift)+1.21*ripple+shift);
        float grain=sin(53.*turn-117.*foil.y+.71*fold+3.2*ripple);
        vec3 n=normalize(normal+vec3(fold,grain,0.)*(.013+.072*end));
        vec3 r=reflect(-normalize(vViewPosition),n)*mat3(viewMatrix);
        float strip=1.-smoothstep(.002,.03,abs(r.x+.33*r.z-.34));
        float gleam=smoothstep(.99,.9999,max(dot(r,vec3(-.374,.876,.303)),dot(r,vec3(.308,.912,-.269))));
        float stretch=smoothstep(.958,1.,fold)*smoothstep(-.3,.89,ripple+.27*grain);
        float light=.47*strip*smoothstep(.07,.86,r.y)+.51*gleam;
        // Tangential stretch marks follow the depth of the curved hand.
        float pulls = sin(82.*foil.y+3.5*sin(3.*turn+shift)+.6*fold);
        float crease = smoothstep(.956,1.,pulls)*smoothstep(.08,.77,ripple);
        float fresnel = pow(1.-clamp(dot(n,normalize(vViewPosition)),0.,1.),3.);
        outgoingLight=vec3(1.,.989,.954);
        diffuseColor.a=min(.71, .033+light+.20*crease+.17*fresnel+stretch*(.294+.197*end)+.102*grain*grain*end);
        #include <opaque_fragment>
      `,
      );
  };
  return mat;
}

export function tropicalMaterials(stock, { skins, print: labels }) {
  const flesh = enamel(stock, skins, 'crate');
  const produce = enamel(stock, skins, 'mat');
  return {
    flesh,
    produce,
    shade: crateShadows(stock, flesh, { textureName: 'tropical-crates', columns: 5, rows: 4, density: 174 }),
    shadeBaskets: crateShadows(stock, produce, {
      textureName: 'tropical-beds',
      columns: 5,
      rows: 1,
      width: 136,
      depth: 244,
      density: 170,
      height: 0.43,
    }),
    print: enamel(stock, labels, 'ink'),
    carton: stock.material({
      map: labels,
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.624,
      toneMapped: false,
      color: 0xffebe5,
    }),
    paper: enamel(stock, skins, 'paper'),
    film: clearFilm(stock, true),
    stretch: stretchMaterial(stock),
    bag: stock.material({
      color: 0xf2eeee,
      opacity: 0.507,
      transparent: true,
      roughness: 0.23,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    charcoal: stock.paint(0x18181b, 0.64),
    frame: stock.paint(0x393e43, 0.46, 0.35),
    foam: stock.paint(0xfff9eb, 0.77),
    blue: stock.paint(0x003a83, 0.82),
    bananaFoam(type, map) {
      stock.textures['tropical-foam-' + type] = map;
      return stock.material({ map, color: shade(0x094da1, 0.585), roughness: 0.81 });
    },
    wicker: stock.material({ color: 0xe3c69c, roughness: 0.84, vertexColors: true, side: THREE.DoubleSide }),
    pineappleTag: stock.material({
      map: stock.textures['orchard-pine-tag'] ?? null,
      roughness: 0.56,
      side: THREE.DoubleSide,
    }),
    reed: stock.paint(0xd2b58c, 0.87),
    red: stock.paint(0xb30a19, 0.49),
    white: stock.paint(0xffffff, 0.55),
  };
}

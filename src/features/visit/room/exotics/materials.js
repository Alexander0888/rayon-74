import * as THREE from 'three';
import { loadDisplayTextures } from '../../texture.js';
import { clearFilm } from '../champignons/surface.js';
import { mapped } from '../fourM/surface.js';

// Local light volume baked with the actual loaded bowls, including their
// wire and signs. Each of the 80 horizontal slices is 256 × 144 samples.
// Coordinates stay in deck space when the cart moves or is duplicated.
function shelter(material, volume, key) {
  const setup = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'exotics-light-' + key;
  material.userData.cartShelter = true;
  material.onBeforeCompile = function (shader) {
    setup(shader);
    shader.uniforms.freeLight = this.userData.freeLight ?? { value: 0 };
    shader.uniforms.separatedTint = this.userData.separatedTint ?? { value: new THREE.Color(.988,.974,.944) };
    shader.uniforms.cartLight = { value: volume };
    shader.vertexShader = 'varying vec3 cartPos;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      cartPos = (instanceMatrix * vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader = `
      uniform sampler2D cartLight;
      uniform float freeLight;
      uniform vec3 separatedTint;
      varying vec3 cartPos;
      float layer(vec2 uv, float y) {
        return texture2D(cartLight,(uv+vec2(mod(y,8.),floor(y/8.)))/vec2(8.,10.)).r;
      }
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 uv = clamp(cartPos.xz / vec2(2.176,1.224) + .5, .004, .996);
      float slice = clamp((cartPos.y+.028)/.0085-.5,0.,78.999);
      float sky = mix(layer(uv,floor(slice)),layer(uv,floor(slice)+1.),fract(slice));
      float light = smoothstep(.025,.845,sky);
      vec3 contact = mix(vec3(.225,.177,.157),vec3(1.055,1.018,.978),light);
      outgoingLight *= mix(contact,separatedTint,freeLight);
      #include <opaque_fragment>
    `);
  };
  return material;
}

export async function loadExotics(stock, renderer, signal, cart) {
  const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
  const maps = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'exotics-');
  if (!maps) return null;
  const light = maps.light;
  light.colorSpace = THREE.NoColorSpace;
  light.flipY = false;
  light.anisotropy = 1;
  light.generateMipmaps = false;
  light.minFilter = THREE.LinearFilter;

  const produce = stock.material({
    map: maps.skins, bumpMap: maps.skins, bumpScale: 0.00036, vertexColors: true,
    roughness: 0.52, toneMapped: false,
  });
  produce.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      // Matte husks and ginger, waxy citrus and firm papaya under the spots.
      vec2 cell = floor(vec2(vMapUv.x, 1. - vMapUv.y) * vec2(4., 5.));
      float kind = cell.x + 4. * cell.y;
      float gloss = kind == 5. || kind == 12. || kind == 2. ? .07 :
        kind == 1. || kind == 4. || kind == 7. ? 1. : .61;
      vec3 dir = normalize(vViewPosition);
      vec3 ray = reflect(-dir,normal) * mat3(viewMatrix);
      float spot = max(0., max(dot(ray,vec3(-.413,.846,-.337)), dot(ray,vec3(.366,.876,.314))));
      float edge = pow(1.-max(0.,dot(dir,normal)),3.);
      float highlight = .089 * pow(spot,38.) + .31 * smoothstep(.992,.9998,spot) + .037 * edge;
      outgoingLight = .16 * diffuseColor.rgb + .75 * reflectedLight.directDiffuse
        + .70 * reflectedLight.indirectDiffuse + (.15 + .44 * gloss) * totalSpecular
        + vec3(1.,.978,.91) * highlight * gloss * min(1.,max(vColor.r,vColor.g));
      #include <opaque_fragment>
    `);
  };
  const ink = mapped(stock, maps.print, 4, 8, { inset: 0.012, light: 0.58, response: 0.336 });
  const contact = stock.material({ color: 0x1f1612, transparent: true, depthWrite: false });
  contact.defines = { USE_UV: '' };
  contact.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      diffuseColor.a *= .79 * (1. - smoothstep(.32,.5,length(vUv - .5)));
      #include <opaque_fragment>
    `);
  };
  const film = clearFilm(stock, true);
  const sachet = clearFilm(stock, true);
  const finish = sachet.onBeforeCompile;
  sachet.customProgramCacheKey = () => 'exotics-herb-sleeve';
  sachet.onBeforeCompile = (shader) => {
    finish(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      // Faint longitudinal folds and two pressed, ribbed ends.
      float seal = smoothstep(.914, .972, end.y);
      float fold = sin(sheet.x*125. + phase + 2.*sin(sheet.y*24.) + crease);
      float ridge = smoothstep(.91,1.,fold) * (.52 + .47*sin(sheet.y*42.));
      float seamLight = seal*(.18+.26*pow(abs(sin(145.*sheet.x)),6.));
      diffuseColor.a = min(.94, diffuseColor.a*1.22 + .051 + seamLight + .29*ridge);
      #include <opaque_fragment>
    `);
  };
  const mesh = stock.material({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
  const net = stock.material({ color: 0xfffbee, roughness: 0.67, side: THREE.DoubleSide });
  const oak = stock.material({}).copy(cart.oak);
  const pine = stock.material({}).copy(cart.pine);
  const iron = stock.material({ color: 0x373538, metalness: 0.38, roughness: 0.43 });
  const shaded = { produce, mesh, net, oak, pine };
  for (const [key, material] of Object.entries(shaded)) shelter(material, light, key);
  return { ...shaded, ink, film, sachet, iron, contact };
}

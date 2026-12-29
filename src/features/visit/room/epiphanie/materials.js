import * as THREE from 'three';
import { randomSource } from '../../model.js';
import { paintedTexture } from '../../texture.js';
import { clearFilm } from '../champignons/surface.js';
import { bakeryPrint } from './print.js';

// A single tile of mottled glaze, blisters and toasted flour. The cuts,
// folds and browned rims are modelled separately on each kind of loaf.
function crustTexture() {
  const random = randomSource(74261228);
  const grid = Float32Array.from({ length: 256 * 256 }, () => random() - .5);
  const at = (x, y) => grid[(x & 255) + (y & 255) * 256];
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    const u = x - i, v = y - j;
    return (1 - v) * ((1 - u) * at(i, j) + u * at(i + 1, j)) +
      v * ((1 - u) * at(i, j + 1) + u * at(i + 1, j + 1));
  }
  return paintedTexture(512, 512, (ctx, w, h) => {
    const pixels = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const offset = 4 * (x + y * w);
      const mottling = 54 * noise(x / 45, y / 42) + 42 * noise(x / 12, y / 12) +
        37 * noise(x / 3, y / 3) + 35 * (random() - .5);
      const fleck = random() < .02 ? -48 : 0;
      const tone = mottling + fleck;
      pixels.data[offset] = 183 + tone * .811;
      pixels.data[offset + 1] = 91 + tone * 1.26;
      pixels.data[offset + 2] = 29 + tone * .635;
      pixels.data[offset + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    for (let i = 0; i < 1460; i++) {
      const r = .3 + 4.7 * random() ** 5;
      ctx.beginPath();
      ctx.ellipse(w * random(), h * random(), r, r * .7, 3 * random(), 0, 2 * Math.PI);
      ctx.fillStyle = i % 3 ? '#71290f42' : '#ffe8ae64';
      ctx.strokeStyle = '#5a240e30';
      ctx.fill(); ctx.stroke();
    }
  });
}

function sparkling(stock, gold) {
  const m = stock.material({ color: gold ? 0xf4b748 : 0x1e2017, metalness: gold ? .67 : .08,
    roughness: gold ? .26 : .16, side: gold ? THREE.DoubleSide : THREE.FrontSide, toneMapped: false });
  m.customProgramCacheKey = () => gold ? 'epiphanie-or' : 'epiphanie-prosecco';
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 surfacePos;\n' + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      surfacePos = vec2(position.y, instanceMatrix[3].x);
    `);
    shader.fragmentShader = 'varying vec2 surfacePos;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye, normal) * mat3(viewMatrix);
      float edge = pow(1. - clamp(dot(eye, normal), 0., 1.), 3.);
      float wave = .019 * sin(49. * ray.z + 78. * surfacePos.x) + .011 * cos(147. * ray.y);
      float window = 1. - smoothstep(.008, .066, abs(ray.x + .29 * ray.z + wave - .4));
      float bar = 1. - smoothstep(.007, .026, abs(ray.z + .14 * ray.y - .45));
      float rail = (1. - smoothstep(.006,.13,abs(ray.y + .17))) * smoothstep(.12, .7, abs(ray.x));
      float led = max(dot(ray,normalize(vec3(.64,.79,.22))),dot(ray,normalize(vec3(-.21,.9,-.43))));
      float shine = .31 * window + .153 * bar + .049 * rail + 1.2 * smoothstep(.987,.999,led);
      ${gold ? `
        float sheen = (.37 + .43 * sin(15. * ray.y + 4. * ray.x)) + .22 * sin(24. * ray.z);
        outgoingLight = diffuseColor.rgb * (.18 + sheen) + .14 * outgoingLight +
          vec3(1.,.91,.64) * (shine + .7 * edge);
      ` : `
        float y = surfacePos.x;
        float tint = .52 + .42 * sin(33. * surfacePos.y);
        float amber = smoothstep(.007,.03,y) * (1. - smoothstep(.103,.193,y));
        float rim = 1. - smoothstep(.001, .005, abs(y - .009));
        float strip = smoothstep(.12,.91,ray.y) * (.027 + .021 * sin(ray.x * 22.));
        float spots = smoothstep(.943,.998,cos(ray.x * 24.) * cos(ray.z * 23.)) * smoothstep(.35,.75,ray.y);
        float lattice = sin(16. * ray.x + 4. * wave) * sin(14. * ray.z + 2. * ray.y);
        float lamp = smoothstep(.87,.995,lattice) * smoothstep(-.15,.38,ray.y);
        float reflected = smoothstep(.84,1.,cos(28. * ray.x + sin(16. * ray.z))) *
          smoothstep(.73,.993,cos(27. * ray.y + 2. * wave)) * smoothstep(.09,.55,ray.y);
        outgoingLight = .12 * outgoingLight + vec3(.002,.002,.004) +
          (1. - edge) * (amber * tint * tint + .33 * rim) * vec3(.117,.086,.001) +
          vec3(.89,.92,1.) * (.056 * edge + .32 * spots + strip + .68 * lamp + .18 * reflected + shine * .54);
      `}
      #include <opaque_fragment>
    `);
  };
  return m;
}

export function bakeryMaterials(stock) {
  const ink = stock.textures['epiphanie-encres'] = bakeryPrint();
  const crust = stock.textures['epiphanie-pain'] = crustTexture();
  const shade = stock.textures['epiphanie-appui'] = paintedTexture(128, 128, (ctx) => {
    const spot = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    spot.addColorStop(0, '#221309cb');
    spot.addColorStop(.67, '#27150b88');
    spot.addColorStop(1, '#331b0c00');
    ctx.fillStyle = spot; ctx.fillRect(0, 0, 128, 128);
  });
  return {
    ink: stock.material({ map: ink, roughness: .69, emissiveMap: ink, emissive: 0x666666,
      toneMapped: false, alphaTest: .42 }),
    crust: stock.material({ map: crust, bumpMap: crust, bumpScale: .001, vertexColors: true,
      emissiveMap: crust, emissive: 0x533a1b, roughness: .461, toneMapped: false }),
    kraft: stock.material({ bumpMap: stock.textures.paper, bumpScale: .00032,
      roughness: .88, side: THREE.DoubleSide, color: 0xe6d2c0 }),
    sack: stock.material({ bumpMap: stock.textures.paper, bumpScale: .0007, roughness: .91,
      side: THREE.DoubleSide, vertexColors: true, color: 0xf4ddc3 }),
    weave: stock.material({ vertexColors: true, roughness: .804, side: THREE.DoubleSide }),
    shadow: stock.material({ map: shade, transparent: true, depthWrite: false, roughness: 1 }),
    glass: sparkling(stock, false), foil: sparkling(stock, true),
    film: clearFilm(stock, true), lid: clearFilm(stock),
    cork: stock.material({ color: 0x1c1b22, roughness: .486, metalness: .184, bumpMap: stock.textures.paper, bumpScale: .0011 }),
    chocolate: stock.paint(0x452714, .48),
    pearl: stock.paint(0xfff6da, .89),
  };
}

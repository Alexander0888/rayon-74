import * as THREE from 'three';
import { decalOffset, plane } from '../../model.js';
import { loadDisplayTextures } from '../../texture.js';
import { atlasBatch, mapped } from '../fourM/surface.js';

// One atlas for the light box, touch screen and package faces. Insets prevent
// adjacent cells bleeding onto the white page edges as the camera pulls back.
const faces = new Map();
function face(index) {
  if (!faces.has(index)) {
    const geo = plane.clone();
    const uv = geo.attributes.uv;
    const [cols, rows] = { 0: [3, 3], 3: [4, 2], 19: [3, 1] }[index] ?? [1, 1];
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (index % 8 + .018 + uv.getX(i) * (cols - .036)) / 8,
        1 - (Math.floor(index / 8) + .018 + (1 - uv.getY(i)) * (rows - .036)) / 8);
    }
    faces.set(index, geo);
  }
  return faces.get(index);
}

// Narrow, soft reflections of the linear ceiling lights on satin metal.
// This finish belongs to the doorway only, including copies of the terminal.
export function brushed(m, color) {
  const metal = m.material({ color, metalness: .61, roughness: .36 });
  metal.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 ray = reflect(-normalize(vViewPosition), normal) * mat3(viewMatrix);
      float rails = pow(.5+.5*cos(18.*ray.x + 7.*ray.z), 9.);
      float ceiling = smoothstep(.08,.37, ray.y) * (1.-smoothstep(.4,.95,ray.y));
      float bulbs = pow(.5+.5*cos(27.*ray.x-11.*ray.z),35.)*exp(-73.*(ray.y-.28)*(ray.y-.28));
      outgoingLight *= .83 + .31*ceiling;
      outgoingLight += diffuseColor.rgb * (.06*rails + .32*bulbs + .083*ceiling);
      #include <opaque_fragment>
    `);
  };
  return metal;
}

export async function exitMaterials(stock, m, renderer, signal) {
  const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
  const maps = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'sortie-');
  if (!maps) return null;
  const map = maps.impressions;
  const paper = mapped(stock, map, 8, 8, { inset: .018, light: .515, response: .386, ...decalOffset });
  const sheets = new Map();
  const backlit = stock.material({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 1.09,
    color: 0x292929, roughness: .31, toneMapped: false, ...decalOffset });
  const foil = brushed(stock, 0xffffff);
  const steel = brushed(stock, 0xb3b3af);
  const film = stock.material({ color: 0xfffdf3, transparent: true, depthWrite: false, roughness: .22,
    opacity: .12, metalness: .15, side: THREE.DoubleSide, forceSinglePass: true });
  function decal(model, index, at, w, h, rotation) {
    if (index < 24) return model.put(face(index), backlit, at, [w, h, 1], rotation);
    if (!sheets.has(model.batches)) sheets.set(model.batches, atlasBatch());
    sheets.get(model.batches).put(model, plane, paper, index, at, [w, h, 1], rotation);
  }
  function finish() {
    for (const sheet of sheets.values()) sheet.finish();
    sheets.clear();
  }
  return { ...m, atlas: map, decal, finish, foil, film, steel, material: stock.material, paint: stock.paint };
}

export function brand(m) {
  return m.print(640, 240, (ctx, w) => {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = '500 106px Helvetica, sans-serif';
    ctx.fillText('MANOR', w / 2 - 16, 111);
    ctx.font = 'bold 67px Georgia, serif';
    ctx.fillStyle = '#23222a';
    ctx.fillText('FOOD', w / 2, 198);
    ctx.fillStyle = '#fff';
    for (let n = 0; n < 4; n++) {
      ctx.beginPath();
      ctx.roundRect(507 + n % 2 * 22, 23 + (n >> 1) * 22, 19, 19, 8);
      ctx.fill();
    }
  }, .31);
}

export function boxed(model, m, index, x, y, z, w, h, d, tint) {
  model.box(m.pack, [x, y + h / 2, z], [w, h, d], undefined, tint);
  m.decal(model, index, [x, y + h / 2, z + d / 2 + .0006], w * .992, h * .994);
}

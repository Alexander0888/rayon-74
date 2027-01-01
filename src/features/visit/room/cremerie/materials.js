import * as THREE from 'three';
import { decalOffset } from '../../model.js';
import { loadDisplayTextures, paintedTexture } from '../../texture.js';
import { mapped } from '../fourM/surface.js';
import { room } from '../plan.js';

const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });

function packaging(stock, map) {
  const mat = mapped(stock, map, 20, 16, {
    inset: 0.032, vertexColors: true, light: 0.74, response: 0.175, roughness: 0.38,
  });
  const atlas = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'cremerie-print';
  mat.onBeforeCompile = (shader) => {
    atlas(shader);
    // Print is sampled on the curved wall. Negative U reserves the neutral
    // last tile for the lip (-1) and the independently tinted cap (-2).
    shader.vertexShader = 'varying vec3 containerPos;\n' + shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      // Cells 15–17 are flat tray fronts, not shaped packages.
      containerPos = cell >= 15.0 && cell <= 17.0 ? vec3(0.0, 1.0, 0.5) : position;
      if (uv.x < -0.5) vMapUv = vec2(0.975, 0.03125);
      if (uv.x > -1.5) vColor.rgb = color;
      float fill = smoothstep(-0.10, 0.21, instanceMatrix[3].z);
      vColor.rgb *= mix(0.07, 1.08, fill);
    `);
    shader.fragmentShader = 'varying vec3 containerPos;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 r = reflect(-normalize(vViewPosition), normal) * mat3(viewMatrix);
      float line = 1.0 - smoothstep(0.0, 0.14, abs(abs(r.x) - 0.73));
      float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
      float foot = smoothstep(0.0, 0.19, containerPos.y);
      float side = smoothstep(0.03, 0.47, containerPos.z);
      float fill = mix(0.52, 1.0, foot) * mix(0.55, 1.0, side);
      vec3 bright = mix(vec3(dot(outgoingLight, vec3(0.25, 0.67, 0.08))), outgoingLight, 1.11);
      outgoingLight = max(vec3(0.0), bright) * fill + (0.086 * line * line + 0.063 * edge) * vec3(0.88, 0.94, 1.0);
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// Cover the stock with a single pane per door. Glints are view-dependent;
// no render target or extra pass through the rest of the department.
function glazing(stock) {
  const glass = stock.material({ transparent: true, opacity: 0.045, depthWrite: false, toneMapped: false,
    roughness: 0.085, side: THREE.DoubleSide, forceSinglePass: true });
  glass.customProgramCacheKey = () => 'cremerie-glass';
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 eye = normalize(vViewPosition);
      vec3 r = reflect(-eye, normal) * mat3(viewMatrix);
      float fresnel = pow(1.0 - clamp(dot(eye, normal), 0.0, 1.0), 3.0);
      vec3 hit = cameraPosition - vViewPosition * mat3(viewMatrix);
      vec2 ceiling = hit.xz + r.xz * (3.12 - hit.y) / max(0.04, r.y);
      vec2 lamp = abs(fract((ceiling + vec2(0.28, 0.48)) / vec2(2.4, 1.8) + 0.5) - 0.5);
      float strip = (1.0 - smoothstep(0.005, 0.016, lamp.x)) * smoothstep(0.17, 0.61, r.y);
      float spot = (1.0 - smoothstep(0.022, 0.053, length(lamp))) * smoothstep(0.1, 0.4, r.y);
      float wash = smoothstep(0.03, 0.49, r.y) * (0.3 + 0.7 * smoothstep(-0.7, 0.7, r.x));
      float floorWash = smoothstep(0.04, 0.52, -r.y);
      outgoingLight = mix(vec3(0.14, 0.205, 0.26), vec3(0.96, 0.937, 0.89), min(1.0, wash + spot + strip + floorWash));
      diffuseColor.a = 0.047 + 0.32 * fresnel + 0.040 * wash + 0.04 * floorWash + 0.123 * strip + 0.36 * spot;
      #include <opaque_fragment>
    `);
  };
  return glass;
}

// The kick rail reflects the tile, with a fine satin grain and bright edge.
function brushedSteel(stock) {
  const rail = stock.material({ color: 0xb4aa9c, roughness: 0.34, metalness: 0.46 });
  rail.customProgramCacheKey = () => 'cremerie-steel';
  rail.onBeforeCompile = (shader) => {
    shader.uniforms.floorGrid = { value: new THREE.Vector3(room.gridOrigin.x, room.gridOrigin.z, room.tile) };
    shader.fragmentShader = 'uniform vec3 floorGrid;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 p = cameraPosition - vViewPosition * mat3(viewMatrix);
      vec3 ray = reflect(-normalize(vViewPosition), normal) * mat3(viewMatrix);
      vec2 tile = (p.xz + ray.xz * p.y / max(0.04, -ray.y) - floorGrid.xy) / floorGrid.z;
      float seam = min(abs(fract(tile.x + 0.5) - 0.5), abs(fract(tile.y + 0.5) - 0.5));
      float grain = 0.025 * sin(1371.0 * p.y + 2.1 * cos(63.0 * p.x));
      float floorLight = smoothstep(0.01, 0.62, -ray.y);
      float rim = 1.0 - smoothstep(0.0, 0.037, abs(ray.y + 0.095));
      float value = 0.12 + 0.31 * floorLight + grain + rim * 0.44 - 0.14 * (1.0 - smoothstep(0.0, 0.016, seam));
      outgoingLight = outgoingLight * 0.48 + value * vec3(0.94, 0.81, 0.66);
      #include <opaque_fragment>
    `);
  };
  return rail;
}

export async function dairyMaterials(stock, cold, renderer, signal) {
  const maps = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'cremerie-');
  if (!maps) return null;
  function print(name, w, h, draw, glow) {
    const map = paintedTexture(w, h, draw);
    map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    stock.textures['cremerie-' + name] = map;
    return stock.material({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: glow, roughness: 0.61,
      ...decalOffset });
  }
  const sign = print('sign', 1536, 384, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(w * 0.67, h, 0, w * 0.62, h, w * 0.7);
    gradient.addColorStop(0, '#393631');
    gradient.addColorStop(1, '#18161a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ctx.fillStyle = '#fff2dc';
    ctx.lineWidth = 12;
    ctx.strokeRect(36, 33, w - 72, h - 66);
    ctx.font = 'bold 156px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '15px';
    ctx.shadowColor = '#000';
    ctx.shadowOffsetY = 6;
    ctx.shadowBlur = 4;
    ctx.fillText('CRÈMERIE', w / 2, h * 0.545, w * 0.88);
  }, 0.29);
  const display = print('display', 160, 84, (ctx, w, h) => {
    ctx.fillStyle = '#101421';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#71c9ff';
    ctx.font = '60px monospace';
    ctx.fillText('3.8°', 9, 63);
  }, 1.27);
  const tags = ['Local', 'Action', 'Nouveau'].map((word, i) =>
    print('tag-' + i, 192, 70, (ctx, w, h) => {
      ctx.fillStyle = ['#c4db69', '#de1a27', '#ffdc84'][i];
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = i === 1 ? '#fff' : '#3e3828';
      ctx.font = i === 2 ? '35px Arial' : 'bold 42px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(i === 1 ? word.toUpperCase() : word, w / 2, 50);
    }, 0.22));
  return {
    ...cold, display, sign, tags, pane: glazing(stock), printDairy: packaging(stock, maps.dairy),
    aluminium: stock.material({ roughness: 0.32, metalness: 0.38, color: 0xb6b6b1, emissive: 0x363636 }),
    anodized: stock.paint(0x46483f, 0.41, 0.29),
    guard: brushedSteel(stock),
    black: stock.paint(0x17181c, 0.43, 0.27),
    chrome: stock.material({ color: 0xc9d2da, roughness: 0.17, metalness: 0.61,
      emissive: 0x56606d, opacity: 0.52, transparent: true, depthWrite: false }),
    handle: stock.material({ color: 0xbecbd1, metalness: 0.11, roughness: 0.12, transparent: true, opacity: 0.19,
      depthWrite: false }),
  };
}

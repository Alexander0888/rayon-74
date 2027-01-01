import * as THREE from 'three';
import { panel } from '../christmas/geometry.js';
import { quarter, room } from './plan.js';

function ceilingReflections(shader) {
  shader.vertexShader = 'varying vec3 canopyPos;\n' + shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    canopyPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  `);
  shader.fragmentShader = 'varying vec3 canopyPos;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
    // Blurred reflection of the lit merchandise on the satin ceiling.
    vec3 sight = canopyPos - cameraPosition;
    vec2 p = canopyPos.xz + sight.xz * (2.05 / max(0.6, sight.y));
    vec2 lamp = cos((canopyPos.xz + vec2(0.28, 0.48)) * vec2(2.618, 3.49));
    float warm = 0.045 * (1.0 + lamp.x) * (1.0 + lamp.y);
    float dz = p.y - ${room.face.toFixed(3)};
    float cool = exp(-0.112 * dz * dz);
    float shine = 0.55 + 0.45 * cos(p.x * 2.65) * cos(p.y * 2.1);
    outgoingLight += vec3(.79,.59,.39) * (warm + shine * .038) + vec3(.046,.068,.125) * cool;
    #include <opaque_fragment>
  `);
}

function shadowMaterial(materials, round, soft) {
  const material = materials.material({ color: 0x171319, transparent: true, depthWrite: false, roughness: 1 });
  material.customProgramCacheKey = () => 'room-contact-' + round + '-' + soft;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 pad; varying vec2 edge;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      pad = 0.5 * vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
      edge = (uv - 0.5) * pad * 2.0;
    `);
    shader.fragmentShader = 'varying vec2 pad; varying vec2 edge;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 d = abs(edge) - pad + 0.46;
      float gap = ${round ? 'length(edge) - pad.x + 0.46' : 'length(max(d,vec2(0.0))) + min(max(d.x,d.y),0.0)'};
      float spread = 1.0 - smoothstep(-0.26,0.45,gap);
      float contact = 1.0 - smoothstep(-0.08,0.094,gap);
      diffuseColor.a *= ${soft ? '0.49 * spread' : '0.39 * spread + 0.4 * contact'};
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function prepareLighting(materials, m) {
  m.roof.onBeforeCompile = ceilingReflections;
  return (scene, fixtures) => {
    const soft = shadowMaterial(materials, false, true), body = shadowMaterial(materials, false, false);
    const foot = shadowMaterial(materials, true, false);
    function contact(node, mat, w, d, x = 0, z = 0) {
      // Between the raised parquet (+3 mm) and the first solid surfaces
      // of the bakery crate and travelator landing (both at +9 mm).
      const shadow = panel(1, 1, mat, x, 0.005, z, -quarter);
      shadow.scale.set(w + 0.92, d + 0.92, 1);
      shadow.renderOrder = -1;
      if (node.name === 'charrette') shadow.userData.floorContact = true;
      node.add(shadow);
    }
    for (const { id, node, radius, w, d } of fixtures) {
      const wheels = id === 'charrette' || id === 'gift-cart';
      const delicate = wheels || id.includes('baskets') || id === 'noel-tree';
      contact(node, delicate ? soft : radius ? foot : body, w, d);
      if (wheels) for (const x of [-0.498, 0.498]) for (const z of [-0.39, 0.39]) {
        const [sx, , sz] = id === 'gift-cart' ? room.gift.size : [1, 1, 1];
        contact(node, body, 0.123, 0.024, x * sx, z * sz);
      }
    }
    // The corner wash and pastry strip are much cooler than the spots over produce.
    for (const [x, y, z, color, intensity, range] of [
      [2.06, 2.29, room.face + 0.39, 0xd7eeff, 5.5, 4.9],
      [room.tallStart + 3.04, 2.27, room.face + 0.36, 0xb6deff, 7.8, 5.9],
      [room.turn + 1.34, 2.24, room.face - 1.51, 0xffddad, 7.2, 6.2],
      [room.lane - 0.95, 2.79, room.veg + 0.74, 0xffdaa0, 6.26, 5.8],
      [room.pivot + 2.65, 2.40, 0.612, 0x458cff, 2.35, 2.46],
      [room.tree.x + 0.76, 3.01, room.tree.z, 0xffdda3, 4, 4.25],
    ]) {
      const light = new THREE.PointLight(color, intensity, range);
      light.position.set(x, y, z);
      scene.add(light);
    }
  };
}

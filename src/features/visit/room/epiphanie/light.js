import * as THREE from 'three';

// Visibility of the ceiling from the deck, in 96 horizontal slices of
// 192 × 104 cells (9.375 mm). The data follows the cart and its copies.
export async function loadCartLight(stock, signal) {
  const url = new URL('./assets/occlusion.png', import.meta.url);
  const map = await new THREE.TextureLoader().loadAsync(url.href);
  if (signal.aborted) {
    map.dispose();
    return null;
  }
  stock.textures['epiphanie-occlusion'] = map;
  map.colorSpace = THREE.NoColorSpace;
  map.flipY = false;
  map.minFilter = THREE.LinearFilter;
  map.anisotropy = 1;
  map.generateMipmaps = false;
  return map;
}

export function shadeStock(material, map) {
  material.customProgramCacheKey = () => 'epiphanie-occlusion';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bakeryLight = { value: map };
    shader.vertexShader = 'varying vec3 bakeryPos;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      mat3 basis = mat3(instanceMatrix);
      vec3 direction = normalize(basis * (normal / vec3(dot(basis[0],basis[0]),
        dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
      vec3 local = (instanceMatrix * vec4(transformed, 1.)).xyz;
      bakeryPos = (local + .015 * direction + vec3(.9,-.8,.4875)) / .009375;
    `);
    shader.fragmentShader = `
      varying vec3 bakeryPos;
      uniform sampler2D bakeryLight;
      float ceilingAt(float slice) {
        vec2 tile = vec2(mod(slice, 12.), floor(slice / 12.));
        vec2 uv = clamp(bakeryPos.xz,vec2(.5),vec2(191.5,103.5)) / vec2(192.,104.);
        return texture2D(bakeryLight,(tile + uv) / vec2(12.,8.)).r;
      }
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float level = clamp(bakeryPos.y - .5, 0., 94.99);
      float visibility = mix(ceilingAt(floor(level)), ceilingAt(floor(level) + 1.), fract(level));
      outgoingLight *= mix(vec3(.22,.178,.144), vec3(1.), pow(visibility, 1.10));
      #include <opaque_fragment>
    `);
  };
  return material;
}

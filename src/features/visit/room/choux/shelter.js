import * as THREE from 'three';

// Local contact lighting for loose produce. The room shadow map resolves
// centimetres, so use a separate height field in each crate for narrow gaps.
// This is built once. It moves with the crate, including copies in the editor.
export function crateShadows(stock, skin, {
  textureName = 'choux-contact', columns = 6, rows = 4, width = 96, depth = 128, density = 160, height = .32,
} = {}) {
  const stride = width * columns;
  const footprint = [-1, 1, -stride, stride, -stride - 1, stride - 1, -stride + 1, stride + 1];
  const heights = new Uint8Array(stride * depth * rows);
  const map = new THREE.DataTexture(heights, stride, depth * rows, THREE.RedFormat);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  stock.textures[textureName] = map;

  const setup = skin.onBeforeCompile;
  const cacheKey = skin.customProgramCacheKey();
  skin.customProgramCacheKey = () => cacheKey + '-' + textureName;
  skin.onBeforeCompile = (shader) => {
    setup(shader);
    shader.uniforms.pileHeight = { value: map };
    shader.vertexShader = `
      uniform sampler2D pileHeight;
      attribute vec2 binOrigin;
    ` + shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      vec3 p = (instanceMatrix * vec4(position, 1.)).xyz;
      vec2 cellUv = binOrigin + p.xz * vec2(${density}.0 / ${stride}.0, ${density}.0 / ${depth * rows}.0);
      // Average the nearby canopy at three radii. A protruding crown stays
      // bright while the leaves touching it lose some of the overhead light.
      float h = p.y * ${(.32 / height).toFixed(6)} + .006;
      float adjacent = textureLod(pileHeight, cellUv, 1.15).r * .32 - h;
      float above = textureLod(pileHeight, cellUv, 2.45).r * .32 - h;
      float shade = textureLod(pileHeight, cellUv, 3.15).r * .32 - h;
      float covered = .35 * smoothstep(.001,.029,adjacent) + .37 * smoothstep(-.003,.043,above)
                    + .28 * smoothstep(-.015,.057,shade);
      // Side light in the grooves between heads and individual stalks.
      vec2 dx = vec2(5.5 / ${stride}.0, 0.);
      vec2 dz = vec2(0., 5.5 / ${depth * rows}.0);
      vec4 rim = vec4(textureLod(pileHeight,cellUv+dx,2.3).r,textureLod(pileHeight,cellUv-dx,2.3).r,
                      textureLod(pileHeight,cellUv+dz,2.3).r,textureLod(pileHeight,cellUv-dz,2.3).r);
      float shelter = dot(smoothstep(-.015, .049, .32 * rim - h),vec4(.25));
      vColor.rgb *= max(.076, 1.047 - .79 * covered - .56 * shelter);
    `);
  };

  let index = 0;
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  return (group) => {
    const x = (index % columns + 0.5) * width, z = (Math.floor(index / columns) + 0.5) * depth;
    index++;
    for (const mesh of group.children) {
      if (mesh.material !== skin) continue;
      const origins = new THREE.InstancedBufferAttribute(new Float32Array(mesh.count * 2), 2);
      mesh.geometry.setAttribute('binOrigin', origins);
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < mesh.count; i++) {
        origins.setXY(i, (x + 0.5) / stride, (z + 0.5) / (depth * rows));
        mesh.getMatrixAt(i, matrix);
        for (let j = 0; j < positions.count; j++) {
          point.fromBufferAttribute(positions, j).applyMatrix4(matrix);
          const a = Math.round(point.x * density), b = Math.round(point.z * density);
          if (Math.abs(a) >= width / 2 - 1 || Math.abs(b) >= depth / 2 - 1) continue;
          const pos = x + a + stride * (z + b), value = Math.min(255, Math.round(point.y * 255 / height));
          if (heights[pos] >= value) continue;
          heights[pos] = value;
          // Cover the footprint of a sampled vertex, including sparse leaves.
          for (const offset of footprint) {
            const k = pos + offset;
            if (heights[k] < value - 3) heights[k] = value - 3;
          }
        }
      }
    }
  };
}

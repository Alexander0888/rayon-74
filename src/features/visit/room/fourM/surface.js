import * as THREE from 'three';

// Indexed parametric patches. The same buffers are shared across a full shelf.
export function patches() {
  const positions = [], indices = [], uvs = [], colors = [];

  function add(columns, rows, sample, reverse = false) {
    const stride = columns + 1;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const u = i / columns, v = j / rows;
        const [x, y, z, s = u, t = v, light = 1] = sample(u, v);
        const a = positions.length / 3;
        positions.push(x, y, z);
        uvs.push(s, t);
        colors.push(light, light, light);
        if (i < columns && j < rows) {
          const b = a + (reverse ? stride : 1), c = a + (reverse ? 1 : stride), d = a + stride + 1;
          indices.push(a, b, c, c, b, d);
        }
      }
    }
  }
  function finish() {
    const surface = new THREE.BufferGeometry();
    surface.setIndex(indices);
    surface.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    surface.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    surface.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    surface.computeVertexNormals();
    return surface;
  }
  return { add, finish };
}

// Match Model.put's instance order. The artwork changes without splitting a
// row into separate draw calls for each flavour, sleeve or bottle label.
export function atlasBatch() {
  const batches = new Map();
  function put(model, geometry, material, tile, ...args) {
    const key = material.uuid + geometry.uuid;
    if (!batches.has(key)) {
      const mesh = geometry.clone();
      if (material.vertexColors && !mesh.hasAttribute('color')) {
        mesh.setAttribute('color', new THREE.BufferAttribute(new Float32Array(mesh.attributes.position.count * 3).fill(1), 3));
      }
      batches.set(key, { mesh, cells: [] });
    }
    const { mesh, cells } = batches.get(key);
    model.put(mesh, material, ...args);
    cells.push(tile);
  }
  function finish() {
    for (const { mesh, cells } of batches.values()) {
      mesh.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 1));
    }
  }
  return { put, finish };
}

// Leave an inset for mipmaps at the boundaries of each atlas cell.
export function mapped(stock, map, columns, rows, options = {}) {
  const { inset = 0.009, light = 0.5, response = 0.335, ...settings } = options;
  const value = stock.material({ map, roughness: 0.66, toneMapped: false, ...settings });
  value.customProgramCacheKey = () => ['room-atlas', columns, rows, inset, light, response].join('-');
  value.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute float cell;\n' + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vec2 grid = vec2(${columns}.0,${rows}.0);
      vec2 corner = vec2(mod(cell,grid.x), grid.y - 1.0 - floor(cell / grid.x));
      vMapUv = (corner + ${inset} + (1.0 - 2.0 * ${inset}) * vMapUv) / grid;
      #ifdef USE_BUMPMAP
        vBumpMapUv = vMapUv;
      #endif
    `);
    // Shelf lights contribute more diffuse fill than the spots over the produce.
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = ${light} * diffuseColor.rgb + ${response} * outgoingLight;
      #include <opaque_fragment>
    `);
  };
  return value;
}

import * as THREE from 'three';
import { midDetail } from './shapes.js';
import { covered } from '../champignons/surface.js';

// 25 crate-local light fields, each 48 × 72 × 36 samples at 120/m. The
// 36 horizontal slices form a 6 × 6 tile. Sampling in object space keeps
// contact shadows on the liner and on the fruit during editing.
export function contactLight(material, map) {
  const setup = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-verger-contact';
  material.onBeforeCompile = (shader) => {
    setup(shader);
    shader.uniforms.orchardLight = { value: map };
    const varying = 'varying vec3 samplePoint; varying vec2 bin;\n';
    shader.vertexShader = varying + 'attribute vec2 crateTile;\n' +
      shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        vec3 localPoint = (instanceMatrix * vec4(transformed,1.)).xyz;
        vec3 outward = normalize(mat3(instanceMatrix) * normal);
        samplePoint = localPoint + .004 * outward;
        bin = crateTile;
      `);
    shader.fragmentShader = varying + `
      uniform sampler2D orchardLight;
      float sliceLight(vec2 point, float y) {
        vec2 uv = (bin + vec2(mod(y,6.),floor(y/6.)) + point) / 30.;
        return textureLod(orchardLight, vec2(uv.x,1.-uv.y),0.).r;
      }
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 pos = clamp(samplePoint.xz / vec2(.4,.6) + .5, .015,.985);
      float layer = clamp(samplePoint.y*120.-.5,0.,34.999);
      float visibility = mix(sliceLight(pos,floor(layer)),sliceLight(pos,ceil(layer)),fract(layer));
      outgoingLight *= .063 + .954 * visibility * visibility;
      #include <opaque_fragment>
    `);
  };
  return material;
}

// Reuse the vertex buffers across crates, with one constant tile index
// per batch. All detail levels use the same transforms and light field.
function litBuffers(source, count, index) {
  const geo = new THREE.BufferGeometry();
  geo.name = source.name;
  geo.setIndex(source.index);
  for (const [key, attr] of Object.entries(source.attributes)) geo.setAttribute(key, attr);
  const tile = Float32Array.of(index % 5 * 6, Math.floor(index / 5) * 6);
  geo.setAttribute('crateTile', new THREE.InstancedBufferAttribute(tile, 2, false, count));
  return geo;
}

export function finishCrate(model, name, index, materials) {
  const crate = model.finish(name);
  const near = new THREE.Group(), middle = new THREE.Group(), far = new THREE.Group();
  for (const mesh of [...crate.children]) {
    const surface = mesh.geometry;
    const reduced = covered(surface);
    const lit = materials.lit.has(mesh.material);
    if (lit) mesh.geometry = litBuffers(surface, mesh.count, index);
    if (surface === reduced) continue;
    near.add(mesh);
    for (const [level, geometry] of [[middle, midDetail.get(surface) ?? reduced], [far, reduced]]) {
      const copy = mesh.clone();
      copy.geometry = lit ? litBuffers(geometry, mesh.count, index) : geometry;
      level.add(copy);
    }
  }
  const detail = new THREE.LOD();
  middle.visible = far.visible = false;
  detail.addLevel(near, 0);
  detail.addLevel(middle, 1.04);
  detail.addLevel(far, 1.99);
  crate.add(detail);
  return crate;
}

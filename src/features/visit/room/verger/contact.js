import * as THREE from 'three';
import { midDetail } from './shapes.js';
import { covered } from '../champignons/surface.js';

const fields = new WeakMap();

// 25 crate-local light fields, each 48 × 72 × 36 samples at 120/m. The
// 36 horizontal slices form a 6 × 6 tile. Sampling in object space keeps
// contact shadows on the liner and on the fruit during editing.
export function contactLight(material, map) {
  const field = { map, setup: material.onBeforeCompile, key: material.customProgramCacheKey() };
  fields.set(material, field);
  return applyField(material, field, false);
}

// Only for the inspection copy. Look up the packed shadow at the original
// pose, even as an apple leaves, and fade that contribution per instance.
export function airborneMaterial(original) {
  return applyField(original.clone(), fields.get(original), true);
}

function applyField(material, { map, setup, key }, flying) {
  material.customProgramCacheKey = () => key + (flying ? '-verger-flying' : '-verger-contact');
  material.onBeforeCompile = (shader) => {
    setup(shader);
    shader.uniforms.orchardLight = { value: map };
    const varying = 'varying vec3 samplePoint; varying vec2 bin;\n' + (flying ? 'varying float detached;\n' : '');
    const matrix = flying ? 'packedPose' : 'instanceMatrix';
    shader.vertexShader = varying + 'attribute vec2 crateTile;\n' +
      (flying ? 'attribute mat4 packedPose; attribute float releaseAmount;\n' : '') +
      shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        vec3 localPoint = (${matrix} * vec4(transformed,1.)).xyz;
        vec3 outward = normalize(mat3(${matrix}) * normal);
        ${flying ? 'detached = releaseAmount;' : ''}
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
      float contact = .063 + .954 * visibility * visibility;
      ${flying ? `
        // A broad key falls away gently across the depth of the disc.
        float farSide = smoothstep(1.27, 2.94, vViewPosition.z);
        vec3 falloff = mix(vec3(.985,.953,.899), vec3(.59,.615,.63), farSide);
        outgoingLight *= mix(vec3(contact), falloff, detached);
      ` : 'outgoingLight *= contact;'}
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

export function finishCrate(model, name, index, materials, clipStarts) {
  const crate = model.finish(name);
  const near = new THREE.Group(), middle = new THREE.Group(), far = new THREE.Group();
  for (const [batch, mesh] of [...crate.children].entries()) {
    if (clipStarts && (clipStarts[batch] ?? 0) < mesh.count) mesh.userData.clipStart = clipStarts[batch] ?? 0;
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

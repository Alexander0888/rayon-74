import * as THREE from 'three';
import SurfaceWorker from './bake.worker.js?worker&inline';
import { randomSource } from '../../../model.js';
import { flexible } from '../movement.js';
import { skinPicker } from './pick.js';
import { vertex } from './studio.js';
import { peel, water } from './peel.js';
import { leaf, wood } from './foliage.js';
import { blade, blossom, calyx, collar, cut, petiole, stalk } from './botany.js';
import { dewLens, drops } from './dew.js';
import { halfBlade } from './blade.js';

// CPU work does not contend with the normal tour animation. A cancelled
// request is stopped even in the middle of the spherical distribution.
function bake(input, signal) {
  return new Promise((resolve, reject) => {
    const worker = new SurfaceWorker();
    function done(result, error) {
      worker.terminate();
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve(result);
    }
    const abort = () => done(null);
    signal.addEventListener('abort', abort, { once: true });
    worker.onmessage = e => done(e.data);
    worker.onerror = e => done(null, new Error(e.message));
    worker.postMessage(input);
  });
}

function texture({ data, width, height }, repeatY) {
  const map = new THREE.DataTexture(new Uint8Array(data.buffer), width, height);
  map.wrapS = THREE.RepeatWrapping;
  if (repeatY) map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

export async function develop(picked, signal, renderer) {
  const radii = new THREE.Vector3().setFromMatrixScale(picked.peel.placement).toArray();
  const seed = picked.peel.seed;
  const width = Math.min(renderer.capabilities.maxTextureSize, 3072);
  const blades = [0, 1, 2].map(order => {
    const { twist, relative, mesh } = picked['leaf' + order];
    const position = mesh.geometry.attributes.position;
    // The displayed mesh has z = u at every vertex of its first row.
    return { order, twist, length: new THREE.Vector3().setFromMatrixScale(relative).z,
      positions: position.array, columns: Math.round(1 / position.getZ(1)) };
  });
  const result = await bake({ seed, radii, width, blades }, signal);
  if (!result || signal.aborted) return;
  const { skin, atlas, tissue } = result;
  const cellular = new THREE.Data3DTexture(tissue, 64, 64, 64);
  cellular.wrapS = cellular.wrapT = cellular.wrapR = THREE.RepeatWrapping;
  cellular.minFilter = THREE.LinearMipmapLinearFilter;
  cellular.magFilter = THREE.LinearFilter;
  cellular.generateMipmaps = true;
  cellular.needsUpdate = true;
  const oil = texture(atlas);
  oil.anisotropy = Math.min(6, renderer.capabilities.getMaxAnisotropy());
  const random = randomSource(417692);
  const data = new Uint8Array(256 ** 2 * 4);
  for (let i = 0; i < data.length; i++) data[i] = random() * 256;
  const grain = texture({ width: 256, height: 256, data }, true);
  const model = new THREE.Group(), sprig = new THREE.Group();
  model.name = 'Clémentine de Calabre';
  const crown = new THREE.Group();
  crown.name = 'Couronne de Calabre';
  crown.matrixAutoUpdate = false;
  model.add(crown);
  crown.add(sprig);
  const bodyView = new THREE.Matrix3(), lenses = drops.map((d, i) => dewLens(skin, d, i === 0));
  const margins = Array.from({ length: 3 * 9 * 2 }, () => new THREE.Vector3());
  const common = {
    original: { value: picked.peel.mesh.material.normalMap }, atlas: { value: oil }, grains: { value: grain },
    tissue: { value: cellular }, release: { value: 0 },
    intensity: { value: 1 }, softness: { value: 1 }, relief: { value: 1 }, transmission: { value: 1 },
    variation: { value: seed }, tint: { value: picked.peel.colour }, bodyView: { value: bodyView },
  };
  function add(parent, name, geometry, fragmentShader, uniforms, defines = {}, cast = true) {
    const material = new THREE.ShaderMaterial({
      lights: true, toneMapped: false, vertexShader: vertex, fragmentShader, defines,
      side: fragmentShader === wood ? THREE.DoubleSide : THREE.FrontSide,
      shadowSide: THREE.DoubleSide,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...common, ...uniforms },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.castShadow = cast;
    parent.add(mesh);
    return mesh;
  }

  const shell = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    shell.setAttribute(name, new THREE.BufferAttribute(skin[name], name === 'uv' ? 2 : 3));
  }
  shell.setIndex(new THREE.BufferAttribute(skin.index, 1));
  const beads = lenses.map(({ center }, i) =>
    new THREE.Vector4(center.x * 1000, center.y * 1000, center.z * 1000, drops[i].a));
  // The skin receives the foliage atlas. Its own shadow on thin leaves
  // is evaluated against the fruit volume, never its displaced triangles.
  const rind = add(model, 'Écorce de Calabre', shell, peel, { beads: { value: beads } }, { PEEL: 1, DROP_COUNT: drops.length }, false);
  const waterMeshes = lenses.map(({ geometry, east, north, up, step, r, cut }, i) => {
    const { u, v, a, b } = drops[i];
    return add(model, i ? 'Rosée ' + i : 'Goutte de Calabre', geometry, water, {
      east: { value: east }, north: { value: north }, up: { value: up }, uvStep: { value: step },
      anchor: { value: new THREE.Vector2(u, v) }, lens: { value: new THREE.Vector3(r, cut, a / b) },
      margins: { value: margins },
    }, i ? { WATER: 1 } : { WATER: 1, FOLIAGE: 1 }, false);
  });

  const base = picked.twig.relative.elements[13];
  const length = new THREE.Vector3().setFromMatrixScale(picked.twig.relative).y;
  const plant = (parent, name, geometry, kind) => add(parent, name, geometry, wood, { kind: { value: kind } });
  plant(crown, 'Calice', collar(radii), 5);
  for (let i = 0; i < 5; i++) plant(crown, 'Sépale ' + i, calyx(radii, i), 2);
  const scar = plant(model, 'Cicatrice florale', blossom(radii), 3);
  scar.matrixAutoUpdate = false;
  plant(sprig, 'Pédoncule', stalk(base, length), 0);
  plant(sprig, 'Coupe du rameau', cut(base, length), 1);
  sprig.matrixAutoUpdate = false;
  const poses = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
  const foliage = [0, 1, 2].map(i => {
    const part = picked['leaf' + i];
    plant(sprig, 'Pétiole ' + i, petiole(part, base, length), 4);
    const mesh = add(sprig, 'Feuille de Calabre ' + i, blade(result.leaves[i]), leaf, {
      variation: { value: part.seed }, tint: { value: part.colour },
      bladeToBody: { value: poses[i] },
    }, { BLADE: 1 });
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(part.relative);
    return { mesh, flex: flexible(mesh, result.leaves[i].folded), vertices: mesh.geometry.attributes.position };
  });
  const rotation = new THREE.Matrix4();
  const impulses = [0,0,0], stem = new THREE.Matrix4();
  let touches;
  return {
    model,
    onSkin(point,view) {
      touches ??= skinPicker({ skin,rind,crown,scar });
      return touches(point,view);
    },
    parts: { skin, radii, rind, lenses, waterMeshes, foliage, margins, crown, scar, common, impulses, stem, base, sprig, add },
    update({ pose, settings }) {
      common.intensity.value = settings.lighting;
      common.softness.value = settings.softness;
      common.relief.value = settings.relief;
      common.transmission.value = settings.transmission;
      bodyView.setFromMatrix4(rotation.makeRotationFromQuaternion(pose));
    },
    bend(hinge, bends, open) {
      sprig.matrix.multiplyMatrices(hinge,stem);
      sprig.matrixWorldNeedsUpdate = true;
      for (let i = 0; i < 3; i++) {
        poses[i].multiplyMatrices(sprig.matrix, picked['leaf' + i].relative).premultiply(crown.matrix);
        const { flex, vertices } = foliage[i];
        flex(bends[i]+impulses[i], open);
        // A small strip per moving leaf for the reflection in the main
        // lens. Use the actual two margins after flexing, in fruit space.
        const stride = vertices.count / (2 * halfBlade + 1);
        for (let j = 0; j <= 8; j++) {
          const k = Math.round((stride - 1) * j / 8), start = 18 * i + 2 * j;
          margins[start].fromBufferAttribute(vertices, k).applyMatrix4(poses[i]).multiplyScalar(1000);
          margins[start + 1].fromBufferAttribute(vertices, k + halfBlade * stride).applyMatrix4(poses[i]).multiplyScalar(1000);
        }
      }
    },
    dispose() {
      model.removeFromParent();
      model.traverse(node => {
        if (node.isMesh) {
          node.geometry.dispose();
          node.material.dispose();
        }
      });
      oil.dispose();
      cellular.dispose();
      grain.dispose();
    },
  };
}

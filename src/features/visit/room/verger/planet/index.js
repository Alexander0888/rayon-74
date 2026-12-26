import * as THREE from 'three';
import { specialIndex } from '../galaxy/orbits.js';
import { approach, flightPath } from './route.js';
import { peelGeometry, stalkGeometry } from './terrain.js';
import { leaf, ocean, peel, stalk, vertex } from './surfaces.js';
import { atmosphere, pollen } from './sky.js';

const { smoothstep, smootherstep } = THREE.MathUtils;
const vector = () => new THREE.Vector3();
const matrix = () => new THREE.Matrix4();
const uniform = value => ({ value });

function grains() {
  const data = new Uint8Array(256 * 256 * 4);
  let s = 2412;
  for (let i = 0; i < data.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    data[i] = s >>> 24;
  }
  const tex = new THREE.DataTexture(data, 256, 256);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = tex.needsUpdate = true;
  return tex;
}

function relativeMatrix(node, frame) {
  const m = frame.clone().invert().multiply(node.matrixWorld);
  return m.setPosition(vector().setFromMatrixPosition(m).multiplyScalar(1000));
}

// Only during the two ends of the shot draw the frozen inspection scene.
// Temporarily park the two instances behind the camera, leaving their
// buffers, ornaments, picking indices and saved world matrices intact.
function surroundings({ renderer, subject, scene, batches, rig, pose }) {
  const camera = subject.view.clone();
  const hidden = [[batches.skin, specialIndex], [batches.stems, rig.fruit[specialIndex].stemIndex]]
    .map(([mesh, i]) => {
      const original = matrix();
      mesh.getMatrixAt(i, original);
      return { mesh, i, original, hidden: matrix().makeTranslation(0, 0, 10000) };
    });
  const write = key => {
    for (const item of hidden) {
      item.mesh.setMatrixAt(item.i, item[key]);
      item.mesh.instanceMatrix.needsUpdate = true;
    }
  };
  return (aspect, amount) => {
    camera.aspect = aspect;
    camera.zoom = subject.view.zoom * (1 + amount * 1.45);
    camera.updateProjectionMatrix();
    try {
      write('hidden');
      pose.ornaments.visible = false;
      renderer.render(scene, camera);
    } finally {
      write('original');
      pose.ornaments.visible = true;
    }
  };
}

export function createPlanet(input) {
  const { subject, renderer, pose, rig, batches } = input;
  const { view } = subject;
  const { skin } = batches;
  const fruit = rig.fruit[specialIndex];
  const size = vector().setFromMatrixScale(pose.matrix).multiplyScalar(1000);
  const frame = pose.ornaments.matrixWorld.clone();
  const [blade, dew] = pose.ornaments.children;
  const positions = flightPath(size);
  const backdrop = surroundings(input);
  const camera = new THREE.PerspectiveCamera();
  const terrain = new THREE.Scene(), sky = new THREE.Scene(), water = new THREE.Scene();
  const pixels = new THREE.Vector2(), viewport = new THREE.Vector2();
  const drop = relativeMatrix(dew, frame);
  const leafPose = relativeMatrix(blade, frame);
  const uniforms = {
    time: uniform(0), detail: uniform(0), air: uniform(0), cover: uniform(0), opacity: uniform(0),
    unproject: uniform(matrix()), bladeSpace: uniform(leafPose.clone().invert()),
    sun: uniform(vector()), zenith: uniform(vector()), dawn: uniform(vector()),
    pool: uniform(vector().setFromMatrixPosition(drop)),
    shore: uniform(vector().set(0, 0, 1).transformDirection(drop)),
    atlas: uniform(skin.material.map), grains: uniform(grains()), pixels: uniform(pixels), ground: uniform(null),
  };
  function surface(name, geometry, fragmentShader, extra = {}, defines = {}) {
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader, uniforms: { ...uniforms, ...extra }, defines,
      toneMapped: false, side: THREE.DoubleSide,
    });
    const node = new THREE.Mesh(geometry, material);
    node.name = name;
    terrain.add(node);
    return node;
  }
  const tint = i => uniform(new THREE.Color().fromBufferAttribute(skin.instanceColor, i));
  const g = peelGeometry(size);
  surface('Golden', g, peel, { tint: tint(specialIndex), neighbour: uniform(0) }, { SKIN: 1 });
  surface('Pédoncule', stalkGeometry(fruit.stem), stalk);
  surface('Feuille', blade.geometry.clone().scale(1000, 1000, 1000), leaf).applyMatrix4(leafPose);
  const dome = surface('Rosée', new THREE.SphereGeometry(1000, 128, 80), ocean);
  dome.applyMatrix4(drop);
  dome.material.side = THREE.FrontSide;
  water.add(dome);
  // Use the closest actual orbit neighbour with a stalk. Borrow its tint,
  // axis proportions and stem. Its apparent orbit rises behind the limb.
  const nearest = rig.fruit.filter(f => f !== fruit && f.stem).sort((a,b) =>
    a.position.distanceToSquared(fruit.position) - b.position.distanceToSquared(fruit.position))[0];
  const other = surface('Aube', g, peel, { tint: tint(nearest.index), neighbour: uniform(1) }, { SKIN: 1 });
  other.add(surface('Tige', stalkGeometry(nearest.stem), stalk));
  other.position.set(134, -99, 31);
  other.scale.copy(nearest.size).multiplyScalar(1000).divide(size);
  other.rotation.set(-.4, .22, -.46);
  sky.add(atmosphere(uniforms));
  terrain.add(pollen(uniforms));

  function draw(time) {
    if (time === 0 || time === 17) return renderer.render(input.scene, view);
    renderer.getSize(viewport);
    const aspect = viewport.x / viewport.y;
    const entering = time < 1.85;
    const blend = entering ? smootherstep(time, .06, 1.85) : 1 - smootherstep(time, 16.16, 17);
    const fade = smoothstep(blend, .02, .87);
    positions(camera, time, aspect);
    camera.aspect = aspect;
    camera.near = .035;
    camera.far = 1800;
    if (blend < 1) approach(view, frame, camera, aspect, blend);
    else camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    uniforms.unproject.value.makeRotationFromQuaternion(camera.quaternion).multiply(camera.projectionMatrixInverse);
    uniforms.time.value = time;
    uniforms.air.value = smoothstep(time, 2.32, 3.91) * (1 - smoothstep(time, 13.65, 14.92));
    uniforms.detail.value = fade;
    uniforms.cover.value = smoothstep(time, 12.32, 13.18) * (1 - smoothstep(time, 13.47, 14.04));
    uniforms.opacity.value = fade;
    uniforms.sun.value.set(-.55, .76, .43).normalize();
    uniforms.zenith.value.copy(camera.position).normalize();
    uniforms.dawn.value.subVectors(other.position, camera.position).normalize();
    other.position.x = 134 + 450 * smoothstep(time, 15.55, 16.17);
    other.visible = time > 12.6 && time < 16.18;
    const auto = renderer.autoClear;
    try {
      if (fade < 1) backdrop(aspect, fade);
      renderer.autoClear = false;
      if (blend > .035) renderer.clearDepth();
      renderer.render(sky, camera);
      renderer.render(terrain, camera);
      // Avoid a second terrain pass: refract what's already on the canvas.
      if (time > 10.95 && time < 15.32) return;
      const texture = uniforms.ground;
      renderer.getDrawingBufferSize(pixels);
      if (!texture.value || texture.value.image.width !== pixels.x || texture.value.image.height !== pixels.y) {
        texture.value?.dispose();
        texture.value = new THREE.FramebufferTexture(pixels.x, pixels.y);
        texture.value.minFilter = texture.value.magFilter = THREE.LinearFilter;
      }
      renderer.copyFramebufferToTexture(texture.value);
      renderer.render(water, camera);
    } finally {
      renderer.autoClear = auto;
    }
  }

  function dispose() {
    uniforms.ground.value?.dispose();
    uniforms.grains.value.dispose();
    const owned = new Set();
    for (const scene of [sky, terrain, water]) scene.traverse(node => {
      if (node.geometry) owned.add(node.geometry);
      if (node.material) owned.add(node.material);
    });
    for (const resource of owned) resource.dispose();
  }
  return { draw, dispose };
}

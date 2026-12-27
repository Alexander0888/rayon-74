import * as THREE from 'three';
import { specialIndex } from '../galaxy/orbits.js';
import { bladeGeometry } from '../galaxy/signature.js';
import { dew, flightDuration } from '../galaxy/landmarks.js';
import { cameraTrack, flightPath, lensOnly } from './route.js';
import { growPeel, peelGeometry, stalkGeometry } from './terrain.js';
import { ocean } from './water.js';
import { leaf, peel, stalk, vertex } from './surfaces.js';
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
  const view = subject.view, camera = view.clone();
  const start = vector().setFromMatrixPosition(pose.matrix).applyMatrix4(view.matrixWorldInverse);
  const destination = vector();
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
  return (lens, blend) => {
    // Start moving immediately on the already compiled orbit materials.
    // Match the centre and angular size of the incoming fruit, including
    // off-axis lens shift, before exchanging its mesh at the same scale.
    camera.aspect = lens.aspect;
    destination.setFromMatrixPosition(lens.matrixWorldInverse);
    const ratio = 1000 * start.z * lens.projectionMatrix.elements[5] /
      (destination.z * view.projectionMatrix.elements[5]);
    // Keep the vanishing point on the fruit. Let the more distant
    // orbits expand at a gradually lower rate, without reversing the zoom.
    const extra = Math.max(0, ratio - 1.32);
    camera.zoom = view.zoom * (ratio - extra + extra / (1 + .35 * extra));
    camera.updateProjectionMatrix();
    destination.applyMatrix4(lens.projectionMatrix);
    const m = camera.projectionMatrix.elements;
    m[8] = -start.x * m[0] / start.z - destination.x;
    m[9] = -start.y * m[5] / start.z - destination.y;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    if (blend <= lensOnly) return renderer.render(scene, camera);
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
  const [blade, bead] = pose.ornaments.children;
  const track = cameraTrack(size, view, frame);
  const backdrop = surroundings(input);
  const camera = new THREE.PerspectiveCamera();
  const terrain = new THREE.Scene(), sky = new THREE.Scene(), water = new THREE.Scene();
  const pixels = new THREE.Vector2(), viewport = new THREE.Vector2();
  const drop = relativeMatrix(bead, frame);
  const leafPose = relativeMatrix(blade, frame);
  const uniforms = {
    time: uniform(0), micro: uniform(0), detail: uniform(0), air: uniform(0), cover: uniform(0), opacity: uniform(0),
    unproject: uniform(matrix()), bladeSpace: uniform(leafPose.clone().invert()),
    sun: uniform(vector()), zenith: uniform(vector()), dawn: uniform(vector()),
    pool: uniform(vector().setFromMatrixPosition(drop)),
    waterSize: uniform(vector().set(dew.radius, dew.length, dew.depth)),
    inset: uniform(dew.inset),
    dropSpace: uniform(matrix().extractRotation(drop).invert()),
    chartOrigin: uniform(new THREE.Vector2(dew.angle, dew.row)),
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
  const g = peelGeometry(size, false);
  const main = surface('Golden', g, peel, { tint: tint(specialIndex), neighbour: uniform(0) }, { SKIN: 1 });
  main.material.side = THREE.FrontSide;
  const builder = growPeel(size);
  let detailed = null;

  // Build the submillimetre grid during the distant approach using the
  // existing frame requests. Pause/exit also stop the CPU work. A direct
  // jump to a reduced-motion close-up must show the final mesh right away.
  function detailAt(time) {
    const needsDetail = time > 3.5 && time < 22;
    if (!detailed && time < 22) {
      const until = performance.now() + 3.8;
      do {
        const step = builder.next();
        if (step.done) {
          detailed = step.value;
          break;
        }
      } while (needsDetail || performance.now() < until);
    }
    main.geometry = needsDetail ? detailed : g;
  }
  surface('Pédoncule', stalkGeometry(fruit.stem), stalk);
  surface('Feuille', bladeGeometry(512, 44).scale(1000, 1000, 1000), leaf).applyMatrix4(leafPose);
  const dome = surface('Rosée', new THREE.SphereGeometry(1000, 192, 110), ocean);
  dome.applyMatrix4(drop);
  dome.material.side = THREE.FrontSide;
  water.add(dome);
  // Use the closest actual orbit neighbour with a stalk. Borrow its tint,
  // axis proportions and stem. Its apparent orbit rises behind the limb.
  const nearest = rig.fruit.filter(f => f !== fruit && f.stem).sort((a, b) =>
    a.position.distanceToSquared(fruit.position) - b.position.distanceToSquared(fruit.position))[0];
  const other = surface('Aube', g, peel, { tint: tint(nearest.index), neighbour: uniform(1) }, { SKIN: 1 });
  other.material.side = THREE.FrontSide;
  other.add(surface('Tige', stalkGeometry(nearest.stem), stalk));
  other.scale.copy(nearest.size).multiplyScalar(1000).divide(size);
  const sunrisePose = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.4, .22, -.46));
  const departure = new THREE.PerspectiveCamera(), localTrack = flightPath(size);
  function sunrise(time, aspect, blend) {
    other.visible = time > 24.5 && time < 32.5;
    other.position.set(134, -99 - 58 * Math.max(0, time - 30.5) ** 2, 31);
    other.quaternion.copy(sunrisePose);
    // The neighbour slips below the horizon during the climb. Keep its
    // motion in the outgoing frame until fully off screen. Otherwise a
    // manual rear view can swing it back through the shot on the return.
    if (other.visible && blend < 1) {
      localTrack(departure, time, aspect);
      const delta = departure.quaternion.invert().premultiply(camera.quaternion);
      other.position.sub(departure.position).applyQuaternion(delta).add(camera.position);
      other.quaternion.premultiply(delta);
    }
    uniforms.dawn.value.subVectors(other.position, camera.position).normalize();
  }
  sky.add(atmosphere(uniforms));
  terrain.add(pollen(uniforms));

  // Submit shader compilation as soon as the confirmed tap loads this
  // module. The driver can link in parallel with the first lens movement.
  for (const layer of [terrain, water, sky]) renderer.compile(layer, camera);

  function draw(time) {
    if (time === 0 || time === flightDuration) return renderer.render(input.scene, view);
    renderer.getSize(viewport);
    const aspect = viewport.x / viewport.y;
    const blend = track(camera, time, aspect);
    detailAt(time);
    const fade = smoothstep(blend, lensOnly, .87);
    if (blend <= lensOnly) return backdrop(camera, blend);
    uniforms.unproject.value.makeRotationFromQuaternion(camera.quaternion).multiply(camera.projectionMatrixInverse);
    uniforms.time.value = time;
    uniforms.air.value = smootherstep(time, 3.83, 7.25) * (1 - smootherstep(time, 27, 29.7));
    uniforms.micro.value = smootherstep(time, 6.5, 9.65) * (1 - smootherstep(time, 15, 19.8));
    uniforms.detail.value = fade;
    uniforms.cover.value = smoothstep(time, 25.11, 26.64) * (1 - smoothstep(time, 27.06, 28.32));
    uniforms.opacity.value = fade;
    uniforms.sun.value.set(.46, .865, .21).normalize();
    uniforms.zenith.value.copy(camera.position).normalize();
    sunrise(time, aspect, blend);
    const auto = renderer.autoClear;
    try {
      if (fade < 1) backdrop(camera, blend);
      renderer.autoClear = false;
      if (blend > .105) renderer.clearDepth();
      renderer.render(sky, camera);
      renderer.render(terrain, camera);
      // Avoid a second terrain pass: refract what's already on the canvas.
      if (time > 21.5 && time < 31.3) return;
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
    builder.return();
    const owned = new Set([g]);
    if (detailed) owned.add(detailed);
    for (const scene of [sky, terrain, water]) scene.traverse(node => {
      if (node.geometry) owned.add(node.geometry);
      if (node.material) owned.add(node.material);
    });
    for (const resource of owned) resource.dispose();
  }
  return { draw, dispose };
}

import * as THREE from 'three';
import { airborneMaterial } from '../contact.js';
import { signature } from './signature.js';
import { crateCenter, specialId, specialIndex, tagCenter } from './orbits.js';

const one = new THREE.Vector3(1, 1, 1);
const pose = () => ({ position: new THREE.Vector3(), orientation: new THREE.Quaternion() });

export function goldenBatches(model) {
  const clips = [];
  let skin, stems, slate;
  model.traverseVisible((mesh) => {
    if (!mesh.isInstancedMesh) return;
    if (mesh.geometry.name === 'Fruit • goldenLocal') skin = mesh;
    if (mesh.geometry.name === 'Pédoncule') stems = mesh;
    if (mesh.geometry.name === 'Prix • goldenLocal') slate = mesh;
    if (mesh.userData.clipStart != null) clips.push(mesh);
  });
  return { skin, stems, slate, clips };
}

function movingSurface(mesh, material) {
  const original = mesh.geometry, previous = mesh.material;
  // The packed transform and separation factor must never be installed
  // on the buffers shared by the original crate, its copies or its LODs.
  const geometry = original.clone();
  const lift = new THREE.InstancedBufferAttribute(new Float32Array(mesh.count), 1);
  geometry.setAttribute('packedPose', mesh.instanceMatrix.clone());
  geometry.setAttribute('releaseAmount', lift);
  return {
    lift,
    mount() { mesh.geometry = geometry; mesh.material = material; },
    restore() { mesh.geometry = original; mesh.material = previous; },
    dispose() { geometry.dispose(); },
  };
}

export function createRig(model, hero, batches) {
  const { skin, stems, slate, clips } = batches;
  const inverseHero = hero.clone().invert(), rest = model.position.clone();
  const owners = model.userData.stemOwners;
  const original = [skin, stems, ...clips].map((mesh) => ({
    mesh, matrices: mesh.instanceMatrix.array.slice(), cull: mesh.frustumCulled,
  }));
  const clipParts = [];
  for (const mesh of clips) {
    for (let index = mesh.userData.clipStart; index < mesh.count; index++) {
      const matrix = new THREE.Matrix4();
      mesh.getMatrixAt(index, matrix);
      clipParts.push({ mesh, index, matrix });
    }
  }
  const m = new THREE.Matrix4(), local = new THREE.Matrix4();
  const pos = new THREE.Vector3(), rot = new THREE.Quaternion();
  const fruit = Array.from({ length: skin.count }, (_, index) => {
    const home = pose(), size = new THREE.Vector3();
    skin.getMatrixAt(index, m);
    m.decompose(home.position, home.orientation, size);
    const start = home.position.clone().add(rest).applyQuaternion(hero);
    return { index, home, size, start, radius: size.x, ...pose(), released: 0 };
  });
  owners.forEach((owner, i) => {
    const apple = fruit[owner];
    stems.getMatrixAt(i, m);
    apple.stemIndex = i;
    apple.stem = new THREE.Matrix4().compose(apple.home.position, apple.home.orientation, one).invert().multiply(m);
  });
  const feature = signature(fruit[specialIndex], skin);
  const free = airborneMaterial(skin.material);
  const bodies = movingSurface(skin, free), stalks = movingSurface(stems, free);
  const caseFrame = new THREE.Matrix4(), inverseCase = new THREE.Matrix4(), inverseRotation = new THREE.Quaternion();
  const crateHome = crateCenter.clone().add(rest).applyQuaternion(hero);
  const slateAngle = new THREE.Quaternion();
  slate.getMatrixAt(0, m);
  m.decompose(pos, slateAngle, new THREE.Vector3());

  function mount() {
    bodies.mount();
    stalks.mount();
    model.add(feature.root);
    for (const { mesh } of original) mesh.frustumCulled = false;
  }

  function placeCase(position, orientation) {
    pos.copy(crateCenter).applyQuaternion(orientation).negate().add(position);
    caseFrame.compose(pos, orientation, one);
    inverseCase.copy(caseFrame).invert();
    inverseRotation.copy(orientation).invert();
    model.position.copy(pos).applyQuaternion(inverseHero);
    model.quaternion.multiplyQuaternions(inverseHero, orientation);
  }

  function write(tag, detail, time) {
    // One rigid transform for the paper, back plate, stem and all clips,
    // including instances sharing a draw call with the black rails.
    local.compose(tag.position, tag.orientation, one).premultiply(inverseCase);
    local.multiply(m.makeTranslation(-tagCenter.x, -tagCenter.y, -tagCenter.z));
    for (const part of clipParts) part.mesh.setMatrixAt(part.index, m.multiplyMatrices(local, part.matrix));
    for (const f of fruit) {
      pos.copy(f.position).applyMatrix4(inverseCase);
      rot.multiplyQuaternions(inverseRotation, f.orientation);
      skin.setMatrixAt(f.index, m.compose(pos, rot, f.size));
      bodies.lift.setX(f.index, f.released);
      if (f.stem) {
        stems.setMatrixAt(f.stemIndex, m.compose(pos, rot, one).multiply(f.stem));
        stalks.lift.setX(f.stemIndex, f.released);
      }
      if (f.index === specialIndex) {
        feature.root.position.copy(pos);
        feature.root.quaternion.copy(rot);
        feature.update(detail, time);
      }
    }
    bodies.lift.needsUpdate = stalks.lift.needsUpdate = true;
    for (const { mesh } of original) mesh.instanceMatrix.needsUpdate = true;
  }

  function restore() {
    feature.root.removeFromParent();
    model.position.copy(rest);
    model.quaternion.identity();
    bodies.restore();
    stalks.restore();
    for (const { mesh, matrices, cull } of original) {
      mesh.instanceMatrix.array.set(matrices);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = cull;
    }
  }

  function specialPose() {
    if (!feature.root.visible || !feature.root.parent) return null;
    skin.updateWorldMatrix(true, false);
    const matrix = new THREE.Matrix4();
    skin.getMatrixAt(specialIndex, matrix);
    return { id: specialId, matrix: matrix.premultiply(skin.matrixWorld), ornaments: feature.root };
  }

  return {
    fruit, hero, crateHome, slateAngle, caseFrame, inverseCase, mount, placeCase, write, restore, specialPose,
    ornaments: feature.root,
    dispose() {
      restore();
      bodies.dispose();
      stalks.dispose();
      free.dispose();
      feature.dispose();
    },
  };
}

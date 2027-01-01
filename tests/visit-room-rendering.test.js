import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Model, box, rounded } from '../src/features/visit/model.js';
import { makeCabinet } from '../src/features/visit/carrot/fixtures.js';
import { prepareRoomRendering, warmRoom } from '../src/features/visit/room/rendering.js';
import { Panel } from '../src/features/visit/room/visibility.js';
import { clearance } from '../src/features/visit/mobile/motion.js';
import { room } from '../src/features/visit/room/plan.js';

function cameraAt(x, y, z) {
  const camera = new THREE.PerspectiveCamera(60, 1.5, .023, 68);
  camera.position.set(x, y, z);
  camera.updateMatrixWorld();
  return camera;
}

function view(camera) {
  return new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}

function bounds(x, y, z, size = .05) {
  return new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y, z), new THREE.Vector3().setScalar(size));
}

test('only complete occlusion by solid cabinet panels can reject a batch', () => {
  const m = { material: opts => new THREE.MeshStandardMaterial(opts), paint: () => new THREE.MeshStandardMaterial() };
  const { group, panels } = makeCabinet(m, null, {
    x: 0, z: 0, yaw: 0, w: 2.5, d: 1.25, openBase: true, lowerShelf: {}, cheek: [.611, 1.063],
  });
  const panel = new Panel(group, panels[3]);
  const camera = cameraAt(0, .67, 2);
  assert.ok(panel.update(camera.position, view(camera)));
  assert.ok(panel.covers(bounds(0, .67, -3)));
  assert.ok(!panel.covers(bounds(0, .67, 0))); // in the cabinet
  assert.ok(!panel.covers(bounds(0, 1.2, -3))); // visible above
  assert.ok(!panel.covers(bounds(2.35, .67, -3, .3))); // just around the right edge
  const gap = cameraAt(0, .467, 2);
  for (const points of panels) {
    const blocker = new Panel(group, points);
    assert.ok(!blocker.update(gap.position, view(gap)) || !blocker.covers(bounds(0, .467, -3, .002)));
  }
  group.position.x = 1.5;
  group.updateMatrixWorld();
  assert.ok(panel.update(camera.position, view(camera)));
  assert.ok(!panel.covers(bounds(0, .67, -3)));
  group.visible = false;
  assert.ok(!panel.update(camera.position, view(camera)));
});

test('a column is conservative from either side, including when the eye crosses its near face', () => {
  const node = new THREE.Group();
  const panel = new Panel(node, [[0, 0, 0], [0, 3, 0], [0, 3, 0], [0, 0, 0]], .22);
  for (const side of [-1, 1]) {
    const camera = cameraAt(0, 1.6, side * 2);
    camera.lookAt(0, 1.6, 0);
    camera.updateMatrixWorld();
    assert.ok(panel.update(camera.position, view(camera)));
    assert.ok(panel.covers(bounds(0, 1.6, -side * 2)));
    assert.ok(!panel.covers(bounds(.5, 1.6, -side * 2, .2)));
    assert.ok(!panel.covers(bounds(0, 1.6, side)));
  }
  const close = cameraAt(0, 1.6, .23);
  assert.ok(!panel.update(close.position, view(close)));
});

function setup(n = 4) {
  const scene = new THREE.Scene(), corner = new THREE.Group();
  const camera = cameraAt(0, 0, 3), material = new THREE.MeshStandardMaterial();
  const renderer = { setOpaqueSort(compare) { this.compare = compare; } };
  const rackModels = Array.from({ length: n }, (_, i) => {
    const model = new Model();
    model.put(box, material, [0, .07, 0], [.12, .16, .25]);
    model.put(rounded, material, [0, .03, .13], [.19, .03, .02]);
    const crate = model.finish('crate-' + i);
    crate.position.x = (i - n / 2) * .125;
    return crate;
  });
  corner.add(...rackModels);
  scene.add(corner);
  let frames = 0;
  scene.onAfterRender = () => frames++;
  const original = scene.onAfterRender;
  const dispose = prepareRoomRendering(renderer, scene, { corner, fixtures: [], editors: [{ rackModels }] });

  function draw(override = null) {
    scene.overrideMaterial = override;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    scene.onBeforeRender(renderer, scene, camera);
    const draws = [], volume = view(camera);
    scene.traverseVisible(mesh => {
      if (mesh.isMesh && mesh.intersectsFrustum(volume)) {
        mesh.onBeforeRender(renderer, scene, camera);
        draws.push(mesh);
      }
    });
    scene.onAfterRender(renderer, scene, camera);
    return draws;
  }
  return { camera, rackModels, scene, corner, material, renderer, draw, dispose, original, frames: () => frames };
}

test('the hall resolves thin artwork from the aisle without clipping the corners or changing inspection depth', () => {
  const { camera, scene, renderer, dispose } = setup();
  const mask = new THREE.MeshBasicMaterial();
  for (const [width, height, fov] of [[1918, 886, 59], [390, 844, 96], [1280, 800, 67]]) {
    camera.position.y = 1.57;
    camera.aspect = width / height;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const projection = camera.projectionMatrix.clone(), inverse = camera.projectionMatrixInverse.clone();
    scene.onBeforeRender(renderer, scene, camera);
    const depth = metres => new THREE.Vector3(0, 0, -metres).applyMatrix4(camera.projectionMatrix).z;
    // Four 24-bit steps or more at the banana display across the citrus aisle.
    assert.ok((depth(10) - depth(10 - .0008)) * 2 ** 23 >= 4);
    const corner = new THREE.Vector3(1, 1, -1).applyMatrix4(camera.projectionMatrixInverse);
    assert.ok(corner.length() <= clearance + 1e-10);
    scene.onAfterRender(renderer, scene, camera);
    assert.equal(camera.near, .023);
    assert.ok(camera.projectionMatrix.equals(projection));
    assert.ok(camera.projectionMatrixInverse.equals(inverse));

    scene.overrideMaterial = mask;
    scene.onBeforeRender(renderer, scene, camera);
    assert.ok(camera.projectionMatrix.equals(projection));
    scene.onAfterRender(renderer, scene, camera);
    scene.overrideMaterial = null;
  }
  camera.position.y = 36;
  camera.updateMatrixWorld();
  scene.onBeforeRender(renderer, scene, camera);
  assert.ok(camera.near > 1 && camera.near < camera.position.y - room.ceiling);
  scene.onAfterRender(renderer, scene, camera);
  assert.equal(camera.near, .023);
  mask.dispose();
  dispose();
});

test('opaque shells share draws, preserve original coordinates and still cast individual shadows', () => {
  const { scene, camera, rackModels, renderer, material, draw, dispose, original, frames } = setup(32);
  const mesh = rackModels[0].children[0], all = draw();
  assert.equal(all.length, 2);
  assert.equal(all[0].count, 32);
  assert.equal(all[1].count, 32);
  assert.equal(all[0].castShadow, false);
  assert.equal(all[0].material.userData.crateMaterialId, material.id);
  assert.deepEqual(all[0].instanceMatrix.array.slice(0,16), mesh.instanceMatrix.array);
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  all[0].material.onBeforeCompile(shader, renderer);
  assert.match(shader.vertexShader, /crateViewOrigins\[int\(crateIndex\)\]/);
  assert.ok(!shader.vertexShader.includes('#include <project_vertex>'));
  assert.match(shader.fragmentShader, /if \(directLight\.visible\) \{ RE_Direct/);
  const positions = shader.uniforms.crateViewOrigins.value;
  assert.deepEqual([...positions.slice(0, 3)], [-2, 0, -3]);
  assert.deepEqual([...positions.slice(-3)], [1.875, 0, -3]);
  camera.position.z += 1;
  const upload = all[0].instanceMatrix.version;
  draw();
  assert.equal(positions[2], -4);
  assert.equal(all[0].instanceMatrix.version, upload);
  assert.equal(frames(), 2);
  const shadow = new THREE.OrthographicCamera(-3, 3, 3, -3, .1, 12);
  shadow.position.z = 4;
  shadow.updateMatrixWorld();
  scene.onBeforeRender(renderer, scene, camera);
  assert.ok(mesh.castShadow && mesh.intersectsFrustum(view(shadow)));
  scene.onAfterRender(renderer, scene, camera);
  const depth = draw(new THREE.MeshBasicMaterial());
  assert.equal(depth.length, 64);
  assert.ok(depth.includes(mesh));
  dispose();
  assert.equal(scene.onAfterRender, original);
  assert.equal(scene.children.length, 1);
  assert.equal(renderer.compare, null);
  assert.equal(mesh.intersectsFrustum, THREE.Mesh.prototype.intersectsFrustum);
});

test('visibility, moving crates, rotations and copies change the very next draw', () => {
  const { scene, rackModels, draw, dispose } = setup();
  const [first, second, third, fourth] = rackModels;
  const copy = first.clone();
  scene.add(copy);
  first.visible = false;
  second.position.x = 20;
  third.rotation.y = .7;
  const result = draw();
  assert.equal(result.length, 6);
  assert.ok(result.includes(copy.children[0]));
  assert.ok(result.includes(third.children[0]));
  const batch = result.find(mesh => mesh.geometry.attributes.crateIndex);
  assert.equal(batch.count, 1);
  assert.equal(batch.geometry.attributes.crateIndex.getX(0), 3);
  fourth.position.x = -20;
  assert.equal(draw().length, 4);
  first.visible = true;
  second.position.x = .5;
  third.rotation.y = 0;
  fourth.position.x = .75;
  assert.equal(draw().length, 4);
  assert.equal(batch.count, 4);
  assert.deepEqual([...batch.geometry.attributes.crateIndex.array], [0,1,2,3]);
  dispose();
});

test('an occluded instance reappears when its matrix, the panel or the camera changes', () => {
  const { rackModels, scene, corner, camera, renderer, dispose } = setup();
  dispose();
  const wall = new THREE.Group();
  wall.userData.opaquePanels = [[[-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0]]];
  wall.position.z = 1.5;
  corner.add(wall);
  const mesh = rackModels[0].children[0];
  const cleanup = prepareRoomRendering(renderer, scene, { corner, fixtures: [], editors: [] });
  function submitted() {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    scene.onBeforeRender(renderer, scene, camera);
    const visible = mesh.intersectsFrustum(view(camera));
    scene.onAfterRender(renderer, scene, camera);
    return visible;
  }
  assert.ok(!submitted());
  const saved = new THREE.Matrix4();
  mesh.getMatrixAt(0, saved);
  mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 0, 2).multiply(saved));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  assert.ok(submitted());
  mesh.setMatrixAt(0, saved);
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  assert.ok(!submitted());
  wall.position.x = 2;
  assert.ok(submitted());
  wall.position.x = 0;
  camera.position.z = 1;
  assert.ok(submitted());
  cleanup();
});

test('the point light guard is local to material programs and preserves existing hooks', () => {
  const source = THREE.ShaderChunk.lights_fragment_begin;
  const material = new THREE.MeshStandardMaterial();
  const setup = material.onBeforeCompile = function (shader) {
    assert.equal(this, material);
    shader.uniforms.local = { value: 74 };
  };
  const key = material.customProgramCacheKey = () => 'test-peel';
  const scene = new THREE.Scene(), corner = new THREE.Group();
  corner.add(new THREE.Mesh(box, material), new THREE.Mesh(rounded, material));
  scene.add(corner);
  const renderer = { setOpaqueSort() {} };
  const cleanup = prepareRoomRendering(renderer, scene, { corner, fixtures: [], editors: [] });
  assert.equal(material.customProgramCacheKey(), 'test-peel-local-lights');
  const shader = { uniforms: {}, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader, renderer);
  assert.equal(shader.uniforms.local.value, 74);
  const local = shader.fragmentShader;
  assert.equal(local.match(/if \(directLight\.visible\)/g)?.length, 1);
  const index = local.indexOf('if (directLight.visible)');
  assert.ok(index > local.indexOf('getPointLightInfo(') && index < local.indexOf('getSpotLightInfo('));
  assert.equal(THREE.ShaderChunk.lights_fragment_begin, source);
  cleanup();
  assert.equal(material.onBeforeCompile, setup);
  assert.equal(material.customProgramCacheKey, key);
});

test('warming the driver preserves the viewport, draw ranges and LOD history even on failure', () => {
  const scene = new THREE.Scene(), lod = new THREE.LOD();
  const photo = new THREE.Texture();
  const close = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: photo, bumpMap: photo }));
  close.geometry.userData.detailOffsets = [0, 12, 24];
  close.geometry.setDrawRange(0, 12);
  const far = new THREE.Group();
  lod.addLevel(close, 0);
  lod.addLevel(far, 2, .1);
  far.visible = false;
  scene.add(lod);
  const viewport = new THREE.Vector4(4, 2, 1512, 982), active = viewport.clone();
  const room = { bounds: { left: -16, right: 18, front: 22, back: -5 }, center: { x: 1, z: 8.5 }, ceiling: 3.34 };
  for (const failure of [false, true]) {
    let calls = 0, clears = 0;
    const renderer = {
      shadowMap: { needsUpdate: false },
      getViewport: target => target.copy(active),
      setViewport(x, y, w, h) { if (x.isVector4) active.copy(x); else active.set(x, y, w, h); },
      clear() { clears++; },
      render(world, camera) {
        calls++;
        assert.equal(world, scene);
        assert.ok(camera.position.y > room.ceiling);
        assert.deepEqual(active.toArray(), [0, 0, 1, 1]);
        assert.ok(!close.visible && far.visible && !lod.autoUpdate);
        assert.ok(close.material.map.isDataTexture);
        assert.equal(close.material.map, close.material.bumpMap);
        close.geometry.setDrawRange(24, 6);
        if (failure) throw new Error('aborted');
      },
    };
    if (failure) assert.throws(() => warmRoom(renderer, scene, room), /aborted/);
    else warmRoom(renderer, scene, room);
    assert.equal(calls, 1);
    assert.equal(clears, 1);
    assert.ok(active.equals(viewport));
    assert.ok(close.visible && !far.visible && lod.autoUpdate);
    assert.equal(close.material.map, photo);
    assert.equal(close.material.bumpMap, photo);
    assert.equal(lod.getCurrentLevel(), 0);
    assert.deepEqual(close.geometry.drawRange, { start: 0, count: 12 });
    assert.equal(renderer.shadowMap.needsUpdate, true);
  }
});

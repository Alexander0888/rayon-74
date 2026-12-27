import * as THREE from 'three';

// The December sun uses a static PCF map for the whole department.
// Save just the texels under the selected model, refresh them without it,
// then put the original depth back before drawing the isolated subject.
export function renderWithoutShadow(renderer, scene, camera, source) {
  const sun = scene.children.find((node) => node.isDirectionalLight && node.castShadow);
  const shadow = sun?.shadow;
  const map = shadow?.map;
  if (!map?.depthTexture || renderer.shadowMap.type !== THREE.PCFShadowMap) {
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    return false;
  }

  const area = new THREE.Box3().setFromObject(source).applyMatrix4(shadow.matrix);
  const texels = new THREE.Vector2(map.width, map.height);
  const region = new THREE.Box2(new THREE.Vector2().copy(area.min).multiply(texels).floor(),
    new THREE.Vector2().copy(area.max).multiply(texels).ceil()).expandByScalar(4);
  region.intersect(new THREE.Box2(new THREE.Vector2(), texels));
  const { x, y } = region.min;
  const { x: w, y: h } = region.getSize(new THREE.Vector2());
  if (!w || !h) {
    renderer.render(scene, camera);
    return true;
  }

  const saved = new THREE.WebGLRenderTarget(w, h, {
    format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(w, h, map.depthTexture.type),
  });
  const crop = shadow.camera.clone();
  crop.setViewOffset(map.width, map.height, x, map.height - y - h, w, h);
  const volume = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(crop.projectionMatrix, crop.matrixWorldInverse),
  );
  const scissor = map.scissor.clone(), test = map.scissorTest, skipped = [];
  renderer.initRenderTarget(saved);
  renderer.copyTextureToTexture(map.depthTexture, saved.depthTexture, region);
  try {
    map.scissor.set(x, y, w, h);
    map.scissorTest = true;
    scene.traverse((node) => {
      if (!node.isMesh || !node.castShadow) return;
      // The tree's moving ornaments normally bypass frustum culling.
      // Use their current bounds for this one frozen instant only.
      if (node.isInstancedMesh && !node.frustumCulled) node.computeBoundingSphere();
      if (!node.intersectsFrustum(volume)) {
        skipped.push(node);
        node.castShadow = false;
      }
    });
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  } finally {
    for (const node of skipped) node.castShadow = true;
    map.scissor.copy(scissor);
    map.scissorTest = test;
    renderer.copyTextureToTexture(saved.depthTexture, map.depthTexture, null, region.min);
    saved.dispose();
  }
  return true;
}

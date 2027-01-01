import { batchKitchen } from './takeAway/kitchen/batches.js';
import { DataTexture, PerspectiveCamera, Vector4 } from 'three';
import { createCrateBatches } from './crateBatches.js';
import { roomVisibility } from './visibility.js';
import { skipDarkLights } from './localLights.js';
import { clearance } from '../mobile/motion.js';
import { room } from './plan.js';

// Depth resolution degrades with distance squared. Fit the *corners* of
// the near plane inside the visitor's clearance, even in landscape. The
// map and high flyovers can use the empty space above the ceiling too.
function roomNear(camera) {
  const m = camera.projectionMatrix.elements;
  const corner = Math.hypot(1, 1 / m[0], 1 / m[5]);
  const radius = Math.max(clearance, (camera.position.y - room.ceiling) * .5);
  return radius / corner;
}

// Install after restoring the layout. Both the interactive camera and the
// benchmark (including its auxiliary views) use this same scene.
export function prepareRoomRendering(renderer, scene, department) {
  scene.updateMatrixWorld(true);
  const batches = createCrateBatches(scene, renderer, department.editors);
  const restoreKitchen = batchKitchen(department.fixtures);
  const visibility = roomVisibility(department, batches);
  const restoreLights = skipDarkLights(scene);
  const before = scene.onBeforeRender, after = scene.onAfterRender;
  let previousNear;
  scene.onBeforeRender = function (renderer, world, camera, target) {
    before.call(this, renderer, world, camera, target);
    // Only the hall colour pass. Picking, macro cameras and the depth
    // mask used for inspection transitions share the original projection.
    if (!world.overrideMaterial && camera.isPerspectiveCamera && !camera.isArrayCamera) {
      const near = roomNear(camera);
      if (near > camera.near && near < camera.far) {
        previousNear = camera.near;
        camera.near = near;
        camera.updateProjectionMatrix();
      }
    }
    visibility.begin(camera, world.overrideMaterial);
  };
  scene.onAfterRender = function (renderer, world, camera) {
    visibility.end();
    if (previousNear !== undefined) {
      camera.near = previousNear;
      camera.updateProjectionMatrix();
      previousNear = undefined;
    }
    after.apply(this, arguments);
  };
  return () => {
    scene.onBeforeRender = before;
    scene.onAfterRender = after;
    restoreLights();
    visibility.dispose();
    restoreKitchen();
    batches.dispose();
  };
}

// Linking a program doesn't necessarily prepare the driver's first draw.
// Exercise the distant displays once on the actual MSAA framebuffer,
// before the tour is visible. Never move the visitor's camera or prime
// hysteresis with the view from above.
export function warmRoom(renderer, scene, { bounds, center, ceiling }) {
  const view = new PerspectiveCamera(90, 1, .023, 68);
  const span = Math.max(bounds.right - bounds.left, bounds.front - bounds.back);
  view.position.set(center.x, ceiling + span * .6, center.z);
  view.up.set(0, 0, -1);
  view.lookAt(center.x, 0, center.z);
  const viewport = renderer.getViewport(new Vector4());
  const restore = [];
  // Keep the shader variants, but don't upload every distant photograph
  // to GPU memory just to exercise a pipeline that draws one pixel.
  const blank = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  blank.needsUpdate = true;
  const seen = new Set();
  const maps = ['map', 'emissiveMap', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap'];
  try {
    scene.traverse(node => {
      const material = node.material;
      if (material?.isMeshStandardMaterial && !seen.has(material)) {
        seen.add(material);
        for (const key of maps) {
          const map = material[key];
          if (!map || map.channel !== 0 || map.isRenderTargetTexture || map.isVideoTexture) continue;
          material[key] = blank;
          restore.push(() => { material[key] = map; });
        }
      }
      if (node.isLOD && node.autoUpdate) {
        const levels = node.levels;
        const visible = levels.map(level => level.object.visible);
        node.autoUpdate = false;
        levels.forEach(({ object }, i) => { object.visible = i === levels.length - 1; });
        restore.push(() => {
          node.autoUpdate = true;
          levels.forEach(({ object }, i) => { object.visible = visible[i]; });
        });
      }
      // Olive and herb meshes select their index range in onBeforeRender.
      const geometry = node.geometry;
      if (geometry?.userData.detailOffsets) {
        const { start, count } = geometry.drawRange;
        restore.push(() => geometry.setDrawRange(start, count));
      }
    });
    renderer.setViewport(0, 0, 1, 1);
    renderer.render(scene, view);
  } finally {
    for (const reset of restore) reset();
    blank.dispose();
    renderer.setViewport(viewport);
    renderer.clear();
    renderer.shadowMap.needsUpdate = true;
  }
}

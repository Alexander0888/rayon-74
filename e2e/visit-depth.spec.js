import { expect, test } from '@playwright/test';

// Keep the eye, lighting, texture coordinates and LOD fixed. Moving only
// the far plane changes depth rounding, exposing surfaces that would swap
// during a walk. All five planes are well beyond the far wall.
function compareDepth() {
  const { renderer, scene, camera } = window.hall;
  const view = camera.clone();
  const width = 1280, height = 720;
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const gl = renderer.getContext();
  view.aspect = width / height;
  view.fov = 59;
  const shots = [
    ['bananas across citrus', [10.27, 1.63, 5.62], [9.596, 1.15, 12.32]],
    ['bananas from the side', [14.3, 1.71, 5.8], [9.596, 1.15, 12.32]],
    ['oak trim behind juice case', [1.94, 1.57, 2.218], [1.606, 1.48, 2.35]],
    ['dairy sign', [7.87, 1.66, 15.15], [-4.195, 2.717, .942]],
    ['coffee machine', [2.42, 1.67, 10.48], [18.084, 1.91, 10.41]],
    ['underside of the Take Away light', [5.09, 1.147, 16.313], [5.3354, 1.339, 16.8382]],
  ];
  return shots.map(([name, eye, target]) => {
    view.position.set(...eye);
    view.lookAt(...target);
    const frames = [113, 109, 105, 101, 97].map(far => {
      view.far = far;
      view.updateProjectionMatrix();
      renderer.render(scene, view);
      const pixels = new Uint8Array(160 * 80 * 4);
      gl.readPixels(width / 2 - 80, height / 2 - 40, 160, 80, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels;
    });
    let changed = 0, yellow = 0;
    const first = frames[0];
    for (let i = 0; i < first.length; i += 4) {
      // Only the part above the bunches counts towards the printed panel.
      if (i >= first.length / 2 && first[i] > 155 && first[i + 1] > 130 && first[i + 2] < 80) yellow++;
      for (let channel = i; channel < i + 3; channel++) {
        const values = frames.map(frame => frame[channel]);
        if (Math.max(...values) - Math.min(...values) >= 50) {
          changed++;
          break;
        }
      }
    }
    return { name, changed, yellow };
  });
}

test('distant artwork and close trim stay stable as depth rounding changes', async ({ page }) => {
  await page.addInitScript(() => {
    const inspector = window.__THREE_DEVTOOLS__ ??= new EventTarget();
    inspector.addEventListener('observe', ({ detail: scene }) => {
      if (!scene.isScene) return;
      const previous = scene.onAfterRender;
      scene.onAfterRender = function (renderer, world, camera) {
        previous.apply(this, arguments);
        if (scene.getObjectByName('Rayon 74 • Décembre')) window.hall = { renderer, scene, camera };
      };
    });
  });
  await page.goto('/#/visit/decembre');
  await expect(page.locator('.noel-canvas')).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
  const results = await page.evaluate(compareDepth);
  for (const { name, changed, yellow } of results) {
    // Allow isolated seam and MSAA samples, never a disappearing face.
    expect.soft(changed, name).toBeLessThan(25);
    if (name.startsWith('bananas')) expect.soft(yellow, name).toBeGreaterThan(80);
  }
});

import { expect, test } from '@playwright/test';
import { specialIndex } from '../src/features/visit/room/verger/galaxy/orbits.js';

// Inspect the actual transforms handed to Three.js. No target or test
// control needs to be exposed in the production tour.
function observePlanet(id) {
  const devtools = window.__THREE_DEVTOOLS__ = new EventTarget();
  const probe = window.planetProbe = { frames: 0, roomFrames: 0 };
  devtools.addEventListener('observe', ({ detail: scene }) => {
    if (!scene.isScene) return;
    scene.onAfterRender = (renderer, world, camera) => {
      probe.frames++;
      const crate = scene.getObjectByName('blush-16');
      if (!crate) return;
      function project(point) {
        const p = point.project(camera), box = renderer.domElement.getBoundingClientRect();
        return [box.x + box.width * (1 + p.x) / 2, box.y + box.height * (1 - p.y) / 2];
      }
      function position(mesh, index) {
        const matrix = mesh.matrix.clone();
        mesh.getMatrixAt(index, matrix);
        return mesh.position.clone().setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld);
      }
      if (scene.children.some((node) => node.name === 'Rayon 74 • Décembre')) {
        const sign = crate.children.find((mesh) => mesh.geometry?.name === 'Prix • goldenLocal');
        probe.apple = probe.leaf = null;
        probe.roomFrames++;
        probe.eye = camera.matrixWorld.toArray();
        probe.sign = () => project(position(sign, 0));
        return;
      }
      let skin;
      crate.traverseVisible((mesh) => { if (mesh.geometry?.name === 'Fruit • goldenLocal') skin = mesh; });
      if (!skin) return;
      probe.apple = (index = id) => project(position(skin, index));
      const leaf = crate.getObjectByName('Feuille de Golden');
      if (!leaf) return;
      probe.leaf = () => {
        const vertices = leaf.geometry.attributes.position;
        return project(leaf.position.clone().fromBufferAttribute(vertices, Math.floor(vertices.count / 2))
          .applyMatrix4(leaf.matrixWorld));
      };
      probe.pose = () => ({
        mesh: skin.uuid, instances: Array.from(skin.instanceMatrix.array), world: skin.matrixWorld.toArray(),
        leaf: leaf.matrixWorld.toArray(), drop: crate.getObjectByName('Goutte de rosée').matrixWorld.toArray(),
        eye: camera.matrixWorld.toArray(), lens: camera.projectionMatrix.toArray(),
      });
    };
  });
}

test('Golden planet respects occlusion, restores the paused orbit and offers stills before flight', async ({ page }, info) => {
  test.setTimeout(150_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(observePlanet, specialIndex);
  await page.goto('/');
  const webgl = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  });
  test.skip(!webgl, 'WebGL 2 is required for the tour');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/visit/decembre?vue=pommesJaunesEtVertes');
  const tools = page.locator('.focus-tools');
  const button = (name) => tools.getByRole('button', { name, exact: true });
  const tap = ([x, y]) => info.project.use.hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const apple = (id) => page.evaluate((i) => window.planetProbe.apple(i), id);
  const pose = () => page.evaluate(() => window.planetProbe.pose());
  const orbit = () => expect(tools).toHaveAttribute('data-galaxy', 'orbit');
  const nextFrame = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.waitForSelector('.noel-canvas[data-ready=true]', { timeout: 90_000 });
  await tap(await page.evaluate(() => window.planetProbe.sign()));
  await page.waitForSelector('.noel-page[data-focus=inspect]');
  await page.waitForFunction(() => Boolean(window.planetProbe.apple));
  await tap(await apple());
  await orbit();
  await page.waitForFunction(() => Boolean(window.planetProbe.leaf));
  await tap(await apple(0));
  await orbit();
  if (info.project.name === 'desktop') {
    // Release before the browser delivers gotpointercapture. Chromium
    // can skip lostpointercapture entirely in this case.
    await page.evaluate(() => document.addEventListener('pointerdown', (event) => {
      event.target.releasePointerCapture(event.pointerId);
    }, { once: true }));
    await tap(await apple());
    await orbit();
    // Drag from the apple itself. In this view #3 covers the centre
    // of #49. Even a deliberate click there must leave the orbit intact.
    const [x, y] = await apple();
    const { height } = await page.locator('.noel-canvas').boundingBox();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - .468 * height, y - .117 * height, { steps: 3 });
    await page.mouse.up();
    await nextFrame();
    await orbit();
    const [a, b] = await apple(), [c, d] = await apple(3);
    expect(Math.hypot(a - c, b - d)).toBeLessThan(10);
    await tap([a, b]);
    await orbit();
    await button('Retrouver l’angle de départ').click();
  }
  await button('Agrandir l’objet').click();
  await nextFrame();
  const before = await pose();
  await tap(await page.evaluate(() => window.planetProbe.leaf()));
  await expect(tools).toHaveAttribute('data-planet', 'stills', { timeout: 20_000 });
  await expect(button('Rassembler')).toHaveCount(0);
  await expect(button('Vue suivante')).toContainText('1/5');
  await button('Vue suivante').click();
  await expect(button('Vue suivante')).toContainText('2/5');
  await button('Couper le son').click();
  await button('Lancer le vol').click();
  await expect(tools).toHaveAttribute('data-planet', 'flight');
  await button('Mettre en pause').click();
  await expect(button('Reprendre le mouvement')).toBeVisible();
  await nextFrame();
  const frames = await page.evaluate(() => window.planetProbe.frames);
  await nextFrame();
  expect(await page.evaluate(() => window.planetProbe.frames)).toBe(frames);
  await page.keyboard.press('Escape');
  await orbit();
  await nextFrame();
  expect(await pose()).toEqual(before);
  await expect(button('Reprendre le mouvement')).toBeVisible();
  await expect(button('Activer le son')).toHaveAttribute('aria-pressed', 'false');
  await tap(await apple());
  await expect(tools).toHaveAttribute('data-planet', 'stills');
  await button('Retour à la galaxie').click();
  await orbit();
  await button('Rassembler').click();
  await expect(tools).not.toHaveAttribute('data-galaxy');
  await button('Fermer l’inspection').click();
  await expect(tools).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('December links and history wait for Golden to close and apply only the last requested view', async ({ page }, info) => {
  test.setTimeout(150_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(observePlanet, specialIndex);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const link = (id) => '/#/visit/decembre?vue=' + id;
  const golden = 'pommesJaunesEtVertes';
  await page.goto(link(golden));
  const canvas = page.locator('.noel-canvas[data-ready=true]');
  await expect(canvas).toBeVisible({ timeout: 90_000 });
  const original = await canvas.elementHandle();
  const views = page.locator('.room-views select');
  const tools = page.locator('.focus-tools');
  const button = (name) => tools.getByRole('button', { name, exact: true });
  const tap = ([x, y]) => info.project.use.hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const room = () => page.evaluate(() => window.planetProbe.eye);
  await page.waitForFunction(() => Boolean(window.planetProbe.sign));
  const initial = await room();
  const returnToGolden = async () => {
    const frame = await page.evaluate(() => window.planetProbe.roomFrames);
    await views.selectOption(golden);
    await page.waitForFunction((frame) => window.planetProbe.roomFrames > frame, frame);
    expect(await room()).toEqual(initial);
  };
  const inspect = async () => {
    await tap(await page.evaluate(() => window.planetProbe.sign()));
    await expect(page.locator('.noel-page')).toHaveAttribute('data-focus', 'inspect');
    await page.waitForFunction(() => Boolean(window.planetProbe.apple));
  };
  const closeAt = async (id) => {
    await button('Fermer l’inspection').click();
    await expect(tools).toHaveCount(0);
    if (info.project.use.hasTouch) {
      await expect(page.getByRole('button',{name:'Vol',exact:true})).toHaveAttribute('aria-pressed','true');
      await expect(views).toHaveCount(0);
      await page.getByRole('button',{name:'Vue libre',exact:true}).tap();
    }
    await expect(views).toHaveValue(id);
    expect(await room()).not.toEqual(initial);
    expect(await original.evaluate((el) => el === document.querySelector('.noel-canvas[data-ready=true]'))).toBe(true);
  };

  await inspect();
  await page.goto(link('door'));
  await page.goto(link('clementines'));
  await page.goBack();
  await expect(page).toHaveURL(/vue=door$/);
  await expect(views).toHaveValue(golden);
  await closeAt('door');

  // Selecting a view manually does not rewrite the address. Returning to
  // the same URL with Back must still apply it after the inspection.
  await returnToGolden();
  await inspect();
  await tap(await page.evaluate(() => window.planetProbe.apple()));
  await expect(tools).toHaveAttribute('data-galaxy', 'orbit');
  await page.goForward();
  await expect(page).toHaveURL(/vue=clementines$/);
  await page.goBack();
  await expect(page).toHaveURL(/vue=door$/);
  await expect(tools).toHaveAttribute('data-galaxy', 'orbit');
  await closeAt('door');

  await returnToGolden();
  await inspect();
  await tap(await page.evaluate(() => window.planetProbe.apple()));
  await expect(tools).toHaveAttribute('data-galaxy', 'orbit');
  // The orbit controls mount before the first frame with the leaf.
  await page.waitForFunction(() => Boolean(window.planetProbe.leaf));
  await tap(await page.evaluate(() => window.planetProbe.leaf()));
  await expect(tools).toHaveAttribute('data-planet', 'stills', { timeout: 20_000 });
  await button('Lancer le vol').click();
  await page.goForward();
  await expect(page).toHaveURL(/vue=clementines$/);
  await expect(tools).toHaveAttribute('data-planet', 'flight');
  await button('Retour à la galaxie').click();
  await expect(tools).toHaveAttribute('data-galaxy', 'orbit');
  await expect(views).toHaveValue(golden);
  await closeAt('clementines');
  expect(errors).toEqual([]);
});

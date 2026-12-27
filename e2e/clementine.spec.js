import { test, expect } from '@playwright/test';
import { specimen } from '../src/features/visit/room/clementines/specimen.js';
import { noOverflow } from './helpers.js';

// Project the real entry surfaces and read rendered poses, without
// introducing an inspection shortcut or a production test interface.
function observeFruit({ id, crate }) {
  const observer = window.__THREE_DEVTOOLS__ = new EventTarget();
  const probe = window.citrus = { room: 0, closeups: 0 };
  observer.addEventListener('observe', ({ detail: scene }) => {
    if (!scene.isScene) return;
    scene.onAfterRender = (renderer, world, camera) => {
      function project(p) {
        p.project(camera);
        const b = renderer.domElement.getBoundingClientRect();
        return [b.left + b.width * (.5 + .5 * p.x), b.top + b.height * (.5 - .5 * p.y)];
      }
      const stock = scene.getObjectByName(crate);
      if (stock) {
        probe.room++;
        probe.renderer = renderer;
        probe.home = () => ({
          camera: camera.matrixWorld.toArray(), projection: camera.projectionMatrix.toArray(),
          crate: stock.matrixWorld.toArray(), layout: localStorage.getItem('rayon74.visit-layout.december-2026'),
        });
        probe.aim = which => {
          let point;
          stock.traverseVisible(mesh => mesh.userData.parts?.forEach((owner, i) => {
            const skin = which === 'peel';
            if (skin ? owner !== id + '/peel'
              : !owner?.startsWith(id + '/leaf/' + which + '/')) return;
            const m = mesh.matrix.clone(), v = mesh.position.clone().setScalar(0);
            mesh.getMatrixAt(i, m);
            const pos = mesh.geometry.attributes.position;
            if (!skin) v.fromBufferAttribute(pos, Math.floor(pos.count / 2));
            point = project(v.applyMatrix4(m).applyMatrix4(mesh.matrixWorld));
          }));
          return point;
        };
        probe.other = name => {
          const source = scene.getObjectByName(name);
          if (name === 'charrette') {
            return project(source.localToWorld(source.position.clone().set(.498, .398, .469)));
          }
          const sign = source.children.find(m => m.geometry?.name === 'Prix • goldenLocal');
          const matrix = sign.matrix.clone();
          sign.getMatrixAt(0, matrix);
          return project(sign.position.clone().setFromMatrixPosition(matrix).applyMatrix4(sign.matrixWorld));
        };
        return;
      }
      probe.sameRenderer = renderer === probe.renderer;
      const fruit = scene.getObjectByName(id);
      const detail = fruit?.getObjectByName('Clémentine de Calabre');
      if (!detail?.visible) return;
      probe.closeups++;
      probe.pose = () => {
        const drop = detail.getObjectByName('Goutte de Calabre');
        return {
          model: detail.matrixWorld.toArray(), lens: camera.projectionMatrix.toArray(),
          drop: project(drop.position.clone().fromBufferAttribute(drop.geometry.attributes.position, 0)
            .applyMatrix4(drop.matrixWorld)),
          leaves: detail.getObjectsByProperty('isMesh', true).filter(m => m.name.startsWith('Feuille de Calabre')).length,
        };
      };
    };
  });
}

test('Calabrian leaves require a visible tap and return to a single unchanged tour', async ({ page }, info) => {
  test.setTimeout(155_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.addInitScript(observeFruit, { id: specimen.id, crate: specimen.crate });
  await page.goto('/');
  const webgl = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  });
  test.skip(!webgl, 'The December scene requires WebGL 2');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/visit/decembre?vue=rameaux');
  const root = page.locator('.noel-page');
  const canvas = page.locator('.noel-canvas[data-ready=true]');
  const tools = page.locator('.focus-tools');
  const tap = ([x, y]) => info.project.use.hasTouch
    ? page.touchscreen.tap(Math.round(x), Math.round(y)) : page.mouse.click(x, y);
  const aim = id => page.evaluate(i => window.citrus.aim(i), id);
  const home = () => page.evaluate(() => window.citrus.home());
  const pose = () => page.evaluate(() => window.citrus.pose());
  const button = name => tools.getByRole('button', { name, exact: true });
  const close = async () => {
    await button('Fermer l’inspection').click();
    await expect(tools).toHaveCount(0, { timeout: 15000 });
  };
  async function inspect(i) {
    const frames = await page.evaluate(() => window.citrus.closeups);
    await tap(await aim(i));
    await expect(root).toHaveAttribute('data-focus', 'inspect', { timeout: 18000 });
    await page.waitForFunction(n => window.citrus.closeups > n, frames);
    await expect(tools).toHaveAttribute('data-fruit', 'true');
    await expect(tools).not.toHaveAttribute('data-cart');
    await expect(tools.locator('.focus-name')).toHaveText('Clémentine de Calabre');
    await expect(tools.locator('.focus-hint, .rim-control, .focus-gather')).toHaveCount(0);
    expect(await page.evaluate(() => window.citrus.sameRenderer)).toBe(true);
    expect((await pose()).leaves).toBe(3);
  }
  await expect(canvas).toBeVisible({ timeout: 90000 });
  const initial = await home();
  await tap(await aim('peel'));
  await expect(tools).toHaveCount(0);
  const desktop = info.project.name === 'desktop';
  if (desktop) {
    const [x, y] = await aim(0);
    for (const type of ['capture', 'pointercancel', 'second', 'wheel']) {
      await page.evaluate(type => document.addEventListener('pointerdown', e => {
        if (type === 'capture') e.target.releasePointerCapture(e.pointerId);
        if (type === 'second') document.body.dispatchEvent(new PointerEvent('pointerdown',
          { pointerId: e.pointerId + 1, pointerType: 'touch', bubbles: true }));
        if (type === 'wheel') document.body.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
        if (type === 'pointercancel') e.target.dispatchEvent(new PointerEvent('pointercancel',
          { pointerId: e.pointerId, bubbles: true }));
      }, { once: true }), type);
      await tap([x, y]);
      await expect(tools).toHaveCount(0);
    }
  }
  await inspect(0);
  await noOverflow(page);
  await button('Couper le son').click();
  const before = await pose();
  const frozen = await page.evaluate(() => window.citrus.room);
  await button('Agrandir l’objet').click();
  await expect.poll(async () => (await pose()).lens).not.toEqual(before.lens);
  await canvas.press('ArrowLeft');
  await expect.poll(async () => (await pose()).model).not.toEqual(before.model);
  await button('Retrouver l’angle de départ').click();
  await expect.poll(pose).toEqual(before);
  expect(await page.evaluate(() => window.citrus.room)).toBe(frozen);
  await close();
  expect(await home()).toEqual(initial);
  await inspect(1);
  await expect(button('Activer le son')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Escape');
  await expect(tools).toHaveCount(0);
  expect(await home()).toEqual(initial);
  await inspect(2);
  // Keep the last link, without rebuilding the tour or the fruit.
  await page.evaluate(() => { location.hash = '#/visit/decembre?vue=mandarinesTacle'; });
  await expect(page).toHaveURL(/mandarinesTacle$/);
  await page.evaluate(() => { location.hash = '#/visit/decembre?vue=pommesJaunesEtVertes'; });
  await expect(page).toHaveURL(/pommesJaunesEtVertes$/);
  await expect(tools).toHaveAttribute('data-fruit', 'true');
  await close();
  await expect(page.locator('.room-views select')).toHaveValue('pommesJaunesEtVertes');
  if (desktop) {
    for (const id of ['blush-16', 'charrette']) {
      if (id === 'charrette') {
        const frames = await page.evaluate(() => window.citrus.room);
        await page.locator('.room-views select').selectOption('exotiques');
        await page.waitForFunction(n => window.citrus.room > n, frames);
      }
      await tap(await page.evaluate(id => window.citrus.other(id), id));
      await expect(root).toHaveAttribute('data-focus', 'inspect', { timeout: 20000 });
      await expect(tools).not.toHaveAttribute('data-fruit');
      expect(await page.evaluate(() => window.citrus.sameRenderer)).toBe(true);
      await close();
    }
  }
  expect(errors).toEqual([]);
});

import { expect, test } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { summarize } from '../src/features/visit/benchmark/metrics.js';

// Measure the normal tour, including its HUD and OrbitControls. There is
// no test mode, scripted flight or forced animation loop in the client.
const views = [
  'exotiques', 'clementines', 'basClementines', 'corbeilles', 'clementinesEtAgrumes',
  'rouesCharrette', 'rameaux', 'ramboutans', 'cart', 'apples',
];

function observeTour() {
  const devtools = window.__THREE_DEVTOOLS__ = new EventTarget();
  const probe = window.tourFrames = { count: 0 };
  devtools.addEventListener('observe', ({ detail: scene }) => {
    if (!scene.isScene) return;
    const previous = scene.onAfterRender;
    let room;
    scene.onAfterRender = function (renderer, world, camera, target) {
      previous.apply(this, arguments);
      room ??= Boolean(world.getObjectByName('Rayon 74 • Décembre'));
      if (!room || target) return;
      const { calls, triangles } = renderer.info.render;
      const { x, z } = camera.position;
      probe.count++;
      probe.current = { at: performance.now(), calls, triangles, x, z };
      probe.samples?.push(probe.current);
    };
  });
  document.addEventListener('pointerdown', event => {
    if (event.target.tagName === 'CANVAS') {
      const { clientX, clientY, pointerId } = event;
      probe.pointer = { clientX, clientY, pointerId };
    }
  }, true);
}

async function sweep() {
  const canvas = document.querySelector('canvas.noel-canvas');
  const probe = window.tourFrames;
  const next = () => new Promise(resolve => requestAnimationFrame(resolve));
  const { pointerId, clientX, clientY } = probe.pointer;
  function move(offset) {
    canvas.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true, buttons: 1, pointerType: 'mouse', isPrimary: true,
      pointerId, clientX: clientX + offset, clientY,
    }));
  }

  const extent = canvas.clientHeight * .135 / (2 * Math.PI);
  for (let i = 1; i <= 24; i++) {
    move(-extent * i / 24);
    await next();
  }
  probe.samples = [];
  const start = performance.now();
  for (let t = 0; t < 3200; t = performance.now() - start) {
    move(extent * (2 * t / 3200 - 1));
    await next();
  }
  const samples = probe.samples;
  probe.samples = null;
  // A subpixel move changes the camera, but can be too small to trigger
  // the built-in OrbitControls change event on its own.
  move(0);
  await next();
  const old = probe.current;
  move(.03);
  await next();
  const moved = old.x !== probe.current.x || old.z !== probe.current.z;
  move(0);
  await next();
  return { samples, moved, buffer: [canvas.width, canvas.height] };
}

test('December FPS during real camera drags at the stalls', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop' || !process.env.RAYON_HOTSPOTS);
  test.setTimeout(180_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
  await page.addInitScript(observeTour);
  await page.goto('/#/visit/decembre?vue=exotiques');
  const canvas = page.locator('canvas.noel-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
  await page.getByRole('button', { name: 'Plein écran', exact: true }).click();
  await expect(page.locator('.noel-page')).toHaveAttribute('data-fullscreen', /native|viewport/);
  const spot = page.getByRole('combobox', { name: 'Se placer dans le rayon' });
  const results = [];
  for (const id of views) {
    await spot.selectOption(id);
    await page.waitForTimeout(450);
    const rect = await canvas.boundingBox();
    await page.mouse.move(rect.x + rect.width * .54, rect.y + rect.height * .37);
    await page.mouse.down();
    const { samples, moved, buffer } = await page.evaluate(sweep);
    await page.mouse.up();
    expect(moved, id).toBe(true);
    expect(samples.length, id).toBeGreaterThan(2);
    const frames = samples.slice(1).map(({ at, calls, triangles }, i) => ({
      t: (at - samples[0].at) / 1000, ms: at - samples[i].at, calls, triangles,
    }));
    results.push({ id, buffer, ...summarize(frames) });
  }
  await page.waitForTimeout(300);
  const count = await page.evaluate(() => window.tourFrames.count);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.tourFrames.count)).toEqual(count);
  expect(errors).toEqual([]);
  console.table(results.map(({ id, fps, p95, peak, calls, triangles }) =>
    ({ id, fps, p95, peak, calls: calls.median, triangles: triangles.median })));
  const dir = process.env.RAYON_BENCHMARK_QA;
  if (dir) await writeFile(join(dir, 'hotspots.json'), JSON.stringify(results, null, 2));
});

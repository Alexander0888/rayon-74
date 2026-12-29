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
      probe.part = (name,ratio=.5) => {
        const m=detail.getObjectByName(name);
        const points=m.geometry.attributes.position;
        return project(m.position.clone().fromBufferAttribute(points,Math.floor((points.count-1)*ratio))
          .applyMatrix4(m.matrixWorld));
      };
      probe.stage = () => {
        const strip=detail.getObjectByName('Clémentine · spirale');
        if(!strip) return null;
        const ten = strip.children.filter(m=>m.name.startsWith('Calabre / '));
        const wires = strip.getObjectByName('Filaments en tension');
        return {
          progress:strip.userData.progress, segments:ten.map(m=>m.matrix.toArray()),
          core:Boolean(strip.getObjectByName('Columelle')),
          beads:detail.getObjectByName('Écorce de Calabre').material.uniforms.beads.value.map(v=>v.toArray()),
          flex:detail.getObjectByName('Couronne de Calabre').matrix.toArray(),
          bonds:Array.from(wires.geometry.attributes.position.array.slice(0,72)),
          fibres:ten.map(m=>m.morphTargetInfluences),
        };
      };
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
  } else if (info.project.use.hasTouch) {
    // In flight, a single CSS pixel straddles the folded edge of leaf 0.
    // Its centre misses with a mouse, but a touch on that pixel hits the leaf.
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/#/visit/decembre?vue=clementines');
    await expect(page.getByRole('button', { name: 'Vol', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.touch-stick')).toHaveCount(1);
    await expect(page.locator('[data-stick="move"]')).toBeVisible();
    await page.waitForFunction(() => window.citrus.aim?.(0) != null);
    const [x, y] = (await aim(0)).map(Math.round);
    const edge = [x - 4, y + 3];
    await page.mouse.click(...edge);
    await expect(tools).toHaveCount(0);
    await tap(edge);
    await expect(tools).toHaveAttribute('data-fruit', 'true');
    await expect(page.locator('.touch-stick')).toHaveCount(0);
    await expect(root).toHaveAttribute('data-focus', 'inspect', { timeout: 18000 });
    await close();
    await expect(page.locator('.touch-stick')).toHaveCount(1);
    await expect(page.locator('[data-stick="move"]')).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('peel by the wet cheek, inspect eight reduced-motion poses and gather in mid-air', async ({page},info) => {
  test.setTimeout(135_000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
  await page.addInitScript(observeFruit,{ id:specimen.id,crate:specimen.crate });
  await page.goto('/');
  const canDraw=await page.evaluate(()=>{
    const gl=document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  });
  test.skip(!canDraw,'The December scene requires WebGL 2');
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.goto('/#/visit/decembre?vue=rameaux');
  const canvas=page.locator('.noel-canvas[data-ready=true]');
  const buttons=page.locator('.focus-tools');
  const command=name=>buttons.getByRole('button',{name,exact:true});
  const inspect=page.locator('.noel-page[data-focus=inspect]');
  const stage=()=>page.evaluate(()=>window.citrus.stage());
  const view=()=>page.evaluate(()=>window.citrus.pose());
  const tap=([x,y])=>info.project.use.hasTouch
    ?page.touchscreen.tap(Math.round(x),Math.round(y)):page.mouse.click(x,y);
  await expect(canvas).toBeVisible({timeout:90000});
  const shelf=await page.evaluate(()=>citrus.home());
  await tap(await page.evaluate(()=>citrus.aim(1)));
  await expect(inspect).toBeVisible({timeout:20000});
  await page.waitForFunction(()=>citrus.closeups>0);
  const still=await view();
  const idle=await page.evaluate(()=>citrus.room);
  await tap(await page.evaluate(()=>citrus.part('Feuille de Calabre 1')));
  await expect(buttons).not.toHaveAttribute('data-peel');
  if(info.project.name==='desktop') {
    for(const why of ['release','cancel','second','wheel']) {
      await page.evaluate(reason=>document.addEventListener('pointerdown',event=>{
        if(reason==='release') event.target.releasePointerCapture(event.pointerId);
        if(reason==='cancel') event.target.dispatchEvent(new PointerEvent('pointercancel',
          {pointerId:event.pointerId,bubbles:true}));
        if(reason==='second') document.body.dispatchEvent(new PointerEvent('pointerdown',
          {pointerId:event.pointerId+1,bubbles:true,pointerType:'touch'}));
        if(reason==='wheel') event.target.dispatchEvent(new WheelEvent('wheel',
          {deltaY:-5,bubbles:true,cancelable:true}));
      },{once:true}),why);
      await tap(still.drop);
      await expect(buttons).not.toHaveAttribute('data-peel');
    }
    await canvas.press('0');
    await expect.poll(view).toEqual(still);
  }
  await tap(still.drop);
  await expect(command('Vue suivante')).toBeVisible({timeout:25000});
  await expect(buttons).not.toHaveAttribute('data-exploded');
  await expect(buttons).not.toHaveAttribute('data-galaxy');
  await expect(buttons.locator('.rim-control')).toHaveCount(0);
  await expect.poll(async()=>(await stage())?.segments.length).toBe(10);
  const poses=[await stage()];
  for(let k=1;k<8;k++) {
    await command('Vue suivante').click();
    await expect.poll(async()=>(await stage()).progress).toBeGreaterThan(poses.at(-1).progress);
    poses.push(await stage());
  }
  expect(poses.every(p=>p.beads.length===6&&p.core)).toBe(true);
  expect(poses[1].beads[0]).not.toEqual(poses[0].beads[0]);
  expect(poses[4].segments).toEqual(poses[0].segments);
  expect(poses[5].segments).not.toEqual(poses[4].segments);
  expect(poses.at(-1).progress).toBe(1);
  await command('Reconstituer').click();
  await expect(buttons).not.toHaveAttribute('data-peel');
  await expect.poll(view).toEqual(still);
  await canvas.press('Enter');
  await expect.poll(stage).toEqual(poses[0]);
  await canvas.press('Enter');
  await expect.poll(stage).toEqual(poses[1]);
  const closeView=await view();
  await canvas.press('ArrowRight');
  await expect.poll(async()=>(await view()).model).not.toEqual(closeView.model);
  expect(await stage()).toEqual(poses[1]);
  await command('Retrouver l’angle de départ').click();
  expect(await stage()).toEqual(poses[1]);
  await command('Reconstituer').click();
  await expect(buttons).not.toHaveAttribute('data-peel');
  await expect(inspect).toBeVisible();
  expect(await page.evaluate(()=>citrus.room)).toBe(idle);
  expect(await page.evaluate(()=>citrus.sameRenderer)).toBe(true);
  await canvas.press('Enter');
  await expect(buttons).toHaveAttribute('data-peel','peel');
  await page.keyboard.press('Escape');
  await expect(buttons).toHaveCount(0,{timeout:15000});
  expect(await page.evaluate(()=>citrus.home())).toEqual(shelf);
  expect(errors).toEqual([]);
});

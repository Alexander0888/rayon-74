import { expect, test } from '@playwright/test';
import { roomViews } from '../src/features/visit/room/plan.js';
import { noOverflow } from './helpers.js';

async function observe(page) {
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  await page.addInitScript(() => {
    const inspector = window.__THREE_DEVTOOLS__ ??= new EventTarget();
    inspector.addEventListener('observe', ({ detail: scene }) => {
      if (!scene.isScene) return;
      const previous = scene.onAfterRender;
      scene.onAfterRender = function (renderer, world, camera) {
        previous.call(scene, renderer, world, camera);
        if (!scene.getObjectByName('Rayon 74 • Décembre')) return;
        window.navigationSample = {
          eye: camera.position.toArray(), rotation: camera.quaternion.toArray(), fov: camera.fov,
          frame: (window.navigationSample?.frame ?? 0) + 1,
        };
        window.hubPixel = () => {
          const point = scene.getObjectByName('charrette').localToWorld(camera.position.clone().set(.498,.398,.469));
          point.project(camera);
          return [Math.round((1+point.x)*innerWidth/2), Math.round((1-point.y)*innerHeight/2)];
        };
      };
    });
  });
  await page.goto('/#/visit/decembre');
  await expect(page.locator('.noel-canvas')).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
  await page.waitForFunction(() => window.navigationSample);
  return failures;
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const sample = page => page.evaluate(() => window.navigationSample);
const height = async page => (await sample(page)).eye[1];
const selected = (page, name) => expect(button(page, name)).toHaveAttribute('aria-pressed', 'true');
const nativeAvailable = page => page.evaluate(() => Boolean(document.fullscreenEnabled && Element.prototype.requestFullscreen));

async function expectStickFullscreen(page) {
  const stage = page.locator('.noel-page');
  if (await nativeAvailable(page)) {
    await expect(stage).toHaveAttribute('data-fullscreen', 'native');
    expect(await stage.evaluate(el => document.fullscreenElement === el)).toBe(true);
    await button(page, 'Quitter le plein écran').tap();
  }
  await expect(stage).toHaveAttribute('data-fullscreen', 'viewport');
}

async function center(locator, id) {
  const { x, y, width, height } = await locator.boundingBox();
  return { x: x + width / 2, y: y + height / 2, id };
}

async function checkLayout(page) {
  const errors = await page.evaluate(() => {
    const elements = Array.from(document.querySelectorAll(
      '.noel-views button, .room-views button, .room-views select, .noel-heading-actions > button, ' +
      '.noel-scene-actions summary, .touch-lift button, .touch-stick, .visit-performance button'));
    const problems = [];
    const visible = elements.filter(el => el.getBoundingClientRect().width);
    for (const [i, el] of visible.entries()) {
      const r = el.getBoundingClientRect();
      const name = el.ariaLabel || el.className;
      if (r.left < 0 || r.top < 0 || r.right > innerWidth + .1 || r.bottom > innerHeight + .1 ||
          r.height < 43.9 || r.width < 43.9) problems.push([name, r.x, r.y, r.width, r.height]);
      for (const other of visible.slice(i + 1)) {
        const b = other.getBoundingClientRect();
        if (r.left < b.right - .1 && b.left < r.right - .1 && r.top < b.bottom - .1 && b.top < r.bottom - .1) {
          problems.push(name + ' overlaps ' + (other.ariaLabel || other.className));
        }
      }
      const panel = document.querySelector('.visit-performance dl')?.getBoundingClientRect();
      if (panel && !el.closest('.visit-performance') && r.left < panel.right && panel.left < r.right &&
          r.top < panel.bottom && panel.top < r.bottom) problems.push(name + ' overlaps performance readout');
    }
    return problems;
  });
  expect(errors).toEqual([]);
  const stats = button(page, 'Statistiques de performance');
  const benchmark = button(page, 'Test 3D');
  await expect(benchmark).toHaveText('');
  const fpsBox = await stats.boundingBox();
  const testBox = await benchmark.boundingBox();
  expect(testBox.width).toBe(fpsBox.width);
  expect(testBox.height).toBe(fpsBox.height);
  expect(testBox.x - fpsBox.x - fpsBox.width).toBeGreaterThanOrEqual(8);
  for (const control of [stats, benchmark]) {
    expect(await control.locator('svg').boundingBox()).toMatchObject({ width: 18, height: 18 });
  }
  await noOverflow(page);
}

test('December controls respect the device, preserve the lens and distinguish bookmarks from new links', async ({ page }, info) => {
  test.setTimeout(160_000);
  const errors = await observe(page);
  const stage = page.locator('.noel-page');
  if (!info.project.use.hasTouch) {
    await page.setViewportSize({ width: 390, height: 844 });
    await selected(page, 'Vue libre');
    await expect(button(page, 'Vol')).toHaveCount(0);
    await expect(stage).not.toHaveAttribute('data-fullscreen');
    await button(page, 'À pied').click();
    await expect(page.locator('.noel-directions button')).toHaveCount(4);
    await expect(page.locator('.touch-controls')).toHaveCount(0);
    expect(errors).toEqual([]);
    return;
  }
  const chooser = page.locator('.room-views select');
  await expect(stage).toHaveAttribute('data-fullscreen', 'viewport');
  await selected(page, 'Vol');
  await checkLayout(page);
  await expect(page.locator('.touch-stick')).toHaveCount(1);
  await expect(page.locator('[data-stick=look]')).toHaveCount(0);
  await expect(page.locator('.room-views')).toHaveCount(0);
  await expect(page.locator('[data-lift]')).toHaveCount(2);
  expect(await height(page)).toBe(2.1);
  const before = await sample(page);
  await button(page, 'À pied').tap();
  await selected(page, 'À pied');
  await expect(page.locator('.room-views')).toHaveCount(0);
  await expect.poll(() => height(page)).toBe(1.57);
  await expect(page.locator('[data-lift]')).toHaveCount(0);
  await button(page, 'Vol').tap();
  await expect.poll(() => height(page)).toBe(2.1);

  const from = await sample(page);
  expect(from.eye).toEqual(before.eye);
  await button(page, 'Vue libre').tap();
  await expect(chooser).toHaveValue('aisle');
  await expect(page.locator('.room-views button')).toHaveCount(2);
  await expect.poll(async () => (await sample(page)).frame).toBeGreaterThan(from.frame);
  const free = await sample(page);
  free.eye.forEach((v,i) => expect(v).toBeCloseTo(from.eye[i],6));
  free.rotation.forEach((v,i) => expect(v).toBeCloseTo(from.rotation[i],6));
  expect(free.fov).toBeCloseTo(from.fov,6);
  await expect(page.locator('.touch-stick')).toHaveCount(0);
  await button(page, 'Rapprocher').tap();
  await expect.poll(async () => (await sample(page)).eye).not.toEqual(free.eye);
  await button(page, 'Vol').tap();
  await expect.poll(async () => (await sample(page)).eye).toEqual(from.eye);

  await button(page,'Vue libre').tap();
  await chooser.selectOption('bakery');
  await button(page,'Vol').tap();
  await expect.poll(async () => (await sample(page)).eye[0]).toBeCloseTo(roomViews().bakery.eye[0], 5);
  await page.goto('/#/visit/decembre?vue=ecranBalance');
  await selected(page,'Vue libre');
  await expect.poll(async () => (await sample(page)).eye[1]).toBeCloseTo(roomViews().ecranBalance.eye[1],5);
  await page.goto('/#/visit/decembre?vue=aisle');
  await selected(page, 'Vol');
  await expect.poll(() => height(page)).toBe(2.1);
  await page.goBack();
  await selected(page,'Vue libre');
  await expect(chooser).toHaveValue('ecranBalance');
  await page.goForward();
  await selected(page, 'Vol');

  const start = await center(page.locator('[data-stick=move]'));
  const forward = async () => (await sample(page)).eye[2];
  const old = await forward();
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x, start.y - 85);
  await expect.poll(forward).toBeLessThan(old - .1);
  await page.mouse.up();
  await expect(page.locator('[data-active]')).toHaveCount(0);
  await expectStickFullscreen(page);
  await page.waitForTimeout(600);
  const stopped = await sample(page);
  await page.waitForTimeout(250);
  expect(await sample(page)).toEqual(stopped);
  const stats = button(page, 'Statistiques de performance');
  await stats.tap();
  await expect(page.locator('.visit-performance .fps-average dd')).toHaveText([/\d/, /\d/]);
  await expect(page.locator('.visit-performance dd').first()).toHaveText('—');
  expect((await sample(page)).frame).toBe(stopped.frame);
  await stats.tap();
  await page.setViewportSize({ width: info.project.use.viewport.height, height: info.project.use.viewport.width });
  await expect.poll(async () => (await sample(page)).frame).toBeGreaterThan(stopped.frame);
  expect((await sample(page)).eye).toEqual(stopped.eye);
  expect((await sample(page)).rotation).toEqual(stopped.rotation);
  await checkLayout(page);

  // A tap and a drag at the very same wheel hub have different results.
  // Turn the camera so the real trigger is in the pad's extended hit area.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1024, height: 768 });
  await button(page, 'Vue libre').tap();
  await chooser.selectOption('exotiques');
  await button(page, 'Vol').tap();
  // Vue libre and Vol share X. Wait for a rendered flight frame before starting the swipe.
  await expect.poll(async () => (await sample(page)).eye.slice(0, 2))
    .toEqual([expect.closeTo(roomViews().exotiques.eye[0], 5), 2.1]);
  const pose = await sample(page);
  await page.mouse.move(512,390);
  await page.mouse.down();
  await page.mouse.move(650,361);
  await page.mouse.up();
  await expect.poll(async () => (await sample(page)).rotation).not.toEqual(pose.rotation);
  const [x,y] = await page.evaluate(() => window.hubPixel());
  const joystick = await center(page.locator('[data-stick=move]'));
  const offset = Math.hypot(x - joystick.x, y - joystick.y);
  expect(offset).toBeGreaterThan(64);
  expect(offset).toBeLessThan(64 * 1.62);
  await page.touchscreen.tap(x,y);
  await expect(stage).toHaveAttribute('data-focus','inspect');
  await expect(page.locator('.touch-controls')).toHaveCount(0);
  await button(page,'Fermer l’inspection').click();
  await expect(stage).not.toHaveAttribute('data-focus');
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+40,y-12);
  await expect(page.locator('[data-stick=move]')).toHaveAttribute('data-active', 'moving');
  await expect.poll(async () => (await sample(page)).eye).not.toEqual(pose.eye);
  await page.mouse.up();
  await expect(stage).not.toHaveAttribute('data-focus');

  // Fly over the actual orchard, then make sure the walking body lands
  // on clear tiles on the near side, not inside the fruit or the wood.
  await button(page, 'Vue libre').tap();
  await chooser.selectOption('apples');
  await button(page, 'Vol').tap();
  await expect.poll(async () => (await sample(page)).eye[2]).toBeCloseTo(roomViews().apples.eye[2], 5);
  await page.mouse.move(joystick.x,joystick.y);
  await page.mouse.down();
  await page.mouse.move(joystick.x,joystick.y-56);
  await page.waitForFunction(() => window.navigationSample.eye[2] < 13.5);
  await page.mouse.up();
  expect(await height(page)).toBe(2.1);
  await button(page,'À pied').tap();
  await expect.poll(() => height(page)).toBe(1.57);
  expect((await sample(page)).eye[2]).toBeGreaterThan(13.736);
  await selected(page,'À pied');
  expect(errors).toEqual([]);
});

test('touch controls calibrate locally, reset and stay reachable at the shortest supported sizes', async ({page}, info) => {
  test.skip(!info.project.use.hasTouch, 'Touch controls are exclusive to the mobile tour');
  test.setTimeout(160_000);
  const errors = await observe(page);
  const open = button(page, 'Réglages des commandes');
  const dialog = page.getByRole('dialog', { name: 'Réglages des commandes' });
  const stick = page.locator('[data-stick=move]');
  const size = page.getByRole('slider', { name: 'Taille du joystick' });
  const before = await stick.boundingBox();
  await open.tap();
  await expect(dialog.getByRole('slider')).toHaveCount(5);
  await size.fill('0.75');
  await page.getByRole('slider', { name: 'Opacité au repos' }).fill('0.7');
  await page.getByRole('slider', { name: 'Sensibilité de la caméra' }).fill('1.25');
  await page.getByRole('slider', { name: 'Vitesse de déplacement' }).fill('1.4');
  await page.getByRole('slider', { name: 'Distance des bords' }).fill('56');
  await button(page, 'Fermer les réglages').tap();
  const adjusted = await stick.boundingBox();
  expect(adjusted.width).toBeLessThan(before.width);
  await page.reload();
  await expect(stick).toBeVisible({ timeout: 90_000 });
  expect(await stick.boundingBox()).toEqual(adjusted);
  await expect(stick.locator('.touch-ring')).toHaveCSS('opacity', '0.7');
  await open.tap();
  const values = () => dialog.locator('input').evaluateAll(inputs => inputs.map(input => input.valueAsNumber));
  expect(await values()).toEqual([.75, .7, 1.25, 1.4, 56]);
  await size.fill('1.35');
  await button(page, 'Fermer les réglages').tap();
  for (const [width,height] of [[320,568], [568,320], [375,667], [667,375], [844,390], [768,1024]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width);
    await checkLayout(page);
    const toggle = button(page, 'Statistiques de performance');
    const benchmark = button(page, 'Test 3D');
    const position = await benchmark.boundingBox();
    await toggle.tap();
    await expect(page.locator('.visit-performance dl')).toBeVisible();
    await checkLayout(page);
    expect(await benchmark.boundingBox()).toEqual(position);
    await toggle.tap();
    await button(page, 'Vue libre').tap();
    await expect(page.locator('.room-views select')).toBeVisible();
    await checkLayout(page);
    await button(page, 'Vol').tap();
  }
  await open.tap();
  await dialog.getByRole('button',{name:'Réinitialiser'}).tap();
  expect(await values()).toEqual([1,.25,1,1,0]);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.noel-page')).toHaveAttribute('data-fullscreen', 'viewport');
  expect(errors).toEqual([]);
});

test('one stick and a swipe steer independently, lift on the move and cancel without drift', async ({page},info) => {
  test.skip(info.project.name !== 'tablet-large', 'Needs actual multi-pointer events over CDP');
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await observe(page);
  const first = await center(page.locator('[data-stick=move]'),1);
  // The former right stick position must behave like any other swipe.
  const second = { x: 844 - first.x, y: first.y, id: 2 };
  const lift = await center(page.locator('[data-lift=up]'),2);
  const forward = { ...first, y:first.y-80 };
  const turn = { ...second, x:second.x+24, y:second.y-24 };
  const cdp = await page.context().newCDPSession(page);
  const dispatch = (type,...touchPoints) => cdp.send('Input.dispatchTouchEvent', {type,touchPoints});
  const held = page.locator('.touch-stick[data-active]');
  const z = async () => (await sample(page)).eye[2];
  try {
    const origin = await sample(page);
    await dispatch('touchStart',first,second);
    await dispatch('touchMove',forward,turn);
    await expect(held).toHaveCount(1);
    await expect.poll(z).toBeLessThan(origin.eye[2]-.1);
    const turning = await sample(page);
    expect(turning.rotation).not.toEqual(origin.rotation);
    expect(turning.fov).toBe(origin.fov);
    expect(turning.eye[1]).toBe(origin.eye[1]);
    // Holding the finger still cannot keep rotating like a joystick.
    await page.waitForTimeout(180);
    expect((await sample(page)).rotation).toEqual(turning.rotation);
    await dispatch('touchEnd',turn);
    await expect(held).toHaveCount(1);
    await expect(page.locator('.noel-page')).toHaveAttribute('data-fullscreen', 'viewport');
    await expect.poll(z).toBeLessThan(turning.eye[2]-.1);
    await dispatch('touchEnd');
    await expect(held).toHaveCount(0);
    await expectStickFullscreen(page);
    await page.waitForTimeout(520);
    const level = await sample(page);
    expect(level.eye[1]).toBe(origin.eye[1]);
    await dispatch('touchStart',first,lift);
    await dispatch('touchMove',forward,lift);
    await expect.poll(() => height(page)).toBeGreaterThan(level.eye[1]+.04);
    expect(await z()).toBeLessThan(level.eye[2]);
    await dispatch('touchCancel');
    await expect(page.locator('[data-active],[data-held]')).toHaveCount(0);
    await page.waitForTimeout(210);
    const stopped = await sample(page);
    await page.waitForTimeout(350);
    expect(await sample(page)).toEqual(stopped);

    // A drag beginning just beyond the visual ring anchors the base at
    // contact. It must not rotate the view or become a product tap.
    const adjacent = { ...first, x: first.x + 67 };
    await dispatch('touchStart',adjacent);
    await expect(held).toHaveCount(0);
    await dispatch('touchMove',{ ...adjacent, x:adjacent.x+40 });
    await expect(held).toHaveAttribute('data-stick','move');
    await expect.poll(async () => (await sample(page)).eye).not.toEqual(stopped.eye);
    await dispatch('touchCancel');
    expect((await sample(page)).rotation).toEqual(stopped.rotation);
    await expect(page.locator('.noel-page')).toHaveAttribute('data-fullscreen', 'viewport');
    await expect(page.locator('.noel-page')).not.toHaveAttribute('data-focus');
    const swipe = { x:430, y:195, id:1 };
    await dispatch('touchStart',swipe);
    await dispatch('touchMove',{ ...swipe,x:470,y:232 });
    await dispatch('touchEnd');
    await expect.poll(async () => (await sample(page)).rotation).not.toEqual(stopped.rotation);
    await dispatch('touchStart',first);
    await dispatch('touchMove',forward);
    await expect(held).toHaveCount(1);
    await page.setViewportSize({width:390,height:844});
    await expect(held).toHaveCount(0);
    await dispatch('touchEnd');
    await selected(page,'Vol');
    expect(errors).toEqual([]);
  } finally { await cdp.detach(); }
});

test('the two older visits retain the original camera controls, even on a touch device', async ({ page }) => {
  test.setTimeout(150_000);
  for (const route of ['visit/noel', 'visit']) {
    await page.goto('/#/' + route);
    if (route === 'visit') {
      await page.getByRole('dialog', { name: 'Visite virtuelle en développement' }).getByRole('button').click();
    }
    await expect(page.locator('canvas.noel-canvas')).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
    await expect(page.locator('.noel-page')).not.toHaveAttribute('data-touch-tour');
    await expect(page.locator('.noel-page')).not.toHaveAttribute('data-fullscreen');
    await expect(page.locator('.noel-views button')).toHaveCount(3);
    await selected(page, 'Vue libre');
    await button(page, 'À pied').click();
    await expect(page.locator('.noel-directions button')).toHaveCount(4);
    await expect(page.locator('.touch-controls')).toHaveCount(0);
    await expect(button(page, 'Réglages des commandes')).toHaveCount(0);
  }
});

test('fullscreen is native on a user tap, preserves the camera and restores the normal viewport', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = await observe(page);
  const stage = page.locator('.noel-page');
  const viewport = page.locator('meta[name=viewport]');
  const touch = info.project.use.hasTouch;
  if (!touch) {
    await expect(viewport).not.toHaveAttribute('content', /viewport-fit=cover/);
    await expect(stage).not.toHaveAttribute('data-fullscreen');
    await button(page, 'Plein écran').click();
    await expect(stage).toHaveAttribute('data-fullscreen', /native|viewport/);
    await button(page, 'Quitter le plein écran').click();
    await expect(stage).not.toHaveAttribute('data-fullscreen');
    return;
  }
  await expect(stage).toHaveAttribute('data-fullscreen', 'viewport');
  await expect(viewport).toHaveAttribute('content', /viewport-fit=cover/);
  const before = await sample(page);
  expect(await page.evaluate(() => !document.fullscreenElement)).toBe(true);
  const supported = await nativeAvailable(page);
  if (supported) {
    await stage.evaluate(el => {
      const enter = el.requestFullscreen.bind(el);
      el.requestFullscreen = options => {
        window.requestedNavigation = options?.navigationUI;
        return enter(options);
      };
    });
    await button(page, 'Plein écran').tap();
    await expect(stage).toHaveAttribute('data-fullscreen', 'native');
    expect(await stage.evaluate(el => document.fullscreenElement === el)).toBe(true);
    expect(await page.evaluate(() => window.requestedNavigation)).toBe('hide');
    await checkLayout(page);
    await expect(page.locator('.touch-stick')).toHaveCount(1);
    await button(page, 'Quitter le plein écran').tap();
    await expect(stage).toHaveAttribute('data-fullscreen', 'viewport');
    await button(page, 'Plein écran').tap();
    await expect(stage).toHaveAttribute('data-fullscreen', 'native');
    await page.evaluate(() => document.exitFullscreen());
    await expect(stage).toHaveAttribute('data-fullscreen', 'viewport');
    await expect(button(page, 'Plein écran')).toBeVisible();
    const stick = await center(page.locator('[data-stick=move]'));
    await page.touchscreen.tap(stick.x, stick.y);
    await expect(stage).toHaveAttribute('data-fullscreen', 'viewport');
    expect((await sample(page)).eye).toEqual(before.eye);
    expect((await sample(page)).rotation).toEqual(before.rotation);
    // An API rejection must not hide the controls or trap the visitor.
    await stage.evaluate(el => {
      el.requestFullscreen = () => Promise.reject(new TypeError('Fullscreen denied'));
    });
    await button(page, 'Plein écran').tap();
    await expect(page.locator('.touch-fullscreen-error')).toBeVisible();
    await expect(stage).toHaveAttribute('data-fullscreen', 'viewport');
    await page.locator('.noel-scene-actions summary').tap();
    await button(page, 'Afficher la page').tap();
  } else {
    await button(page, 'Quitter le plein écran').tap();
  }
  await expect(stage).not.toHaveAttribute('data-fullscreen');
  await expect(viewport).not.toHaveAttribute('content', /viewport-fit=cover/);
  await expect(page.locator('.touch-stick')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('the first real joystick gesture expands the tour once, including when walking', async ({page}, info) => {
  test.skip(!info.project.use.hasTouch, 'No virtual sticks in the desktop tour');
  test.setTimeout(120_000);
  const errors = await observe(page);
  const stage = page.locator('.noel-page');
  const left = await center(page.locator('[data-stick=move]'));
  const supports = await nativeAvailable(page);
  await stage.evaluate(el => {
    window.stickRequests = [];
    const enter = el.requestFullscreen?.bind(el);
    if (enter) el.requestFullscreen = options => {
      window.stickRequests.push(options.navigationUI);
      return enter(options);
    };
  });
  // Neither a tap adjacent to the ring, a lift button nor the mode switch
  // is a stick gesture. Switching to walk must keep the first try available.
  const ring = await page.locator('[data-stick=move]').boundingBox();
  await page.touchscreen.tap(ring.x + ring.width + 10, left.y);
  expect(await page.evaluate(() => window.stickRequests)).toEqual([]);
  await button(page,'Monter').tap();
  await button(page,'À pied').tap();
  await selected(page,'À pied');
  await expect(stage).toHaveAttribute('data-fullscreen','viewport');
  expect(await page.evaluate(() => window.stickRequests)).toEqual([]);
  await page.touchscreen.tap(left.x,left.y);
  await expectStickFullscreen(page);
  await button(page,'Vue libre').tap();
  await button(page,'À pied').tap();
  await page.touchscreen.tap(left.x,left.y);
  await expect(stage).toHaveAttribute('data-fullscreen','viewport');
  expect(await page.evaluate(() => window.stickRequests)).toEqual(supports ? ['hide'] : []);
  expect(errors).toEqual([]);
});

test('denied joystick fullscreen stays optional and never retries on the next stick', async ({page}, info) => {
  test.skip(info.project.name !== 'tablet-large', 'Simulates a rejected native request in Chromium');
  test.setTimeout(120_000);
  const errors = await observe(page);
  const stage = page.locator('.noel-page');
  const left = await center(page.locator('[data-stick=move]'), 1);
  await stage.evaluate(el => {
    const request = el.requestFullscreen.bind(el);
    window.autoAttempts = 0;
    el.requestFullscreen = options => ++window.autoAttempts === 1
      ? Promise.reject(new TypeError('Fullscreen declined'))
      : request(options);
  });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type,...touchPoints) => cdp.send('Input.dispatchTouchEvent',{ type, touchPoints });
  try {
    await touch('touchStart',left);
    await touch('touchCancel');
    expect(await page.evaluate(() => window.autoAttempts)).toBe(0);
    // Dragging from the extended zone is a real stick gesture.
    await touch('touchStart',{ ...left, x:left.x+78 });
    await touch('touchMove',{ ...left, x:left.x+78, y:left.y-37 });
    await expect(page.locator('[data-stick=move]')).toHaveAttribute('data-active','moving');
    await touch('touchEnd');
    await expect(page.locator('.touch-fullscreen-error')).toBeVisible();
    await page.touchscreen.tap(left.x,left.y);
    await expect(stage).toHaveAttribute('data-fullscreen','viewport');
    expect(await page.evaluate(() => window.autoAttempts)).toBe(1);
    await button(page,'Plein écran').tap();
    await expect(stage).toHaveAttribute('data-fullscreen','native');
    expect(await page.evaluate(() => window.autoAttempts)).toBe(2);
    await button(page,'Quitter le plein écran').tap();
  } finally { await cdp.detach(); }
  expect(errors).toEqual([]);
});

test('height holds suppress the browser long press without losing lift or drifting', async ({ page }, info) => {
  test.skip(info.project.name !== 'tablet-large', 'Requires multi-pointer touch input over CDP');
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 854, height: 394 });
  const errors = await observe(page);
  const session = await page.context().newCDPSession(page);
  const send = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  await page.evaluate(() => {
    window.preventedTouches = [];
    document.addEventListener('touchstart', event => {
      if (event.target.closest('[data-lift]')) window.preventedTouches.push(event.defaultPrevented);
    }, { passive: true });
  });
  try {
    for (const axis of ['up', 'down']) {
      const control = page.locator('[data-lift="' + axis + '"]');
      const start = await height(page);
      const point = await center(control, 1);
      await send('touchStart',point);
      await expect(control).toHaveAttribute('data-held','true');
      await page.waitForTimeout(2100);
      await expect(control).toHaveAttribute('data-held','true');
      // Request the browser menu separately: headless Chrome may not
      // generate Android's native long-click action for a held touch.
      expect(await control.evaluate(el => !el.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles:true, cancelable:true })))).toBe(true);
      const current = await height(page);
      if (axis === 'up') expect(current).toBeGreaterThan(start + .5);
      else expect(current).toBeLessThan(start - .5);
      await send('touchEnd');
      await expect(control).not.toHaveAttribute('data-held');
      await page.waitForTimeout(400);
      const settled = await sample(page);
      await page.waitForTimeout(220);
      expect(await sample(page)).toEqual(settled);
    }
    expect(await page.evaluate(() => window.preventedTouches)).toEqual([true,true]);
    await expect(page.locator('.noel-page')).toHaveAttribute('data-fullscreen', 'viewport');
    expect(errors).toEqual([]);
  } finally { await session.detach(); }
});

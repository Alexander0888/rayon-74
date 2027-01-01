import { test, expect } from '@playwright/test';
import { cells } from '../src/features/visit/carrot/layout.js';
import { roomViews } from '../src/features/visit/room/plan.js';
import { defaultDecemberLayout, defaultVisitLayout } from '../src/features/visit/layoutStorage.js';
import { saladIds, saladSlots } from '../src/features/visit/salads/layout.js';
import { chooseHerb, confirm, filled, noOverflow, openEditor, selectTemplate, templateAction } from './helpers.js';

test('home, direct links, refresh, browser history and unknown addresses', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les outils du rayon');
  await expect(page).toHaveTitle('Manor | Rayon 74 · Fruits et légumes');
  const footer = page.getByRole('contentinfo');
  await expect(footer).toHaveText('Créé par nous, pour un avenir meilleur, ensemble.');
  const menu = page.getByRole('list', { name: 'Outils du rayon' });
  const headings = menu.getByRole('heading');
  await expect(headings).toHaveCount(17);
  await expect(menu.getByRole('link').getByRole('heading')).toHaveText([
    'Herbes fraîches', 'Analyse des déchets', 'Analyse des commandes', 'Aide aux commandes de fin d’année', 'Visite virtuelle',
  ]);
  await expect(headings.nth(4)).toHaveText('Visite virtuelle');
  await expect(menu.getByText('En développement', { exact: true })).toHaveCount(13);
  const visit = menu.getByRole('link', { name: /Visite virtuelle/ });
  await expect(visit).toContainText('En développement');
  await expect(visit).toHaveAttribute('href', '#/visit/decembre');
  await expect(menu.getByRole('link', { name: 'Ancienne visite avec statistiques' })).toHaveAttribute('href', '#/visit');
  await expect(visit).toHaveClass(/section-draft/);
  await expect(menu.getByRole('article').getByRole('button')).toHaveCount(0);
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath('home.png'), fullPage: true });
  const winterCard = menu.getByRole('link', { name: /Aide aux commandes de fin d’année/ });
  await expect(winterCard.locator('.holiday-snow')).toHaveCount(1);
  await winterCard.click();
  await expect(page).toHaveURL(/#\/holiday-orders$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aide aux commandes de fin d’année');
  await expect(page.locator('.holiday-snow')).toHaveCount(0);
  await page.getByRole('link', { name: 'Accueil', exact: true }).click();
  await page.getByRole('link', { name: /Analyse des déchets/ }).click();
  await expect(page).toHaveURL(/#\/waste$/);
  await expect(page.getByText('Connectez l’application à Supabase pour consulter les pertes.')).toBeVisible();
  const breadcrumb = page.getByRole('navigation', { name: 'Navigation' });
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('Analyse des déchets');
  const wasteWidth = (await page.locator('main').boundingBox()).width;
  await breadcrumb.getByRole('link', { name: 'Accueil', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les outils du rayon');
  await page.getByRole('link', { name: /Analyse des commandes/ }).click();
  await expect(page).toHaveURL(/#\/orders$/);
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('Analyse des commandes');
  await expect(page.getByText('Connectez l’application à Supabase pour consulter les commandes.')).toBeVisible();
  expect((await page.locator('main').boundingBox()).width).toBe(wasteWidth);
  await breadcrumb.getByRole('link', { name: 'Accueil', exact: true }).click();
  await page.getByRole('link', { name: /Herbes fraîches/ }).click();
  await expect(page).toHaveURL(/#\/herbs$/);
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('Herbes fraîches');
  expect((await page.locator('main').boundingBox()).width).toBe(wasteWidth);
  await expect(page.locator('.stand-row')).toHaveCount(8);
  for (const row of await page.locator('.stand-row').all()) await expect(row.locator('.slot')).toHaveCount(6);
  await filled(page, 36);
  const guide = page.getByRole('region', { name: 'Mise en rayon' });
  await expect(guide.getByRole('listitem')).toHaveCount(3);
  await expect(footer).toBeVisible();
  await expect(page.locator('main')).toBeFocused();
  await page.reload();
  await filled(page, 36);
  await page.getByRole('link', { name: 'Rayon 74 · Fruits et légumes · Accueil' }).click();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plan du présentoir');
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les outils du rayon');
  await page.goto('/#/unknown');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
  await expect(footer).toBeVisible();
  await page.getByRole('link', { name: 'Retour à l’accueil' }).click();
  await expect(page).toHaveURL(/#\/$/);
  expect(errors).toEqual([]);
});

test('the previous tour opens the combined map and acknowledges its draft notice', async ({ page }) => {
  test.setTimeout(90_000);
  const draft = page.getByRole('dialog', { name: 'Visite virtuelle en développement' });
  await page.goto('/');
  await page.getByRole('link', { name: 'Ancienne visite avec statistiques' }).click();
  await expect(page).toHaveURL(/#\/visit$/);
  await expect(draft).toBeVisible();
  await expect(page.getByText('Mode démo', { exact: true })).toBeVisible();
  await draft.getByRole('button', { name: 'Compris' }).click();
  await expect(draft).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Visite du rayon');

  const supportsWebGL = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  });
  if (supportsWebGL) {
    const walk = page.getByRole('button', { name: 'À pied', exact: true });
    await expect(walk).toBeEnabled({ timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'Se placer près de la charrette' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Se placer près du présentoir de Noël' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Se placer près du stand de carottes' })).toBeEnabled();
    const salads = page.getByRole('button', { name: 'Se placer près des salades et des champignons' });
    await expect(salads).toBeEnabled();
    const groceries = page.getByRole('button', { name: 'Se placer près des olives et des herbes fraîches' });
    await expect(groceries).toBeEnabled();
    const bakery = page.getByRole('button', { name: 'Se placer près de la pâtisserie et de la boulangerie' });
    await expect(bakery).toBeEnabled();
    const edit = page.getByRole('button', { name: 'Mode déplacement', exact: true });
    const add = page.getByRole('button', { name: 'Ajouter un objet', exact: true });
    const hud = page.getByRole('button', { name: 'Mode HUD', exact: true });
    const actions = page.getByLabel('Actions de la scène', { exact: true });
    const undo = page.getByRole('button', { name: 'Annuler la dernière modification', exact: true });
    const redo = page.getByRole('button', { name: 'Rétablir la modification annulée', exact: true });
    await expect(edit).toHaveAttribute('aria-pressed', 'false');
    await expect(undo).toBeHidden();
    await expect(add).toBeDisabled();
    await expect(page.locator('input[type=file]')).toBeHidden();
    await actions.click();
    await expect(page.getByRole('button', { name: 'Rétablir les caisses de poires' })).toBeDisabled();
    await actions.click();
    await edit.click();
    await expect(undo).toBeDisabled();
    await expect(redo).toBeDisabled();
    await expect(add).toBeEnabled();
    await actions.click();
    await expect(page.getByRole('button', { name: 'Rétablir les caisses de poires' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Rétablir les caisses de salades et de champignons' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Rétablir les olives et les herbes' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Rétablir les produits de la pâtisserie' })).toBeEnabled();
    await actions.click();
    await page.getByRole('button', { name: 'Se placer près du présentoir de Noël' }).click();
    const fullscreen = page.getByRole('button', { name: 'Plein écran', exact: true });
    const exitFullscreen = page.getByRole('button', { name: 'Quitter le plein écran', exact: true });
    const canvas = page.locator('.noel-canvas');
    await fullscreen.click();
    await expect(exitFullscreen).toBeVisible();
    const frame = await canvas.boundingBox();
    await add.click();
    await page.getByRole('dialog', { name: 'Choisir un objet' })
      .getByRole('button', { name: 'Panettone turquoise, ruban brun', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Annuler le déplacement', exact: true })).toBeVisible();
    expect(await canvas.boundingBox()).toEqual(frame);
    const lowerRow = await page.locator('.noel-stage-bottom').evaluate((row) => {
      const modules = [...row.querySelectorAll('.noel-object-name, .noel-object-buttons, .noel-placement-note, .noel-camera-actions')]
        .map((node) => node.getBoundingClientRect());
      const midpoints = modules.map(({ y, height }) => y + height / 2);
      const gap = (modules[0].right + modules[1].left) / 2;
      return {
        alignment: Math.max(...midpoints) - Math.min(...midpoints),
        transparentGap: modules[1].left > modules[0].right &&
          document.elementFromPoint(gap, midpoints[0])?.matches('.noel-canvas'),
      };
    });
    expect(lowerRow.alignment).toBeLessThan(1);
    expect(lowerRow.transparentGap).toBe(true);
    await undo.click();
    await exitFullscreen.click();
    await groceries.click();
    await bakery.click();
    await hud.click();
    await expect(edit).toHaveAttribute('aria-pressed', 'false');
    await expect(hud).toHaveAttribute('aria-pressed', 'true');
    await hud.click();
    await walk.click();
    await expect(walk).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Avancer', exact: true }).click();
  }
  await noOverflow(page);
  await page.getByRole('navigation', { name: 'Navigation' }).getByRole('link', { name: 'Accueil', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les outils du rayon');
  await page.goto('/#/visit/rayon');
  await expect(page).toHaveURL(/#\/visit$/);
  await expect(draft).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(draft).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Visite du rayon');
});

test('December fixtures fit the room and all landmarks are connected on foot', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { makeMaterials } = await import('/src/features/visit/christmas/materials.js');
    const { makeTree } = await import('/src/features/visit/christmas/tree.js');
    const { treeFixture } = await import('/src/features/visit/christmas/fixtures.js');
    const { createFixtureEditor } = await import('/src/features/visit/fixtureEditor.js');
    const { containsFootprint, overlapsFootprint } = await import('/src/features/visit/floorGeometry.js');
    const { createDepartment } = await import('/src/features/visit/room/department.js');
    const renderer = { capabilities: { getMaxAnisotropy: () => 4 } };
    const materials = await makeMaterials(renderer, { includeFloor: false });
    const department = await createDepartment(materials, renderer, new AbortController().signal);
    const { room, corner, views } = department;
    const tree = makeTree(materials);
    const fir = treeFixture(tree);
    fir.node.position.set(room.tree.x, 0, room.tree.z);
    corner.add(fir.node);
    const editor = createFixtureEditor(corner, [...department.fixtures, fir], room.bounds, {});
    const fixtures = editor.footprints();
    const problems = [];
    const rolls = { 'carrot-stand': 1, 'mushroom-stand': 1, potatoes: 2, mandarins: 2,
      citrus: 1, berries: 1, tropical: 1, 'pear-stand': 1 };
    const scales = ['choux-scale', 'fruit-scale', 'berry-scale', 'citrus-scale', 'herb-scale'];
    for (const { id, node } of department.fixtures) {
      const count = node.children.filter((child) => child.name === 'Distributeur de sacs').length;
      let pans = 0;
      node.traverseVisible((child) => { if (child.geometry?.name === 'Plateau de pesée en inox') pans++; });
      if (count !== (rolls[id] ?? 0) || pans !== Number(scales.includes(id))) problems.push(id);
    }
    for (const id of [...Object.keys(rolls), ...scales]) {
      if (!editor.entries.has(id) || !editor.rotate(id, 0, [])) problems.push('equipment ' + id);
    }
    for (const [id, x, z] of [
      ['local-sign', room.citrus - .31, room.appleFace - .32],
      ['tropical-sign', room.citrus - .303, room.fruit - .797],
      ['fruit-sign', room.cart.x + .153, room.appleFace + .4],
      ['sushi-offer', room.sushi.x + 1.832, room.sushi.z - 2.237],
    ]) {
      if (editor.entries.has(id) || corner.getObjectByName(id) || !editor.pathOpen(x, z)) problems.push(id);
    }
    if (materials.textures['orchard-local-sign'] || !materials.textures['groceries-olive-notice'])
      problems.push('farm poster or olive warning');
    const bagBasket = editor.entries.get('berry-basket');
    let sleeves = 0;
    bagBasket?.node.traverseVisible((node) => {
      if (node.geometry?.name === 'Bandeau Veggiebags') sleeves += node.count;
    });
    if (sleeves !== 16 || !editor.rotate('berry-basket', 0, [])) problems.push('net basket');
    // The five cold runs meet on 22.5° mitres. Only for internal pairs
    // inside this island, refine touching/overlapping walk boxes against
    // the actual meshes. Neighbours still have to clear the full boxes.
    const island = new Set([...room.takeAway.cases, ...room.takeAway.units].map(part => part.id));
    const projections = new Map();
    function supports(id) {
      if (projections.has(id)) return projections.get(id);
      const root = editor.entries.get(id).node;
      const point = root.position.clone(), matrix = root.matrix.clone();
      const axes = Array.from({ length: 8 }, (_, i) => ({
        x: Math.cos(i * Math.PI / 8), z: Math.sin(i * Math.PI / 8), low: Infinity, high: -Infinity,
      }));
      root.traverse(mesh => {
        if (!mesh.isInstancedMesh) return;
        const positions = mesh.geometry.attributes.position;
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          matrix.premultiply(mesh.matrixWorld);
          for (let j = 0; j < positions.count; j++) {
            point.fromBufferAttribute(positions, j).applyMatrix4(matrix);
            for (const axis of axes) {
              const d = point.x * axis.x + point.z * axis.z;
              axis.low = Math.min(axis.low, d);
              axis.high = Math.max(axis.high, d);
            }
          }
        }
      });
      projections.set(id, axes);
      return axes;
    }
    function separated(a, b) {
      const other = supports(b);
      return supports(a).some(({ low, high }, i) => {
        const peer = other[i];
        return low <= high && peer.low <= peer.high && (high <= peer.low + 1e-6 || peer.high <= low + 1e-6);
      });
    }
    for (const [index, a] of fixtures.entries()) {
      if (!containsFootprint(room.bounds, a) || /^(fence-|partition-|bakery-wall-\d|covered-)/.test(a.id)) problems.push(a.id);
      for (const b of fixtures.slice(index + 1)) {
        // The mitred pair has a common diagonal, tested at each end in visit-room.test.js.
        if (a.id === 'pastry' && b.id === 'pastry-case') continue;
        if (!overlapsFootprint(a, b)) continue;
        if (island.has(a.id) && island.has(b.id) && separated(a.id, b.id)) continue;
        problems.push(a.id + ' / ' + b.id);
      }
    }
    const { left, right, back, front } = room.bounds;
    const step = 0.08;
    const width = Math.floor((right - left) / step) + 1;
    const marks = new Uint8Array(width * (Math.floor((front - back) / step) + 1));
    const cell = ({ x, z }) => Math.round((x - left) / step) + width * Math.round((z - back) / step);
    const todo = [cell(views.aisle.start)];
    for (let i = 0; i < todo.length; i++) {
      const at = todo[i];
      for (const next of [at - 1, at + 1, at - width, at + width]) {
        if (next < 0 || next >= marks.length || marks[next] || Math.abs(next % width - at % width) > 1) continue;
        const x = left + (next % width) * step, z = back + Math.floor(next / width) * step;
        if (!editor.pathOpen(x, z)) marks[next] = 1;
        else { marks[next] = 2; todo.push(next); }
      }
    }
    for (const [name, { start }] of Object.entries(views)) {
      if (!editor.pathOpen(start.x, start.z) || marks[cell(start)] !== 2) problems.push(name);
    }
    for (const x of [-room.doorway, 0]) if (editor.pathOpen(x, -0.52)) problems.push('reserve jamb');
    const gate = editor.entries.get('reserve');
    const curtain = gate.proxy;
    const { reserve } = department;
    const { moveCrate } = await import('/src/features/visit/carrot/arrangement.js');
    const floor = editor.floorObstacles();
    const drop = (x, z, yaw = Math.PI) => moveCrate([{ slot: 0 }], 0, { x, z, yaw }, floor, room.bounds);
    for (const x of [-room.doorway - 0.048, 0.048]) {
      if (drop(x, 0.35) || !drop(x, 0.392) || drop(x, 0.392, Math.PI / 12)) problems.push('gate guard');
    }
    if (drop(0.975, 0.318) || !drop(0.975, 0.446)) problems.push('juice plinth');
    if (reserve.canStart(-0.75, -0.36) || reserve.canStart(-2, -0.6) ||
        !reserve.canStart(views.croissants.start.x, views.croissants.start.z)) problems.push('closed gate start');
    const through = () => editor.pathOpen(-0.68, gate.initial.z);
    if (through() || !editor.pathOpen(-0.68, 0.3) || editor.itemById('reserve')) problems.push('closed gate');
    const cap = corner.getObjectByName('Bouton de la réserve');
    const rest = cap.position.z;
    reserve.bump({ z: 0.26 }, cap.position.x, 0.22, 100);
    reserve.update(280);
    if (cap.position.z >= rest) problems.push('push button');
    reserve.update(1100);
    if (through() || reserve.canStart(-0.75, -0.36) || Math.abs(curtain.scale.y - gate.height / 2) > 0.001 ||
        Math.abs(curtain.material.map.repeat.y - 0.5) > 0.001) problems.push('lifting gate');
    if (reserve.update(2100) || curtain.visible || !through() || !reserve.canStart(-0.75, -0.36) ||
        cap.position.z !== rest) problems.push('open gate');
    editor.apply({ reserve: { x: 2, z: 2, yaw: 1 } });
    if (editor.location('reserve').z !== gate.initial.z || !through()) problems.push('gate after import');
    for (let z = 0.5; z > -3.4; z -= 0.08) {
      if (!editor.pathOpen(-0.75, z)) problems.push('blocked passage');
      if (editor.pathOpen(0, z) && z < 0) problems.push('open right jamb');
    }
    if (editor.pathOpen(-0.75, -3.6)) problems.push('missing back limit');
    const orchard = department.editors.filter((e) => e.standId === 'pear-stand');
    if (orchard.length !== 2 || orchard.some((e) => e.floorCrates().length || Object.keys(e.record()).length ||
        e.ids.length !== (e.kind === 'pear-crate' ? 23 : 2))) problems.push('apple and pear crates');
    const olives = department.editors.find((e) => e.kind === 'olive-pack');
    if (olives.ids.length !== 238 || olives.floorCrates().length || Object.keys(olives.record()).length ||
        new Set(olives.ids.map((id) => olives.itemById(id).type)).size !== 17) problems.push('olive display');
    const fungi = department.editors.find((e) => e.kind === 'mushroom-crate');
    if (fungi.ids.length !== 12 || fungi.floorCrates().length || Object.keys(fungi.record()).length ||
        new Set(fungi.ids.map((id) => fungi.itemById(id).type)).size !== 10 ||
        fungi.itemById(fungi.ids[9]).type !== 'paris-white-500' ||
        !department.fixtures.find((item) => item.id === 'pumpkin-baskets')) problems.push('mushrooms and baskets');
    const tropical = department.editors.filter((e) => e.standId === 'tropical');
    const products = tropical.flatMap((e) => e.ids.map((id) => e.itemById(id).type));
    if (tropical.length !== 2 || new Set(products).size !== 18 || tropical.some((e) =>
      e.floorCrates().length || Object.keys(e.record()).length ||
      e.ids.length !== (e.kind === 'tropical-crate' ? 16 : 4))) problems.push('tropical display');
    const clementines = department.editors.filter((e) => e.standId === 'mandarins');
    if (clementines.length !== 2 || clementines.some((e) => e.floorCrates().length ||
        Object.keys(e.record()).length || e.ids.length !== (e.kind === 'clementine-crate' ? 12 : 6))) {
      problems.push('clementines and lower shelf');
    }
    const baskets = department.fixtures.filter((item) => item.id.startsWith('basket-'));
    for (const type of ['basket-avocadoBag', 'basket-litchiPack', 'basket-pineapple']) {
      if (baskets.filter((f) => f.type === type).length !== 1) problems.push(type);
    }
    const end = department.editors.filter((e) => e.standId === 'potatoes');
    const sizes = { 'bulb-crate': 4, 'bulb-half-crate': 16, 'bulb-lower-crate': 6 };
    if (end.length !== 3 || end.some((e) => e.ids.length !== sizes[e.kind] ||
        e.floorCrates().length || Object.keys(e.record()).length)) problems.push('potatoes, onions and garlic');
    const greens = department.editors.filter((e) => e.standId === 'greens');
    if (greens.length !== 2 || greens.some((e) => e.floorCrates().length ||
        e.ids.length !== (e.kind === 'choux-crate' ? 13 : 10))) problems.push('choux display');
    const soleil = department.editors.filter((e) => e.standId === 'vegetables');
    if (soleil.length !== 2 || soleil.some((e) => e.ids.length !== 12 || e.floorCrates().length ||
        Object.keys(e.record()).length) || !editor.entries.has('gift-baskets')) problems.push('summer vegetables');
    editor.dispose();
    tree.dispose();
    department.dispose();
    materials.dispose();
    return problems;
  });
  expect(result).toEqual([]);
});

async function prepareDecemberTour(page) {
  const previous = JSON.stringify({ ...defaultVisitLayout(), crates: { 'pastry-product-1:6': { x: 2, z: 3, yaw: 0 } } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const webgl = await page.evaluate((old) => {
    localStorage.setItem('rayon74.visit-layout', old);
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  }, previous);
  test.skip(!webgl, 'WebGL 2 is required for the tour');
  return { previous, errors };
}

async function observeGolden(page) {
  // Project actual mesh coordinates in the test browser. Nothing is added
  // to the application DOM to reveal the hidden interaction.
  await page.addInitScript(() => {
    const devtools = window.__THREE_DEVTOOLS__ ??= new EventTarget();
    window.goldenFrames = { world: 0, item: 0 };
    devtools.addEventListener('observe', ({ detail: scene }) => {
      if (!scene.isScene) return;
      const previous = scene.onAfterRender;
      scene.onAfterRender = (renderer, world, camera) => {
        previous.call(scene, renderer, world, camera);
        function project(v) {
          v.project(camera);
          const box = renderer.domElement.getBoundingClientRect();
          return [box.x + box.width * (1 + v.x) / 2, box.y + box.height * (1 - v.y) / 2];
        }
        function instancePoint(mesh, index) {
          const instance = mesh.matrix.clone();
          mesh.getMatrixAt(index, instance);
          return project(mesh.position.clone().setFromMatrixPosition(instance).applyMatrix4(mesh.matrixWorld));
        }
        if (!scene.children.some((child) => child.name === 'Rayon 74 • Décembre')) {
          const crate = scene.getObjectByName('blush-16');
          if (!crate) return;
          window.goldenFrames.item++;
          window.goldenOrbitReady = Boolean(crate.getObjectByName('Feuille de Golden'));
          window.goldenPoint = (index) => {
            let skin;
            crate.traverseVisible((mesh) => { if (mesh.geometry?.name === 'Fruit • goldenLocal') skin = mesh; });
            return instancePoint(skin, index);
          };
          return;
        }
        window.goldenRenderer = renderer;
        window.goldenOrbitReady = false;
        window.goldenFrames.world++;
        window.orchardPoint = (id, local) => {
          const crate = scene.getObjectByName(id);
          if (local) return project(crate.localToWorld(crate.position.clone().fromArray(local)));
          return instancePoint(crate.children.find((mesh) => mesh.geometry?.name.startsWith('Prix •')), 0);
        };
      };
    });
  });
}

test('December Golden inspection opens only from the price sign and preserves orbit, fullscreen and editing', async ({ page }, info) => {
  test.setTimeout(180_000);
  await observeGolden(page);
  const { previous, errors } = await prepareDecemberTour(page);
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.location().url + ' ' + message.text());
  });
  await page.goto('/#/visit/decembre?vue=pommesJaunesEtVertes');
  const canvas = page.locator('canvas.noel-canvas');
  const stage = page.locator('.noel-page');
  const edit = page.getByRole('button', { name: 'Mode déplacement', exact: true });
  await expect(canvas).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
  await expect(page.locator('.focus-pin, .focus-pins, [aria-label^="Examiner en 3D"]')).toHaveCount(0);
  const layout = () => page.evaluate(() => localStorage.getItem('rayon74.visit-layout.december-2026'));
  const start = await layout();
  const tap = async (x, y) => info.project.use.hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const point = (local, id = 'blush-16') => page.evaluate(([id, local]) => window.orchardPoint(id, local), [id, local]);
  const [x, y] = await point();
  for (const pos of [[0, .15, 0], [-.066, .176, .016], [.18, .128, .07]]) {
    await tap(...await point(pos));
    await expect(stage).not.toHaveAttribute('data-focus');
  }
  await tap(...await point(null, 'blush-15'));
  await expect(stage).not.toHaveAttribute('data-focus');
  if (info.project.name === 'desktop') {
    // Releasing a pending capture need not emit lostpointercapture.
    await page.evaluate(() => document.addEventListener('pointerdown', (event) => {
      event.target.releasePointerCapture(event.pointerId);
    }, { once: true }));
    await tap(x, y);
    await expect(stage).not.toHaveAttribute('data-focus');
    const normalCursor = await canvas.evaluate((el) => getComputedStyle(el).cursor);
    await page.mouse.move(x, y);
    await expect(canvas).toHaveCSS('cursor', normalCursor);
    await expect(canvas).not.toHaveAttribute('data-pin');
    await page.mouse.down();
    await page.mouse.move(x - 26, y - 4, { steps: 3 });
    await page.mouse.move(x, y);
    await page.mouse.up();
    await expect(stage).not.toHaveAttribute('data-focus');
    await page.getByRole('button', { name: 'Recentrer la vue' }).click();
    await page.getByRole('button', { name: 'À pied', exact: true }).click();
    await page.keyboard.press('ArrowDown');
  } else if (info.project.name === 'tablet-large') {
    // The mobile tour opens in viewport mode. A second touch on its
    // toolbar never reaches the WebGL canvas.
    const cdp = await page.context().newCDPSession(page);
    const heading = await page.locator('.noel-heading-actions').boundingBox();
    const first = { x, y, id: 1 };
    const second = { x: heading.x + 2, y: heading.y + heading.height / 2, id: 2 };
    try {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first, second] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await cdp.detach();
    }
    await expect(stage).not.toHaveAttribute('data-focus');
  }
  await tap(...await point());
  await expect(stage).toHaveAttribute('data-focus', /opening|inspect/, { timeout: 30_000 });
  await page.keyboard.press('Escape');
  await expect(stage).not.toHaveAttribute('data-focus', /.+/, { timeout: 30_000 });
  if (info.project.name === 'desktop') {
    await expect(page.getByRole('button', { name: 'À pied', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Vue libre', exact: true }).click();
    await page.locator('.room-views select').selectOption('pommesJaunesEtVertes');
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await edit.click();
  await tap(...await point([0, .15, 0]));
  await expect(page.locator('.noel-object-name strong')).toHaveText('Pomme Golden de Martigny');
  await expect(stage).not.toHaveAttribute('data-focus');
  await edit.click();
  await tap(...await point());
  await expect(stage).toHaveAttribute('data-focus', 'inspect', { timeout: 30_000 });
  await expect(edit).toBeHidden();
  await expect(page.locator('.noel-views')).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('+');
  await page.getByRole('button', { name: 'Réglages de l’effet' }).click();
  const settings = page.getByRole('complementary', { name: 'Réglages de l’effet' });
  await expect(settings.getByRole('slider')).toHaveCount(8);
  await settings.getByRole('slider', { name: 'Désaturation' }).press('Home');
  await expect(settings.getByRole('slider', { name: 'Désaturation' })).toHaveValue('0');
  await settings.getByRole('button', { name: 'Réinitialiser' }).click();
  await expect(settings.getByRole('slider', { name: 'Désaturation' })).toHaveValue('0.85');
  await page.getByRole('button', { name: 'Réglages de l’effet' }).click();
  const viewportOnly = info.project.use.hasTouch && !await page.evaluate(() => document.fullscreenEnabled);
  if (viewportOnly) {
    await page.locator('.focus-tools').getByRole('button', { name: 'Quitter le plein écran' }).click();
    await expect(stage).not.toHaveAttribute('data-fullscreen');
  }
  await page.locator('.focus-tools').getByRole('button', { name: 'Plein écran', exact: true }).click();
  await expect(stage).toHaveAttribute('data-fullscreen', viewportOnly ? 'viewport' : 'native');
  await noOverflow(page);
  await page.getByRole('button', { name: 'Fermer l’inspection' }).click();
  await expect(stage).not.toHaveAttribute('data-focus', /.+/, { timeout: 30_000 });
  await expect(stage).toHaveAttribute('data-fullscreen', /native|viewport/);
  await page.getByRole('button', { name: 'Quitter le plein écran' }).click();
  if (!info.project.use.hasTouch || viewportOnly) await expect(stage).not.toHaveAttribute('data-fullscreen');
  if (info.project.use.hasTouch) {
    if (viewportOnly) await page.getByRole('button', { name: 'Plein écran', exact: true }).click();
    await expect(stage).toHaveAttribute('data-fullscreen', 'viewport');
  }
  // Restoring the walking lens in free mode moves the sign by many pixels.
  await expect.poll(async () => {
    const [px, py] = await point();
    return Math.hypot(px - x, py - y);
  }, { timeout: 15_000 }).toBeLessThan(1);
  expect(await layout()).toBe(start);
  expect(await page.evaluate(() => localStorage.getItem('rayon74.visit-layout'))).toBe(previous);
  expect(errors).toEqual([]);
});

test('Golden galaxy launches from an apple, pauses without polling and gathers before exit', async ({ page }, info) => {
  test.setTimeout(150_000);
  await observeGolden(page);
  const { previous, errors } = await prepareDecemberTour(page);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/#/visit/decembre?vue=pommesJaunesEtVertes');
  const stage = page.locator('.noel-page'), tools = page.locator('.focus-tools');
  const tap = async ([x, y]) => info.project.use.hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const apple = () => page.evaluate(() => window.goldenPoint(49));
  const button = (name) => page.getByRole('button', { name, exact: true });
  await page.waitForSelector('.noel-canvas[data-ready=true]', { timeout: 90_000 });
  await tap(await page.evaluate(() => window.orchardPoint('blush-16')));
  await expect(stage).toHaveAttribute('data-focus', 'inspect', { timeout: 30_000 });
  await expect(button('Rassembler')).toHaveCount(0);
  const world = await page.evaluate(() => window.goldenFrames.world);
  const canvas = await page.locator('.noel-canvas').boundingBox();
  await tap([canvas.x + 19, canvas.y + canvas.height * .6]);
  await expect(tools).not.toHaveAttribute('data-galaxy');
  await tap(await apple());
  await expect(button('Couper le son')).toHaveAttribute('aria-pressed', 'true', { timeout: 10_000 });
  await expect(tools).toHaveAttribute('data-galaxy', 'orbit', { timeout: 40_000 });
  await button('Couper le son').click();
  await expect(button('Activer le son')).toHaveAttribute('aria-pressed', 'false');
  await button('Mettre en pause').click();
  await expect(button('Reprendre le mouvement')).toBeVisible();
  const frames = () => page.evaluate(() => window.goldenFrames.item);
  await page.waitForTimeout(170);
  const paused = await frames();
  await page.waitForTimeout(300);
  expect(await frames()).toBe(paused);
  await page.keyboard.press('ArrowRight');
  await expect.poll(frames).toBeGreaterThan(paused);
  await button('Agrandir l’objet').click();
  await button('Reprendre le mouvement').click();
  await expect.poll(frames).toBeGreaterThan(paused + 3);
  await button('Rassembler').click();
  await expect(tools).toHaveAttribute('data-galaxy', 'gather');
  await expect(button('Rassembler')).toHaveCount(0, { timeout: 25_000 });
  await expect(stage).toHaveAttribute('data-focus', 'inspect');
  expect(await page.evaluate(() => window.goldenFrames.world)).toBe(world);
  await tap(await apple());
  await expect(button('Rassembler')).toBeVisible();
  await button('Activer le son').click();
  await expect(button('Couper le son')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(stage).not.toHaveAttribute('data-focus', /.+/, { timeout: 25_000 });
  expect(await page.evaluate(() => localStorage.getItem('rayon74.visit-layout'))).toBe(previous);
  expect(errors).toEqual([]);
});

test('December navigation preserves the previous layout', async ({ page }, info) => {
  test.setTimeout(150_000);
  const { previous, errors } = await prepareDecemberTour(page);
  if (info.project.name === 'ipad-mini') {
    await page.goto('/#/visit/decembre?vue=door');
  } else {
    await page.getByRole('link', { name: /Visite virtuelle/ }).click();
    await expect(page).toHaveURL(/#\/visit\/decembre$/);
  }
  const canvas = page.locator('canvas.noel-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
  const views = page.getByRole('combobox', { name: 'Se placer dans le rayon' });
  const free = page.getByRole('button', { name: 'Vue libre', exact: true });
  if (info.project.use.hasTouch) {
    await expect(page.getByRole('button', { name: 'Vol', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(views).toHaveCount(0);
    await free.click();
  }
  if (info.project.name === 'ipad-mini') {
    await expect(views).toHaveValue('door');
    for (const spot of ['baies', 'muresEtGroseilles', 'raisinRose', 'kakis']) {
      await page.goto('/#/visit/decembre?vue=' + spot);
      if (spot === 'baies') {
        await expect(page.getByRole('button', { name: 'Vol', exact: true })).toHaveAttribute('aria-pressed', 'true');
        await expect(views).toHaveCount(0);
        await free.click();
      }
      await expect(views).toHaveValue(spot);
      await expect(canvas).toHaveAttribute('data-ready', 'true');
    }
    await views.selectOption('chilled');
    await page.getByRole('button', { name: 'Point de vue suivant' }).click();
    await expect(views).toHaveValue('sauces');
    for (const key of ['coupe', 'bio', 'eisberg', 'melanges', 'bioDetail', 'saucesDetail', 'from4M', 'pizzas',
      'olives', 'olivesNoires', 'olivesVertes', 'olivesMarinees', 'olivesDouces', 'olivesBio', 'olivesMaxi',
      'legumesDuSoleil', 'depuisCourgettes', 'depuisTomates', 'courgettes', 'courgettesBarquette', 'aubergines',
      'auberginesViolettes', 'poivrons', 'poivronsRouges', 'padron', 'tomates', 'tomatesGrappe', 'tomatesAnciennes',
      'tomatesDatterini', 'tomatesCerises', 'paniersDeChoux', 'cimeDiRapa',
      'choux', 'racines', 'feuilles', 'poireaux', 'poireauDetail', 'fenouil', 'brocoli', 'balance', 'cardons', 'emporter',
      'ilotEmporter', 'facadeEmporter', 'saladesEmporter', 'rayonSalades', 'duoSalades', 'rampon', 'laBianca',
      'bordSalades', 'etiquetteSalades', 'pileRampon', 'derriereBarquettes', 'hautSalades',
      'plongeeSalades', 'petitsPotsSalades', 'carottesSalades', 'avocatsSalades',
      'terreSalades', 'vegetarienneSalades', 'fermiereSalades', 'tabouleSalades', 'grecqueSalades',
      'fantaisieSalades', 'lentillesSalades', 'lamellesSalades', 'bolFruitSalades', 'bolCarottesSalades',
      'bolTomatesSalades', 'rouleauxSalades', 'saucesSalades', 'couvertsSalades',
      'chaudEmporter', 'pouletsRotis', 'demiPoulets', 'saucissesMoutarde',
      'cartePoulet', 'platsCote', 'bolsPesto', 'angleCouverts',
      'misesEnBouche', 'coffretsEmporter', 'miniBurgers', 'platsFacade',
      'escargotsEmporter', 'dessertsEmporter', 'fruitsDecoupes', 'crumbleEmporter',
      'angleBoissons', 'jusEnEventail', 'conveniencesEmporter', 'sandwichsEmporter',
      'casseroleEmporter', 'casseroleAtelier',
      'entreeAtelier', 'fondAtelier', 'depuisAtelier', 'sortieAtelier',
      'presseAtelier', 'planchaAtelier', 'fourAtelier', 'rotissoireAtelier', 'pouletsBroche', 'hotteAtelier',
      'plongeEntree', 'pesageAtelier', 'batteurAtelier', 'petitMateriel', 'tableAtelier', 'emballageAtelier', 'coupeLegumes',
      'faitoutAtelier', 'plongeAtelier', 'douchetteAtelier', 'laveVaisselle', 'chariotAtelier', 'planchesAtelier',
      'tableauAtelier', 'planningPrimeurs', 'planningTakeAway',
      'congesAtelier', 'releveAtelier', 'consignesAtelier', 'tachesAtelier', 'fichesAtelier', 'gifts',
      'champignons', 'champignonsEtCourges', 'courges',
      'tropical', 'fruitsDepuisCharrette', 'fruitsDepuisBalance', 'paniersExotiques', 'avocats', 'avocatsDuo',
      'mangues', 'manguePremium', 'physalis', 'melonsEtLitchis', 'litchis', 'kiwis', 'kiwisRouges', 'plantains',
      'bananes', 'bananesBio', 'bananesChiquita', 'balanceFruits',
      'verger', 'depuisLesPommes', 'depuisLesPoires', 'pommesBio', 'pommesVictor', 'galaEmballees',
      'pommesJaunesEtVertes', 'pommesBicolores', 'pommesJazz', 'poiresNashi', 'poiresConference',
      'poiresBrunes', 'poiresAbate', 'poiresDecana', 'poiresSuisses', 'poiresFred', 'paniersPoires',
      'pesee', 'ecranBalance', 'plateauBalance', 'imprimante', 'dosBalance',
      'balanceHerbes', 'balanceBaies', 'balanceAgrumes', 'sacsPommesDeTerre', 'sacsAil',
      'fixationSacs', 'sacsBananes', 'sacsPommes', 'sacsClementines', 'sacsChampignons', 'sacsCarottes',
      'panierMyrtilles', 'panierFilets', 'tressagePanier', 'filetsManor', 'detailFilets', 'kiwisEtPommes',
      'clementines', 'clementinesEtAgrumes', 'clementinesDepuisBaies', 'clementinesFeuilles', 'rameaux',
      'clementinesEspagne', 'mandarinesTacle', 'basClementines', 'arachidesSachets', 'filetsBio',
      'clementinesCorse', 'barquetteCorse', 'pommesDeTerre', 'depuisCarottes', 'coteBalance', 'pommesDeTerreVrac',
      'missMignonne', 'sacsPapier', 'raclette', 'oignons', 'oignonsRouges', 'filetsBioOignons', 'ail',
      'ailFrais', 'ailSec', 'ailNoir', 'basPommesDeTerre', 'patatesDouces', 'echalotes', 'filetsOignons']) {
      await views.selectOption(key);
      await expect(views).toHaveValue(key);
      await expect(canvas).toHaveAttribute('data-ready', 'true');
    }
    await views.selectOption('aisle');
    // Choosing a location inside Vue libre clears the bookmark, but keeps
    // the inspection mode until the user explicitly resumes navigation.
    await expect(page.getByRole('button', { name: 'Vue libre', exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(views).toHaveValue('aisle');
  const selectorBox = await views.boundingBox();
  if (info.project.use.hasTouch) {
    await expect(page.locator('.noel-page')).toHaveAttribute('data-fullscreen', 'viewport');
    expect(selectorBox.y + selectorBox.height).toBeLessThan((await canvas.boundingBox()).height / 2);
    await expect(page.getByText('Brouillon local')).toBeHidden();
  } else {
    expect(selectorBox.y + selectorBox.height).toBeLessThanOrEqual((await canvas.boundingBox()).y);
    await expect(page.getByText('Brouillon local')).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Mode HUD', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Point de vue suivant' }).click();
  await expect(views).toHaveValue('cross');
  await page.getByRole('button', { name: 'À pied', exact: true }).click();
  await expect(page.getByRole('button', { name: 'À pied', exact: true })).toHaveAttribute('aria-pressed', 'true');
  if (info.project.use.hasTouch) {
    await expect(page.locator('.room-views')).toHaveCount(0);
    await free.click();
  }
  await views.selectOption('door');
  if (info.project.use.hasTouch) {
    await page.getByRole('button', { name: 'À pied', exact: true }).click();
    await expect(page.getByRole('button', { name: 'À pied', exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  await page.keyboard.press('ArrowUp');
  await page.getByRole('button', { name: 'Vue de dessus' }).click();
  if (info.project.use.hasTouch) {
    await expect(page.locator('.room-views')).toHaveCount(0);
    await free.click();
  }
  await views.selectOption('apples');
  await expect(page.getByRole('button', { name: 'Vue libre', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await noOverflow(page);
  const operations = page.getByLabel('Actions de la scène', { exact: true });
  await operations.click();
  await expect(page.getByText('Voir les cloisons de réserve')).toHaveCount(0);
  await expect(page.getByText('Ouvrir le plan de décembre')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ancienne visite avec statistiques' })).toBeVisible();
  await operations.click();
  expect(await page.evaluate(() => localStorage.getItem('rayon74.visit-layout'))).toBe(previous);
  expect(errors).toEqual([]);
});

test('December Take Away exchanges visible bowls through the glass and restores only this case', async ({ page }, info) => {
  test.setTimeout(150_000);
  const { previous, errors } = await prepareDecemberTour(page);
  const touch = info.project.use.hasTouch;
  const view = 'rayonSalades';
  const spot = roomViews()[view];
  const button = name => page.getByRole('button', { name, exact: true });
  const canvas = page.locator('canvas.noel-canvas');
  const ready = () => expect(canvas).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
  const name = page.locator('.noel-object-name strong');
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('rayon74.visit-layout.december-2026')));
  const upload = async layout => {
    await page.locator('input[type=file]').setInputFiles({
      name: 'decembre.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(layout)),
    });
    await confirm(page, 'Importer la disposition');
  };
  await page.goto('/#/visit/decembre?vue=' + view);
  await ready();
  // Project from the published lens rather than guessing device pixels.
  const { PerspectiveCamera, Vector3 } = await import('three');
  async function front(column) {
    const box = await canvas.boundingBox();
    const aspect = box.width / box.height;
    const eye = new Vector3(...spot.eye), target = new Vector3(...spot.target);
    const fit = 360 / Math.PI * Math.atan(spot.frameWidth / (2 * eye.distanceTo(target) * aspect));
    const camera = new PerspectiveCamera(Math.min(122,Math.max(spot.fov,fit)), aspect, .023, 68);
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const point = new Vector3(eye.x + 1.1 - (.596 + .192 * column), .659, eye.z + 1.355).project(camera);
    return [box.x + (1+point.x)*box.width/2, box.y + (1-point.y)*box.height/2];
  }
  const choose = async i => {
    const point = await front(i);
    if (touch) await page.touchscreen.tap(...point);
    else await page.mouse.click(...point);
  };
  await choose(0);
  await expect(page.locator('.noel-page')).not.toHaveAttribute('data-focus', /.+/);
  await expect(name).toHaveCount(0);
  await button('Mode déplacement').click();
  const legacy = { ...defaultDecemberLayout(), crates: {
    [saladIds[0]]: { slot: saladSlots[1].id, yaw: 0 }, [saladIds[1]]: { slot: saladSlots[0].id, yaw: 0 },
  } };
  await upload(legacy);
  for (const [i,title] of ['Salade de la terre', 'Salade végétarienne', 'Rampon & lard · 1',
    'La Fermière · 270 g', 'La Bianca · 1', 'Avocat aux crevettes'].entries()) {
    await choose(i);
    await expect(name).toHaveText(title);
  }
  async function exchange(a,b) {
    if (touch) {
      await choose(a);
      await button('Déplacer').tap();
      await choose(b);
    } else {
      await page.mouse.move(...await front(a));
      await page.mouse.down();
      await page.mouse.move(...await front(b),{steps:5});
      await expect(page.locator('.noel-placement-note').filter({ hasText: 'Échanger avec' })).toBeVisible();
      await page.mouse.up();
    }
  }
  await exchange(0,1);
  const first = await saved();
  expect(first.crates['takeaway-terre-1'].slot).toBe('ta3-1-192-1:2');
  expect(first.crates['takeaway-estivale-1'].slot).toBe('ta3-1-0-1:2');
  await exchange(1,2);
  const next = await saved();
  expect(next.crates['takeaway-terre-1'].slot).toBe('ta3-1-384-1:2');
  expect(next.crates['takeaway-rampon-004'].slot).toBe('ta3-1-192-1:2');
  await button('Annuler la dernière modification').click();
  expect(await saved()).toEqual(first);
  await button('Rétablir la modification annulée').click();
  expect(await saved()).toEqual(next);
  await upload({ ...next, crates: { ...next.crates, 'takeaway-rampon-004': { slot:'ta3-1-384-1:2' } } });
  await expect(page.getByText('Ce fichier de disposition est illisible ou incompatible.')).toBeVisible();
  expect(await saved()).toEqual(next);
  await page.reload();
  await ready();
  await button('Mode déplacement').click();
  await choose(2);
  await expect(name).toHaveText('Salade de la terre');
  await button('Plan des salades').click();
  const plan = page.getByRole('dialog',{ name:'Plan des salades' });
  const level = n => plan.getByRole('button',{ name:'Étagère ' + n, exact:true }).click();
  const pack = id => plan.locator('[data-item="takeaway-' + id + '"]');
  const empty = id => plan.locator('[data-slot="ta2-' + id + '"]:not([data-item])');
  await button('Changer d’article').click();
  await level(2);
  await pack('taboule-2').click();
  await level(1);
  await expect(empty('1-1152-4')).toHaveCount(0);
  await expect(empty('1-1152-3')).toHaveAttribute('aria-disabled','true');
  await level(4);
  await empty('4-960-2').click();
  expect((await saved()).crates['takeaway-taboule-2'].slot).toBe('ta3-4-960-2:1');
  await button('Changer d’article').click();
  await level(1);
  await pack('terre-1').click();
  await expect(pack('gauge-avocado-2')).toHaveAttribute('aria-disabled','true');
  await level(2);
  await empty('2-0-3').click();
  expect((await saved()).crates['takeaway-terre-1'].slot).toBe('ta3-2-0-3:1');
  await button('Changer d’article').click();
  await level(3);
  await pack('gauge-square-1').click();
  await level(4);
  await pack('square-7').click();
  expect((await saved()).crates['takeaway-gauge-square-1'].slot).toBe('ta3-4-1276-1:1');
  expect((await saved()).crates['takeaway-square-7'].slot).toBe('ta3-3-496-1:1');
  await button('Changer d’article').click();
  await level(3);
  await pack('carottes250-1').click();
  await expect(plan.getByRole('button',{ name:'Empiler' })).toHaveCount(0);
  for (let k=0; k<3; k++) await plan.getByRole('button',{name:'Annuler la dernière modification'}).click();
  expect(await saved()).toEqual(next);
  await button('Retour à la vitrine').click();
  await page.getByLabel('Actions de la scène', { exact: true }).click();
  const reset = 'Rétablir les salades à emporter';
  await button(reset).click();
  await confirm(page,reset);
  expect(await saved()).toEqual(legacy);
  await button('Annuler la dernière modification').click();
  expect(await saved()).toEqual(next);
  expect(await page.evaluate(() => localStorage.getItem('rayon74.visit-layout'))).toBe(previous);
  expect(errors).toEqual([]);
});

test('Take Away opens a specific top salad through glass, protects edits and restores the live tour', async ({ page }, info) => {
  test.setTimeout(165_000);
  const { errors } = await prepareDecemberTour(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const touch = info.project.use.hasTouch;
  const btn = name => page.getByRole('button', {name,exact:true});
  const act = node => touch ? node.tap() : node.click();
  page.on('console', message => {
    if (/GL_INVALID|WebGL: INVALID_OPERATION/.test(message.text())) errors.push(message.text());
  });
  const panel = page.locator('.dish-panel');
  const views = page.getByRole('combobox',{name:'Se placer dans le rayon'});
  const canvas = page.locator('.noel-canvas');
  const store = () => page.evaluate(()=>localStorage.getItem('rayon74.visit-layout.december-2026'));
  const { PerspectiveCamera, Vector3 } = await import('three');
  await page.goto('/#/visit/decembre?vue=rayonSalades');
  await expect(canvas).toHaveAttribute('data-ready','true',{timeout:90_000});
  async function tap(column) {
    const spot = roomViews().rayonSalades, box = await canvas.boundingBox();
    const eye = new Vector3(...spot.eye), aim = new Vector3(...spot.target);
    const aspect = box.width/box.height;
    const fit = 360/Math.PI * Math.atan(spot.frameWidth/(2*eye.distanceTo(aim)*aspect));
    const camera = new PerspectiveCamera(Math.min(122,Math.max(spot.fov,fit)),aspect,.023,68);
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    const p = new Vector3(eye.x+1.1-(.596+.192*column),.659,eye.z+1.355).project(camera);
    const x = box.x+(1+p.x)*box.width/2, y = box.y+(1-p.y)*box.height/2;
    if (touch) await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
  }
  const original = await store();
  await tap(0);
  await expect(panel).toHaveCount(0);
  await tap(2);
  await expect(panel).toHaveAttribute('data-dish','rampon');
  await act(btn('Retour au rayon'));
  await expect(panel).toHaveCount(0);
  for(const [column,type,group] of [[2,'rampon','walnut'],[4,'bianca','mozzarella']]) {
    await tap(column);
    await expect(panel).toHaveAttribute('data-dish',type);
    await expect(panel).toHaveAttribute('data-phase','closed',{timeout:25_000});
    await act(btn('Ouvrir'));
    for(let j=0;j<8;j++)await act(btn('Suite'));
    await expect(panel).toHaveAttribute('data-phase','open');
    await act(btn('Voir les ingrédients'));
    for(let j=0;j<6;j++)await act(btn('Suite'));
    await expect(panel).toHaveAttribute('data-phase','airborne');
    await act(panel.locator('[data-group="'+group+'"]'));
    await expect(panel).toHaveAttribute('data-group-focus',group);
    const viewport = page.viewportSize();
    await page.setViewportSize({ width:viewport.height, height:viewport.width });
    await expect(panel).toHaveAttribute('data-group-focus',group);
    await expect(btn('Vue d’ensemble')).toBeInViewport();
    await page.setViewportSize(viewport);
    await act(btn('Vue d’ensemble'));
    await act(btn('Rassembler'));
    for(let j=0;j<6;j++)await act(btn('Suite'));
    await expect(panel).toHaveAttribute('data-phase','open');
    await act(btn('Refermer'));
    for(let j=0;j<8;j++)await act(btn('Suite'));
    await expect(panel).toHaveAttribute('data-phase','closed');
    await act(btn('Retour au rayon'));
    await expect(panel).toHaveCount(0);
    await expect(views).toHaveValue('rayonSalades');
    expect(await store()).toBe(original);
  }
  await act(btn('Mode déplacement'));
  await tap(2);
  await expect(panel).toHaveCount(0);
  await expect(page.locator('.noel-object-name strong')).toHaveText(/Rampon/);
  await act(btn('Plan des salades'));
  const map = page.locator('.salad-plan');
  await act(map.locator('[data-item="takeaway-bianca-006"]'));
  await act(btn('Retour à la vitrine'));
  await act(btn('Mode déplacement'));
  const saved = await store();
  expect(JSON.parse(saved).crates['takeaway-rampon-004'].slot).toBe('ta3-1-768-1:2');
  await tap(2);
  await expect(panel).toHaveAttribute('data-dish','bianca');
  await expect(panel).toHaveAttribute('data-phase','closed',{timeout:25_000});
  await page.goto('/#/visit/decembre?vue=pileRampon');
  await act(btn('Retour au rayon'));
  await expect(views).toHaveValue('pileRampon');
  expect(await store()).toBe(saved);
  await act(btn('Mode déplacement'));
  await act(btn('Annuler la dernière modification'));
  expect(JSON.parse(await store()).crates).toEqual({});
  expect(errors).toEqual([]);
});

test('December imports stay local and restores are independent across produce stands', async ({ page }) => {
  test.setTimeout(150_000);
  const { previous, errors } = await prepareDecemberTour(page);
  await page.goto('/#/visit/decembre?vue=tropical');
  await expect(page.locator('canvas.noel-canvas')).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
  const views = page.getByRole('combobox', { name: 'Se placer dans le rayon' });
  const operations = page.getByLabel('Actions de la scène', { exact: true });
  await page.getByRole('button', { name: 'Mode déplacement', exact: true }).click();
  await expect(views).toHaveValue('tropical');
  const file = page.locator('input[type=file]');
  const upload = async (text) => {
    await file.setInputFiles({ name: 'plan.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await confirm(page, 'Importer la disposition');
  };
  await upload(previous);
  await expect(page.getByText('Ce fichier de disposition est illisible ou incompatible.')).toBeVisible();
  const pose = { x: 7.63, z: 11.31, yaw: 0.12 };
  const draft = { ...defaultDecemberLayout(), fixtures: { 'berry-basket': pose } };
  await upload(JSON.stringify({ ...draft, fixtures: { ...draft.fixtures, 'local-sign': pose, 'copy-1': pose },
    copies: { 'copy-1': 'tropical-sign' } }));
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('rayon74.visit-layout.december-2026')));
  expect(await saved()).toEqual(draft);
  await page.getByRole('button', { name: 'Annuler la dernière modification' }).click();
  expect(await saved()).toEqual(defaultDecemberLayout());
  await page.getByRole('button', { name: 'Rétablir la modification annulée' }).click();
  expect(await saved()).toEqual(draft);

  // A reserve case is taller than the lower shelf. The salad swap also
  // becomes invalid if both bowls occupy the same layer of the stack.
  const moet = 'sushi-moet-reserve-1-1', leon = 'sushi-leon-reserve-0-1-1';
  const badGift = { [moet]: { slot: leon + '-slot' }, [leon]: { slot: moet + '-slot' } };
  const gifts = { 'sushi-or-1-2': { slot: 'sushi-lait-1-2-slot' }, 'sushi-lait-1-2': { slot: 'sushi-or-1-2-slot' } };
  const bowls = { 'takeaway-rampon-004': { slot: 'ta3-1-768-1:2' }, 'takeaway-bianca-006': { slot: 'ta3-1-384-1:2' } };
  const badBowl = { ...bowls, 'takeaway-rampon-004': bowls['takeaway-bianca-006'] };
  for (const crates of [{ ...badGift, ...bowls }, { ...gifts, ...badBowl }, { ...badGift, ...badBowl }]) {
    await upload(JSON.stringify({ ...defaultDecemberLayout(), crates }));
    await expect(page.getByText('Ce fichier de disposition est illisible ou incompatible.')).toBeVisible();
    expect(await saved()).toEqual(draft);
    await page.getByRole('button', { name: 'Annuler la dernière modification' }).click();
    expect(await saved()).toEqual(defaultDecemberLayout());
    await page.getByRole('button', { name: 'Rétablir la modification annulée' }).click();
    expect(await saved()).toEqual(draft);
  }
  await upload(JSON.stringify({ ...draft, crates: { ...gifts, ...bowls } }));
  expect((await saved()).crates).toMatchObject({ ...gifts, ...bowls });
  await page.getByRole('button', { name: 'Annuler la dernière modification' }).click();
  expect(await saved()).toEqual(draft);

  // Older December exports have the same revision but a smaller coffee machine.
  const rotated = { x: 18.416, z: 10.41, yaw: -5 * Math.PI / 12 };
  const wine = { x: -2.497, z: 1.372, yaw: Math.PI / 2 };
  const carrot = { x: -4.5, z: 1.298, yaw: Math.PI };
  const legacy = {
    ...draft, fixtures: { ...draft.fixtures, nespresso: rotated, 'noel-wine': wine },
    crates: { 'copy-carrot': carrot }, copies: { 'copy-carrot': 'carrot-loose-a' },
  };
  await upload(JSON.stringify(legacy));
  const corrected = await saved();
  expect(corrected.fixtures['noel-wine']).toEqual({ ...wine, z: expect.closeTo(1.452, 6) });
  expect(corrected.crates['copy-carrot']).toEqual({ ...carrot, z: expect.closeTo(1.378, 6) });
  expect(corrected.copies).toEqual(legacy.copies);
  expect(corrected.fixtures.nespresso).toMatchObject({ z: rotated.z, yaw: rotated.yaw });
  expect(corrected.fixtures.nespresso.x).toBeLessThan(rotated.x);
  expect(corrected.fixtures['berry-basket']).toEqual(pose);
  await page.getByRole('button', { name: 'Annuler la dernière modification' }).click();
  expect(await saved()).toEqual(draft);
  await page.getByRole('button', { name: 'Rétablir la modification annulée' }).click();
  expect(await saved()).toEqual(corrected);
  // A failed second repair must roll back the first one and preserve history.
  const invalid = { ...legacy, fixtures: { nespresso: { x: 100, z: 100, yaw: 0 } } };
  await upload(JSON.stringify(invalid));
  await expect(page.getByText('Ce fichier de disposition est illisible ou incompatible.')).toBeVisible();
  expect(await saved()).toEqual(corrected);
  await page.getByRole('button', { name: 'Annuler la dernière modification' }).click();
  expect(await saved()).toEqual(draft);

  const crates = {
    'choux-navet-1:1:1': { slot: 'choux:2:1:1', yaw: 0 }, 'choux-rouge-2:1:1': { slot: 'choux:1:1:1', yaw: 0 },
    'choux-poireau-5:2:1': { slot: 'choux:6:2:1', yaw: 0 }, 'choux-fenouil-6:2:1': { slot: 'choux:5:2:1', yaw: 0 },
  };
  const fruitCrates = {
    'tropical-hass-2:1:1': { slot: 'tropical:3:2:1', yaw: 0 }, 'tropical-premium-3:2:1': { slot: 'tropical:2:1:1', yaw: 0 },
    'tropical-mini-9:1:1': { slot: 'tropical:5:1:2', yaw: 0 }, 'tropical-grenade-5:1:2': { slot: 'tropical:9:1:1', yaw: 0 },
  };
  const endCrates = {
    'calabria-clementines:1:1': { slot: 'clementines:1:5', yaw: 0 },
    'espagne-clementines:1:5': { slot: 'clementines:1:1', yaw: 0 },
    'alixBio-clementines:3:4': { slot: 'clementines:3:5', yaw: 0 },
    'corse-clementines:3:5': { slot: 'clementines:3:4', yaw: Math.PI },
  };
  const orchard = {
    'verger-galaBio': { slot: '1:1:1', yaw: 0 }, 'verger-pommeJauneBio': { slot: '1:1:2', yaw: 0 },
    'red-14': { slot: '2:12', yaw: 0 }, 'swiss-24': { slot: '2:2', yaw: Math.PI },
  };
  const soleilCrates = {
    'courgette-soleil:1:1': { slot: 'soleil:9:1', yaw: 0 },
    'grappe-soleil:9:1': { slot: 'soleil:1:1', yaw: Math.PI },
    'violetta-soleil:3:2': { slot: 'soleil:6:1', yaw: 0 },
    'vert-soleil:6:1': { slot: 'soleil:3:2', yaw: 0 },
  };
  const mixed = { ...draft, crates: { ...crates, ...fruitCrates, ...endCrates, ...orchard, ...soleilCrates } };
  const withCitrus = { ...mixed, crates: {
    ...mixed.crates,
    'orangeFilet-agrumes:2:8': { slot: 'agrumes:1:9', yaw: Math.PI },
    'lime-agrumes:1:9': { slot: 'agrumes:2:8', yaw: 0 },
  } };
  const bulbCrates = {
    'bulbes-racletteVrac-1:1:1': { slot: 'bulbes:2:1:1', yaw: 0 },
    'bulbes-mignonne-2:1:1': { slot: 'bulbes:1:1:1', yaw: Math.PI },
    'bulbes-ailNoir-6:2:2': { slot: 'bulbes:5:2:2', yaw: 0 },
    'bulbes-ailSec-5:2:2': { slot: 'bulbes:6:2:2', yaw: 0 },
    'bulbes-patateDouce-1:3:1': { slot: 'bulbes:4:3:1', yaw: 0 },
    'bulbes-sunions-4:3:1': { slot: 'bulbes:1:3:1', yaw: Math.PI },
  };
  const withBulbs = { ...withCitrus, crates: { ...withCitrus.crates, ...bulbCrates } };
  await upload(JSON.stringify(withBulbs));
  expect(await saved()).toEqual(withBulbs);
  const restoreBulbes = 'Rétablir les caisses du stand de pommes de terre';
  await operations.click();
  await page.getByRole('button', { name: restoreBulbes }).click();
  await confirm(page, restoreBulbes);
  expect(await saved()).toEqual(withCitrus);
  // Opening a second direct link in this tab must keep the editor and
  // history alive, including the unrelated stands in the draft.
  await page.goto('/#/visit/decembre?vue=filetsOranges');
  await expect(views).toHaveValue('filetsOranges');
  await operations.click();
  const restoreCitrus = 'Rétablir les caisses d’agrumes';
  await page.getByRole('button', { name: restoreCitrus }).click();
  await confirm(page, restoreCitrus);
  expect(await saved()).toEqual(mixed);
  await page.getByRole('button', { name: 'Annuler la dernière modification' }).click();
  expect(await saved()).toEqual(withCitrus);
  await page.goto('/#/visit/decembre?vue=tropical');
  await expect(views).toHaveValue('tropical');
  await page.getByRole('button', { name: 'Rétablir la modification annulée' }).click();
  expect(await saved()).toEqual(mixed);
  await operations.click();
  const restoreSoleil = 'Rétablir les caisses de légumes du soleil';
  await page.getByRole('button', { name: restoreSoleil }).click();
  await confirm(page, restoreSoleil);
  expect(await saved()).toEqual({ ...draft, crates: { ...crates, ...fruitCrates, ...endCrates, ...orchard } });
  await operations.click();
  const restoreOrchard = 'Rétablir les caisses de pommes et de poires';
  await page.getByRole('button', { name: restoreOrchard }).click();
  await confirm(page, restoreOrchard);
  expect(await saved()).toEqual({ ...draft, crates: { ...crates, ...fruitCrates, ...endCrates } });
  await operations.click();
  const restoreClementines = 'Rétablir les caisses du stand de clémentines';
  await page.getByRole('button', { name: restoreClementines }).click();
  await confirm(page, restoreClementines);
  expect(await saved()).toEqual({ ...draft, crates: { ...crates, ...fruitCrates } });
  await operations.click();
  const restoreTropical = 'Rétablir les caisses de fruits exotiques';
  await page.getByRole('button', { name: restoreTropical }).click();
  await confirm(page, restoreTropical);
  expect(await saved()).toEqual({ ...draft, crates });
  await operations.click();
  const restoreChoux = 'Rétablir les caisses du stand de choux';
  await page.getByRole('button', { name: restoreChoux }).click();
  await confirm(page, restoreChoux);
  expect(await saved()).toEqual(draft);
  await operations.click();
  await page.getByRole('button', { name: 'Rétablir le plan de décembre' }).click();
  await confirm(page, 'Rétablir le plan de décembre');
  expect(await saved()).toEqual(defaultDecemberLayout());
  await expect(views).toHaveValue('tropical');
  expect(await page.evaluate(() => localStorage.getItem('rayon74.visit-layout'))).toBe(previous);
  expect(errors).toEqual([]);
});

test('the salad HUD follows original crates in the tour and after loading a swap', async ({ page }, info) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/visit');
  const webgl = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    return Boolean(gl?.getShaderPrecisionFormat(gl.VERTEX_SHADER, gl.HIGH_FLOAT));
  });
  test.skip(!webgl, 'WebGL 2 is required for the tour');

  const toggle = page.getByRole('button', { name: 'Mode HUD', exact: true });
  const salads = page.getByRole('button', { name: 'Se placer près des salades et des champignons' });
  const target = (id) => page.locator(`button[data-hud-target="${id}"]`);
  const card = page.locator('.hud-card');
  const close = card.getByRole('button', { name: 'Fermer la fiche produit' });
  const activate = (button) => info.project.use.hasTouch ? button.tap() : button.click();
  const center = (id) => target(id).evaluate((node) => [Math.round(parseFloat(node.style.left)), Math.round(parseFloat(node.style.top))]);

  async function visitSalads() {
    await confirm(page, 'Compris');
    await expect(toggle).toBeEnabled({ timeout: 60_000 });
    await activate(salads);
    await activate(toggle);
  }

  await visitSalads();
  const targets = page.locator('button[data-hud-target^="salad-"]');
  await expect(targets).toHaveCount(18);
  const identities = await targets.evaluateAll((nodes) => nodes.map(({ dataset }) => [dataset.hudTarget, dataset.hudProduct]));
  expect(identities.map(([id]) => id).sort()).toEqual([...saladIds].sort());
  expect(new Set(identities.map(([, product]) => product)).size).toBe(17);
  await expect(page.locator('button[data-hud-target^="mushroom-"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Vue libre', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(targets.filter({ visible: true })).toHaveCount(18);
  await page.locator('.noel-stage').scrollIntoViewIfNeeded();
  await expect.poll(() => targets.evaluateAll((nodes) => nodes.filter((node) => {
    const { x, y, width, height } = node.getBoundingClientRect();
    return document.elementFromPoint(x + width / 2, y + height / 2)?.closest('button') === node;
  }).length)).toBe(18);

  const pair = ['salad-romaine', 'salad-lamb'];
  const positions = await Promise.all(pair.map(center));
  expect(positions[0]).not.toEqual(positions[1]);

  for (const id of ['salad-trio-back', 'salad-trio-front']) {
    await expect(target(id)).toHaveAttribute('data-hud-product', 'salad-trio-living');
    await activate(target(id));
    await expect(card.getByRole('heading', { name: 'Salade Trio Living', exact: true })).toBeVisible();
    await activate(close);
    await activate(salads);
  }

  const walk = page.getByRole('button', { name: 'À pied', exact: true });
  await activate(walk);
  await activate(salads);
  await expect(walk).toHaveAttribute('aria-pressed', 'true');
  await activate(target('salad-trio-front'));
  await expect(card.getByRole('heading', { name: 'Salade Trio Living', exact: true })).toBeVisible();

  const layout = defaultVisitLayout();
  layout.crates = Object.fromEntries(pair.map((id, index) => [id, { slot: saladSlots[saladIds.indexOf(pair[1 - index])].id }]));
  await page.evaluate((saved) => localStorage.setItem('rayon74.visit-layout', JSON.stringify(saved)), layout);
  await page.reload();
  await visitSalads();
  await expect.poll(() => Promise.all(pair.map(center))).toEqual([...positions].reverse());
  await activate(target('salad-romaine'));
  await expect(card.getByRole('heading', { name: 'Laitue romaine', exact: true })).toBeVisible();
});

test('the loss overview regroups the imported arrangement and saves thresholds across HUD modes', async ({ page }) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/visit');
  const webgl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
  test.skip(!webgl, 'WebGL 2 is required for the tour');

  await confirm(page, 'Compris');
  const overview = page.getByRole('button', { name: 'Pertes · 30 j', exact: true });
  const detail = page.getByRole('button', { name: 'Mode HUD', exact: true });
  const edit = page.getByRole('button', { name: 'Mode déplacement', exact: true });
  const carrots = page.locator('[data-loss-targets^="carrot"]');
  const loose = page.locator('[data-loss-product="carrot-loose"]');
  const high = page.getByRole('group', { name: 'Seuil haut', exact: true });
  await expect(overview).toBeEnabled({ timeout: 60_000 });
  await overview.click();
  await expect(carrots).toHaveCount(6);
  await expect(loose).toHaveText(/— · Carottes en vrac/);
  await expect(page.locator('[data-loss-product="salad-trio-living"]'))
    .toHaveAttribute('data-loss-targets', 'salad-trio-back salad-trio-front');
  await high.getByRole('button', { name: 'Augmenter le seuil haut' }).press('ArrowUp');
  await expect(high.locator('output')).toHaveText('21 %');
  await detail.click();
  await expect(overview).toHaveAttribute('aria-pressed', 'false');
  await expect(high).toBeHidden();
  await overview.click();
  await expect(detail).toHaveAttribute('aria-pressed', 'false');
  await expect(high.locator('output')).toHaveText('21 %');
  await noOverflow(page);

  await edit.click();
  await expect(overview).toHaveAttribute('aria-pressed', 'false');
  const layout = defaultVisitLayout();
  layout.crates = { 'carrot-loose-b': { slot: cells[4].id }, 'carrot-bunch': { slot: cells[6].id } };
  await page.locator('input[type=file]').setInputFiles({
    name: 'layout.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(layout)),
  });
  await confirm(page, 'Importer la disposition');
  await overview.click();
  await expect(edit).toHaveAttribute('aria-pressed', 'false');
  await expect(carrots).toHaveCount(7);
  await expect(loose).toHaveCount(2);
  await edit.click();
  await page.getByRole('button', { name: 'Annuler la dernière modification', exact: true }).click();
  await overview.click();
  await expect(carrots).toHaveCount(6);
  await overview.click();
  await expect(carrots).toHaveCount(0);
});

test('AI badges animate and the cards respect reduced motion', async ({ page }, info) => {
  await page.goto('/');
  const cards = page.getByRole('article').filter({ has: page.getByText('IA', { exact: true }) });
  await expect(cards.getByRole('heading')).toHaveText([
    'Commandes automatiques par IA', 'Posez toutes vos questions', 'Réassort des olives',
  ]);
  const card = cards.first();
  const badge = card.getByText('IA', { exact: true });
  await expect(badge).toHaveCSS('animation-duration', '3.6s');
  await expect(badge).toHaveCSS('animation-iteration-count', 'infinite');
  if (info.project.name === 'desktop') {
    await card.hover();
    await expect(card).toHaveCSS('animation-duration', '0.44s');
    await expect(card).toHaveCSS('animation-iteration-count', '1');
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(badge).toHaveCSS('animation-name', 'none');
  await expect(card).toHaveCSS('animation-name', 'none');
});

test('unsaved draft blocks Accueil and browser Back, with cancel and discard', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Herbes fraîches/ }).click();
  await openEditor(page);
  await chooseHerb(page, 'Basilic');
  await page.locator('.slot').first().click();
  await filled(page, 37);
  await page.getByRole('link', { name: 'Accueil', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Abandonner les modifications ?');
  await confirm(page, 'Annuler');
  await filled(page, 37);
  await page.getByRole('link', { name: 'Rayon 74 · Fruits et légumes · Accueil' }).click();
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Abandonner les modifications ?');
  await confirm(page, 'Annuler');
  await filled(page, 37);
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeVisible();
  await confirm(page, 'Annuler');
  await expect(page).toHaveURL(/#\/herbs$/);
  await filled(page, 37);
  await page.goBack();
  await confirm(page, 'Abandonner les modifications');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les outils du rayon');
  await page.goForward();
  await filled(page, 36);
  await openEditor(page);
  await filled(page, 36);
  await chooseHerb(page, 'Basilic');
  await page.locator('.slot').first().click();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByText('Modèle enregistré.', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Accueil', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('link', { name: /Herbes fraîches/ }).click();
  await filled(page, 36);
  await openEditor(page);
  await filled(page, 37);
});

test('template operations preserve independent copies and the published snapshot', async ({ page }) => {
  await page.goto('/#/herbs');
  await openEditor(page);
  await page.locator('.slot').first().click();
  await filled(page, 36); // No herb selected initially.
  await chooseHerb(page, 'Basilic');
  await page.locator('.slot').first().click();
  await filled(page, 37);
  await page.locator('.slot').first().click();
  await filled(page, 36);
  await templateAction(page, 'Dupliquer');
  await page.getByLabel('Nom du modèle', { exact: true }).fill('Copie de contrôle');
  await confirm(page, 'Dupliquer');
  await expect(page.getByText('Copie créée.', { exact: true })).toBeVisible();
  await page.locator('.slot').first().click();
  await filled(page, 37);
  await templateAction(page, 'Renommer');
  await page.getByLabel('Nom du modèle', { exact: true }).fill('Plan du matin');
  await confirm(page, 'Renommer');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByText('Modèle enregistré.', { exact: true })).toBeVisible();
  await selectTemplate(page, 'Journée normale');
  await filled(page, 36);
  await selectTemplate(page, 'Forte demande');
  await filled(page, 48);
  await page.getByRole('button', { name: /^(Consultation|Plan)$/ }).click();
  await filled(page, 36);
  await openEditor(page);
  await selectTemplate(page, 'Plan du matin');
  await filled(page, 37);
  await page.getByRole('button', { name: 'Appliquer au présentoir', exact: true }).click();
  await expect(page.getByText('Plan appliqué au présentoir.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tout vider', exact: true }).click();
  await confirm(page, 'Annuler');
  await filled(page, 37);
  await page.getByRole('button', { name: 'Tout vider', exact: true }).click();
  await confirm(page, 'Tout vider');
  await filled(page, 0);
  await page.getByRole('button', { name: 'Réinitialiser les modifications', exact: true }).click();
  await confirm(page, 'Abandonner les modifications');
  await filled(page, 37);
  await page.getByRole('button', { name: 'Vider la case', exact: true }).click();
  await page.locator('.slot').first().click();
  await filled(page, 36);
  await templateAction(page, 'Supprimer');
  await confirm(page, 'Annuler');
  await expect(page.locator('.stand-heading h2')).toHaveText('Plan du matin');
  await templateAction(page, 'Supprimer');
  await confirm(page, 'Supprimer');
  await expect(page.getByText('Modèle supprimé.', { exact: true })).toBeVisible();
  await page.reload();
  await filled(page, 37);
  await expect(page.locator('.stand-heading h2')).toHaveText('Plan du matin');
  await openEditor(page);
  await templateAction(page, 'Nouveau');
  await page.getByLabel('Nom du modèle', { exact: true }).fill('Modèle vide');
  await confirm(page, 'Créer');
  await filled(page, 0);
});

test('responsive picker, grid and counters remain usable', async ({ page }, info) => {
  await page.goto('/#/herbs');
  await openEditor(page);
  await noOverflow(page);
  const width = page.viewportSize().width;
  const compact = page.getByRole('combobox', { name: 'Herbe à placer', exact: true });
  if (width <= 700) {
    await expect(compact).toBeVisible();
    await compact.click();
    await expect(page.getByRole('listbox', { name: 'Herbe à placer' })).toBeVisible();
    await expect(page.getByRole('option')).toHaveCount(18);
    await page.screenshot({ path: info.outputPath('picker.png'), fullPage: true });
    await page.getByRole('option', { name: 'Basilic', exact: true }).click();
    const arrowInset = await compact.evaluate((el) => el.getBoundingClientRect().right - el.querySelector('.choice-chevron').getBoundingClientRect().right);
    expect(arrowInset).toBeGreaterThanOrEqual(12);
  } else {
    await expect(compact).toBeHidden();
    await expect(page.locator('.picker-buttons button')).toHaveCount(17);
    await expect(page.locator('.picker-buttons')).toBeVisible();
    const stand = await page.locator('.stand-card').boundingBox();
    const picker = await page.locator('.picker').boundingBox();
    if (width <= 1000) expect(picker.y).toBeGreaterThanOrEqual(stand.y + stand.height);
    else expect(picker.x).toBeGreaterThanOrEqual(stand.x + stand.width);
    await chooseHerb(page, 'Basilic');
  }
  await page.locator('.slot').first().click();
  await filled(page, 37);
  const counts = await page.locator('.legend-list li strong').allTextContents();
  const numbers = counts.map(Number);
  expect(numbers.reduce((a, b) => a + b, 0)).toBe(37);
  expect(numbers).toEqual([...numbers].sort((a, b) => b - a));
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath('editor.png'), fullPage: true });
});

test('keyboard selection and a narrow 320px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/');
  await noOverflow(page);
  await page.goto('/#/herbs');
  await openEditor(page);
  const picker = page.getByRole('combobox', { name: 'Herbe à placer', exact: true });
  await picker.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(picker).toContainText('Persil plat');
  await page.locator('.slot').first().focus();
  await page.keyboard.press('Enter');
  await filled(page, 37);
  await noOverflow(page);
  await page.getByRole('link', { name: 'Accueil', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await filled(page, 37);
});

async function observeCart(page) {
  await page.addInitScript(() => {
    const observer = window.__THREE_DEVTOOLS__ ??= new EventTarget();
    window.cartFrames = { world: 0, focus: 0 };
    observer.addEventListener('observe', ({ detail: scene }) => {
      if (!scene.isScene) return;
      const previous = scene.onAfterRender;
      scene.onAfterRender = (renderer, world, camera) => {
        previous.call(scene, renderer, world, camera);
        if (scene.name === 'Atelier de la roue') {
          const { x, y, z, w } = camera.quaternion.clone().invert();
          const yaw = Math.atan2(2*(w*y+x*z),1-2*(y*y+z*z));
          const pitch = Math.atan2(2*(w*x+y*z),1-2*(x*x+z*z));
          const el = renderer.domElement;
          const k = Math.max(220,Math.min(el.clientWidth,el.clientHeight))/4.1;
          window.faceHub = [k*(Math.round(yaw/Math.PI)*Math.PI-yaw),-k*pitch];
          window.hubOpening = () => {
            const p = scene.position.clone().set(0,0,0).project(camera);
            const rect = el.getBoundingClientRect();
            return [rect.left + (1+p.x)*rect.width/2, rect.top + (1-p.y)*rect.height/2];
          };
          window.wheelFrame = {
            eye: camera.matrixWorld.toArray(), lens: camera.projectionMatrix.toArray(),
            near: camera.near, renderer: renderer === window.cartRenderer,
            offAxis: Math.hypot(camera.position.x,camera.position.y),
          };
          return;
        }
        const cart = scene.getObjectByName('charrette');
        if (!cart) return;
        const project = xyz => {
          const pt = cart.localToWorld(cart.position.clone().fromArray(xyz)).project(camera);
          const rect = renderer.domElement.getBoundingClientRect();
          return [rect.left + (1+pt.x)*rect.width/2, rect.top + (1-pt.y)*rect.height/2];
        };
        if (!scene.getObjectByName('Rayon 74 • Décembre')) {
          window.cartRenderer = renderer;
          window.cartProjection = () => ({
            eye: camera.matrixWorld.toArray(), lens: camera.projectionMatrix.toArray(),
            pose: cart.matrixWorld.toArray(),
          });
          window.spokePoint = (wheel, number) => {
            let result;
            cart.traverseVisible(mesh => {
              if (mesh.geometry?.name !== 'Rayon forgé') return;
              const index = mesh.userData.parts.indexOf(wheel + '/spoke/' + number);
              if (index < 0) return;
              const pose = mesh.matrix.clone();
              mesh.getMatrixAt(index, pose);
              const pt = mesh.position.clone().set(0, .218, 0).applyMatrix4(pose).applyMatrix4(mesh.matrixWorld);
              result = project(cart.worldToLocal(pt).toArray());
            });
            return result;
          };
          window.detailPoint = project;
          window.cartFrames.focus++;
          return;
        }
        window.cartFrames.world++;
        window.paintedEye = camera.position.toArray();
        window.cartPoint = project;
        window.cartState = () => ({
          camera: [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov, camera.zoom],
          pose: cart.matrixWorld.toArray(),
          shadows: cart.children.filter(n => n.userData.floorContact && n.visible).length,
          layout: localStorage.getItem('rayon74.visit-layout.december-2026'),
        });
      };
    });
  });
}

test('only the original December cart wheel enters inspection and releases the walk, view and stock', async ({ page }, info) => {
  test.setTimeout(160_000);
  await observeCart(page);
  const { previous, errors } = await prepareDecemberTour(page);
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/#/visit/decembre?vue=exotiques');
  const stage = page.locator('.noel-page'), canvas = page.locator('canvas.noel-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
  const button = name => page.getByRole('button', { name, exact: true });
  const tap = async (coords) => {
    const [x,y] = await page.evaluate(xyz => window.cartPoint(xyz), coords);
    // WebKit truncates CSS touch coordinates. Pick the nearest pixel
    // of the small nut; its neighbour can be the fixed steel spring.
    if (info.project.use.hasTouch) await page.touchscreen.tap(Math.round(x),Math.round(y));
    else await page.mouse.click(x,y);
  };
  const hub = [.498,.398,.469];
  const initial = await page.evaluate(() => window.cartState());
  expect(initial.shadows).toBe(5);
  for (const point of [[0,.864,.548],[-.835,.965,.374],[.625,1,.374],[.85,.87,.54]]) {
    await tap(point);
    await expect(stage).not.toHaveAttribute('data-focus');
  }
  await button('Mode déplacement').click();
  await tap(hub);
  await expect(stage).not.toHaveAttribute('data-focus');
  await expect(page.locator('.noel-object-name strong')).toHaveText('Charrette');
  await button('Mode déplacement').click();
  await tap(hub);
  await expect(stage).toHaveAttribute('data-focus', 'inspect', { timeout: 30_000 });
  await expect(page.locator('.focus-tools')).toHaveAttribute('data-cart', 'true');
  await expect(button('Rassembler')).toHaveCount(0);
  await button('Couper le son').click();
  await button('Mettre en pause').click();
  await page.waitForTimeout(260);
  const paused = await page.evaluate(() => window.cartFrames);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.cartFrames)).toEqual(paused);
  await button('Agrandir l’objet').click();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => page.evaluate(() => window.cartFrames.focus)).toBeGreaterThan(paused.focus);
  expect(await page.evaluate(() => window.cartFrames.world)).toBe(paused.world);
  await button('Retrouver l’angle de départ').click();
  await button('Reprendre le mouvement').click();
  await noOverflow(page);
  await page.keyboard.press('Escape');
  await expect(stage).not.toHaveAttribute('data-focus', /.+/, { timeout: 30_000 });
  expect(await page.evaluate(() => window.cartState())).toEqual(initial);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (info.project.name === 'desktop') {
    await button('À pied').click();
    await expect.poll(() => page.evaluate(() => window.paintedEye[1])).toBeCloseTo(1.57,5);
    await tap(hub);
    await expect(stage).toHaveAttribute('data-focus', 'inspect', { timeout: 20_000 });
    await button('Fermer l’inspection').click();
    await expect(button('À pied')).toHaveAttribute('aria-pressed','true');
    await button('Vue libre').click();
  }
  // A pending free-view frame can arrive just before the preset change.
  // Only the frame rendered at the new eye can locate a 14 mm nut.
  const eye = roomViews().rouesCharrette.eye;
  if (info.project.use.hasTouch) await button('Vue libre').tap();
  await page.locator('.room-views select').selectOption('rouesCharrette');
  await expect.poll(async () => {
    const actual = await page.evaluate(() => window.paintedEye);
    return Math.hypot(...actual.map((v,i) => v-eye[i]));
  }).toBeLessThan(1e-5);
  await tap([-.498,.398,.469]);
  await expect(stage).toHaveAttribute('data-focus', 'inspect', { timeout: 20_000 });
  await expect(button('Activer le son')).toBeVisible();
  await button('Fermer l’inspection').click();
  await expect(stage).not.toHaveAttribute('data-focus', /.+/);
  expect(await page.evaluate(() => localStorage.getItem('rayon74.visit-layout'))).toBe(previous);
  expect(errors).toEqual([]);
});

test('a second tap on a visible hub runs the reversible cart sequence without waking the shop', async ({ page }, info) => {
  test.setTimeout(155_000);
  await observeCart(page);
  const { previous, errors } = await prepareDecemberTour(page);
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/#/visit/decembre?vue=exotiques');
  const stage = page.locator('.noel-page'), tools = page.locator('.focus-tools');
  await page.waitForSelector('.noel-canvas[data-ready=true]', { timeout: 90_000 });
  const button = name => page.getByRole('button', { name, exact: true });
  const tap = async (coords, flying = true) => {
    const [x,y] = await page.evaluate(([xyz,air]) => air ? window.detailPoint(xyz) : window.cartPoint(xyz), [coords,flying]);
    if (info.project.use.hasTouch) await page.touchscreen.tap(Math.round(x),Math.round(y));
    else await page.mouse.click(x,y);
  };
  const hub = [.498,.398,.471];
  const before = await page.evaluate(() => window.cartState());
  await tap([.498,.398,.469],false);
  await expect(stage).toHaveAttribute('data-focus','inspect',{timeout:30_000});
  await expect(button('Réassembler')).toHaveCount(0);
  const world = await page.evaluate(() => window.cartFrames.world);
  await tap([0,.867,.548]);
  await tap([.44,1.04,.31]);
  await expect(button('Réassembler')).toHaveCount(0);
  await tap(hub);
  await expect(tools).toHaveAttribute('data-exploded','opening',{timeout:10_000});
  await expect(page.getByText('Vue éclatée',{exact:false})).toBeVisible();
  await expect(button('Rassembler')).toHaveCount(0);
  await expect(button('Couper le son')).toHaveCount(1);
  await button('Couper le son').click();
  await button('Mettre en pause').click();
  await page.waitForTimeout(150);
  const paused = await page.evaluate(() => window.cartFrames.focus);
  await page.waitForTimeout(190);
  expect(await page.evaluate(() => window.cartFrames.focus)).toBe(paused);
  await button('Agrandir l’objet').click();
  await page.keyboard.press('ArrowRight');
  await expect.poll(()=>page.evaluate(()=>window.cartFrames.focus)).toBeGreaterThan(paused);
  await button('Retrouver l’angle de départ').click();
  await button('Reprendre le mouvement').click();
  await expect(tools).toHaveAttribute('data-exploded','open',{timeout:35_000});
  await noOverflow(page);
  await page.waitForTimeout(190);
  const settled = await page.evaluate(() => window.cartFrames.focus);
  await page.waitForTimeout(230);
  expect(await page.evaluate(() => window.cartFrames.focus)).toBe(settled);
  await button('Réassembler').click();
  await expect(tools).toHaveAttribute('data-exploded','gather');
  await expect(button('Réassembler')).toHaveCount(0,{timeout:30_000});
  await expect(stage).toHaveAttribute('data-focus','inspect');
  expect(await page.evaluate(() => window.cartFrames.world)).toBe(world);
  await expect(button('Activer le son')).toBeVisible();
  await page.emulateMedia({reducedMotion:'reduce'});
  await tap(hub);
  await expect(tools).toHaveAttribute('data-exploded','open');
  await button('Fermer l’inspection').click();
  await expect(stage).not.toHaveAttribute('data-focus',/.+/);
  expect(await page.evaluate(()=>window.cartState())).toEqual(before);
  expect(await page.evaluate(()=>localStorage.getItem('rayon74.visit-layout'))).toBe(previous);
  expect(errors).toEqual([]);
});

test('a visible rim drives a precise half-turn, holds the fifth beat and hands off to the accessible scale', async ({ page }, info) => {
  test.setTimeout(145_000);
  await observeCart(page);
  const { errors } = await prepareDecemberTour(page);
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.goto('/#/visit/decembre?vue=exotiques');
  const stage = page.locator('.noel-page'), tools = page.locator('.focus-tools');
  const scale = page.getByRole('slider',{name:'Position du mécanisme'});
  const button = name => page.getByRole('button',{name,exact:true});
  const tap = async ([x,y]) => info.project.use.hasTouch
    ? page.touchscreen.tap(Math.round(x),Math.round(y)) : page.mouse.click(x,y);
  await page.waitForSelector('.noel-canvas[data-ready=true]',{timeout:90_000});
  const before = await page.evaluate(()=>window.cartState());
  await expect(scale).toHaveCount(0);
  await tap(await page.evaluate(()=>window.cartPoint([.498,.398,.469])));
  await expect(stage).toHaveAttribute('data-focus','inspect');
  const shop = await page.evaluate(()=>window.cartFrames.world);
  // Project the 14-spoke wheel through the visible camera just once.
  // Its centre, scale and neighbours will all move during this drag.
  const points = await page.evaluate(()=>Array.from({length:61},(_,i)=>{
    const theta = (3.25+i/8) * Math.PI/7;
    return window.detailPoint([.498+.389*Math.sin(theta),.398+.389*Math.cos(theta),.39]);
  }));
  await tap(points[0]);
  await expect(scale).toHaveCount(0);
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  let last=0;
  const turn = async gap => {
    const end = gap*8;
    while (last!==end) {
      last+=Math.sign(end-last);
      await page.mouse.move(...points[last]);
    }
  };
  const at = async gap => expect.poll(async()=>Math.abs(Number(await scale.inputValue())-gap)).toBeLessThan(.095);
  await turn(3.5);
  await at(3.5);
  await expect(tools).toHaveAttribute('data-exploded','manual');
  await expect(page.locator('.rim-arc.is-gripped')).toHaveCount(1);
  await turn(4.5);
  await at(4.5);
  await page.waitForTimeout(120);
  const held = await page.evaluate(()=>window.cartFrames.focus);
  await page.waitForTimeout(230);
  expect(await page.evaluate(()=>window.cartFrames.focus)).toBe(held);
  await turn(7.25);
  await at(7);
  await turn(6.75);
  await at(6.5);
  await page.mouse.up();
  await expect(page.locator('.rim-arc.is-gripped')).toHaveCount(0);
  await expect(button('Continuer')).toBeEnabled();
  await scale.press('End');
  await expect(scale).toHaveAttribute('aria-valuetext','7,00 sur 7');
  await scale.press('ArrowLeft');
  await scale.press('Shift+ArrowLeft');
  await expect(scale).toHaveAttribute('aria-valuetext','5,95 sur 7');
  await scale.press('Shift+PageDown');
  await expect(scale).toHaveAttribute('aria-valuetext','5,949 sur 7');
  await button('Continuer').click();
  await expect(tools).toHaveAttribute('data-exploded','open');
  await scale.press('Home');
  await expect(scale).toHaveCount(0);
  await expect(stage).toHaveAttribute('data-focus','inspect');
  expect(await page.evaluate(()=>window.cartFrames.world)).toBe(shop);
  await page.keyboard.press('Escape');
  await expect(stage).not.toHaveAttribute('data-focus',/.+/);
  expect(await page.evaluate(()=>window.cartState())).toEqual(before);
  expect(errors).toEqual([]);
});

test('a detached wheel opens at five, stays under manual control and returns to the exact cart pose', async ({ page }, info) => {
  test.setTimeout(150_000);
  await observeCart(page);
  const { errors } = await prepareDecemberTour(page);
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.goto('/#/visit/decembre?vue=exotiques');
  const canvas = page.locator('.noel-canvas'), tools = page.locator('.focus-tools');
  const scale = page.getByRole('slider', { name:'Position du mécanisme' });
  const button = name => page.getByRole('button', { name, exact:true });
  const wheel = phase => expect(tools).toHaveAttribute('data-wheel', phase, { timeout:15_000 });
  const tap = async ([x,y]) => info.project.use.hasTouch
    ? page.touchscreen.tap(Math.round(x),Math.round(y)) : page.mouse.click(x,y);
  await expect(canvas).toHaveAttribute('data-ready','true',{timeout:90_000});
  const shop = await page.evaluate(()=>window.cartState());
  await tap(await page.evaluate(()=>window.cartPoint([.498,.398,.469])));
  await expect(page.locator('.noel-page')).toHaveAttribute('data-focus','inspect');
  await canvas.press('Enter');
  await expect(tools).toHaveAttribute('data-exploded','open');
  const world = await page.evaluate(()=>window.cartFrames.world);
  await scale.press('ArrowLeft');
  await scale.press('ArrowLeft');
  await scale.press('Shift+PageDown');
  await expect(scale).toHaveAttribute('aria-valuetext','4,999 sur 7');
  await canvas.press('2');
  await expect(tools).not.toHaveAttribute('data-wheel',/.+/);
  await scale.press('Shift+PageUp');
  await expect(scale).toHaveAttribute('aria-valuetext','5,00 sur 7');
  if (info.project.name === 'desktop' && await page.evaluate(()=>window.cartRenderer.extensions.has('KHR_parallel_shader_compile'))) {
    // Delay the driver's first completion, cancel, then let it finish
    // while a different inspection is already using the same renderer.
    await page.evaluate(()=>{
      const renderer = window.cartRenderer;
      const compile = renderer.compileAsync;
      renderer.compileAsync = function (...args) {
        this.compileAsync = compile;
        const work = compile.apply(this,args);
        return new Promise(resolve=>{ window.releaseWheel = ()=>resolve(work); });
      };
    });
    await canvas.press('1');
    await wheel('enter');
    await page.keyboard.press('Escape');
    await expect(scale).toHaveAttribute('aria-valuetext','5,00 sur 7');
    expect(await page.evaluate(()=>window.wheelFrame)).toBeUndefined();
  }
  await canvas.press('2');
  await wheel('open');
  await page.evaluate(()=>window.releaseWheel?.());
  await expect(tools).toHaveAttribute('data-wheel-id','wheel/front-right');
  await expect(scale).toHaveCount(0);
  await button('Couper le son').click();
  await button('Réassembler la roue').press('Enter');
  await wheel('assembled');
  await button('Démonter la roue').press('Enter');
  await wheel('open');
  await noOverflow(page);
  await expect(button('Traverser le moyeu')).toHaveCount(0);
  await expect(button('Vue suivante')).toHaveCount(0);
  await expect(button('Passer')).toHaveCount(0);
  // Turn the actual wheel until both bearings line up. Project the free
  // channel, which need not coincide with the centre of the canvas.
  const box = await canvas.boundingBox();
  const [dx,dy] = await page.evaluate(()=>window.faceHub);
  const x = box.x + box.width/2, y = box.y + box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+dx,y+dy,{steps:4});
  await page.mouse.up();
  await expect.poll(()=>page.evaluate(()=>window.wheelFrame.offAxis)).toBeLessThan(.035);
  const first = await page.evaluate(()=>window.wheelFrame);
  expect(first.renderer).toBe(true);
  expect(first.near).toBe(.24);
  await tap(await page.evaluate(()=>window.hubOpening()));
  await wheel('open');
  await canvas.press('Enter');
  await page.waitForTimeout(180);
  await wheel('open');
  expect(await page.evaluate(()=>window.wheelFrame)).toEqual(first);
  await page.keyboard.press('Escape');
  await expect(scale).toHaveAttribute('aria-valuetext','5,00 sur 7');
  await expect(button('Activer le son')).toBeVisible();
  await scale.press('End');
  await expect(scale).toHaveAttribute('aria-valuetext','7,00 sur 7');
  // Focusing the range on a tablet can scroll the document. Compare
  // the actual spoke within the viewport of the renderer.
  const spoke = () => page.evaluate(()=>{
    const xy = window.spokePoint('wheel/front-right',4);
    const rect = window.cartRenderer.domElement.getBoundingClientRect();
    return { xy, local:[xy[0]-rect.left,xy[1]-rect.top] };
  });
  const point = await spoke();
  // Revoke capture before the first move, even on a stationary touch.
  await canvas.evaluate(el => el.addEventListener('pointerdown', e => {
    el.releasePointerCapture(e.pointerId);
  }, { once:true }));
  await tap(point.xy);
  await expect(tools).not.toHaveAttribute('data-wheel',/.+/);
  await tap(point.xy);
  await wheel('open');
  await expect(tools).toHaveAttribute('data-wheel-id','wheel/front-right');
  if (info.project.name === 'desktop') {
    await page.emulateMedia({ reducedMotion:'no-preference' });
    const before = await page.evaluate(()=>window.wheelFrame.eye);
    await canvas.press('ArrowRight');
    await expect.poll(()=>page.evaluate(()=>window.wheelFrame.eye)).not.toEqual(before);
    await canvas.press('Enter');
    await wheel('open');
    const held = await page.evaluate(()=>window.wheelFrame);
    await page.waitForTimeout(150);
    expect(await page.evaluate(()=>window.wheelFrame)).toEqual(held);
    await page.emulateMedia({ reducedMotion:'reduce' });
  }
  await button('Retour à la charrette').click();
  await expect(scale).toHaveAttribute('aria-valuetext','7,00 sur 7');
  expect((await spoke()).local).toEqual(point.local);
  expect(await page.evaluate(()=>window.cartFrames.world)).toBe(world);
  await button('Fermer l’inspection').click();
  await expect(page.locator('.noel-page')).not.toHaveAttribute('data-focus',/.+/);
  expect(await page.evaluate(()=>window.cartState())).toEqual(shop);
  expect(errors).toEqual([]);
});

test('Golden, a detached wheel at 5.37 and Golden again share one tour and one renderer', async ({ page }, info) => {
  test.setTimeout(180_000);
  await observeGolden(page);
  await observeCart(page);
  const { previous, errors } = await prepareDecemberTour(page);
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const golden = 'pommesJaunesEtVertes';
  await page.goto('/#/visit/decembre?vue=' + golden);
  const tools = page.locator('.focus-tools'), canvas = page.locator('.noel-canvas[data-ready=true]');
  const button = name => tools.getByRole('button', { name, exact: true });
  const scale = page.getByRole('slider', { name: 'Position du mécanisme' });
  const tap = ([x,y]) => info.project.use.hasTouch
    ? page.touchscreen.tap(Math.round(x), Math.round(y)) : page.mouse.click(x, y);
  await expect(canvas).toBeVisible({ timeout: 90_000 });
  const initial = await canvas.elementHandle();
  const move = async id => {
    const frame = await page.evaluate(() => window.cartFrames.world);
    await page.locator('.room-views select').selectOption(id);
    await page.waitForFunction(n => window.cartFrames.world > n, frame);
    expect(await initial.evaluate(el => el === document.querySelector('.noel-canvas'))).toBe(true);
  };
  const close = async () => {
    await button('Fermer l’inspection').click();
    await expect(tools).toHaveCount(0);
  };
  const planet = async () => {
    await tap(await page.evaluate(() => window.orchardPoint('blush-16')));
    await expect(page.locator('.noel-page')).toHaveAttribute('data-focus', 'inspect');
    const fruit = () => page.evaluate(() => window.goldenPoint(49));
    await tap(await fruit());
    await expect(tools).toHaveAttribute('data-galaxy', 'orbit');
    await expect(tools).not.toHaveAttribute('data-cart');
    // The reduced-motion orbit is announced before its first paint.
    await page.waitForFunction(() => window.goldenOrbitReady);
    await tap(await fruit());
    await expect(tools).toHaveAttribute('data-planet', 'stills', { timeout: 25_000 });
    await button('Lancer le vol').click();
    await expect(tools).toHaveAttribute('data-planet', 'flight');
    await button('Mettre en pause').click();
    await page.keyboard.press('Escape');
    await expect(tools).toHaveAttribute('data-galaxy', 'orbit');
    await expect(tools).not.toHaveAttribute('data-planet');
    await button('Rassembler').click();
    await expect(tools).not.toHaveAttribute('data-galaxy');
    await close();
  };
  await planet();
  await move('exotiques');
  const shop = await page.evaluate(() => window.cartState());
  await tap(await page.evaluate(() => window.cartPoint([.498,.398,.469])));
  await expect(page.locator('.noel-page')).toHaveAttribute('data-focus', 'inspect');
  expect(await page.evaluate(() => window.cartRenderer === window.goldenRenderer)).toBe(true);
  await canvas.press('Enter');
  await expect(tools).toHaveAttribute('data-exploded', 'open');
  await scale.fill('5.37');
  await expect(scale).toHaveAttribute('aria-valuetext', '5,37 sur 7');
  const spoke = () => page.evaluate(() => {
    const [x, y] = window.spokePoint('wheel/front-right', 4);
    const { left, top } = window.cartRenderer.domElement.getBoundingClientRect();
    return { ...window.cartProjection(), x: x - left, y: y - top };
  });
  const before = await spoke();
  await canvas.press('2');
  await expect(tools).toHaveAttribute('data-wheel', 'open', { timeout: 20_000 });
  await expect(tools).not.toHaveAttribute('data-planet');
  await expect(tools).not.toHaveAttribute('data-galaxy');
  await button('Agrandir l’objet').click();
  await canvas.press('ArrowLeft');
  await button('Réassembler la roue').click();
  await expect(tools).toHaveAttribute('data-wheel', 'assembled');
  await page.keyboard.press('Escape');
  await expect(scale).toHaveAttribute('aria-valuetext', '5,37 sur 7');
  expect(await spoke()).toEqual(before);
  await button('Réassembler').click();
  await expect(tools).not.toHaveAttribute('data-exploded');
  await close();
  expect(await page.evaluate(() => window.cartState())).toEqual(shop);
  await move(golden);
  await planet();
  expect(await page.evaluate(() => window.cartRenderer === window.goldenRenderer)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('rayon74.visit-layout'))).toBe(previous);
  expect(errors).toEqual([]);
});

test('keyboard focus on the fullscreen cart slider keeps the canvas in place', async ({ page }, info) => {
  test.setTimeout(120_000);
  await observeCart(page);
  const { errors } = await prepareDecemberTour(page);
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.goto('/#/visit/decembre?vue=exotiques');
  const canvas = page.locator('.noel-canvas');
  const slider = page.getByRole('slider', { name:'Position du mécanisme' });
  await expect(canvas).toHaveAttribute('data-ready','true',{timeout:90_000});
  const [x,y] = await page.evaluate(()=>window.cartPoint([.498,.398,.469]));
  if (info.project.use.hasTouch) await page.touchscreen.tap(Math.round(x),Math.round(y));
  else await page.mouse.click(x,y);
  const stage = page.locator('.noel-page');
  await expect(stage).toHaveAttribute('data-focus','inspect');
  const viewportOnly = info.project.use.hasTouch && !await page.evaluate(() => document.fullscreenEnabled);
  if (viewportOnly) {
    await expect(stage).toHaveAttribute('data-fullscreen', 'viewport');
    await page.locator('.focus-tools').getByRole('button', { name: 'Quitter le plein écran' }).click();
  }
  await page.locator('.focus-tools').getByRole('button',{name:'Plein écran',exact:true}).click();
  await expect(stage).toHaveAttribute('data-fullscreen',viewportOnly ? 'viewport' : 'native');
  await canvas.press('Enter');
  await expect(slider).toHaveAttribute('aria-valuetext','7,00 sur 7');
  const before = await canvas.boundingBox();
  if (info.project.name === 'desktop') await page.keyboard.press('Tab');
  else await slider.focus();
  await expect(slider).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuetext','6,00 sur 7');
  expect(await canvas.boundingBox()).toEqual(before);
  const track = await slider.evaluate(input => {
    const box = input.getBoundingClientRect(), bar = input.parentElement.getBoundingClientRect();
    return { height:box.height, offset:box.top+box.height/2-bar.top-bar.height/2 };
  });
  expect(track.height).toBeGreaterThanOrEqual(44);
  expect(Math.abs(track.offset)).toBeLessThan(.5);
  await canvas.press('2');
  await expect(page.locator('.focus-tools')).toHaveAttribute('data-wheel','open',{timeout:15_000});
  await page.keyboard.press('Escape');
  await expect(slider).toHaveAttribute('aria-valuetext','6,00 sur 7');
  expect(await canvas.boundingBox()).toEqual(before);
  expect(errors).toEqual([]);
});

test('touching the side of the thumb keeps the cart slider at its precise position', async ({ page }, info) => {
  test.setTimeout(120_000);
  await observeCart(page);
  const { errors } = await prepareDecemberTour(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/visit/decembre?vue=exotiques');
  const tap = (x, y) => info.project.use.hasTouch
    ? page.touchscreen.tap(Math.round(x), Math.round(y))
    : page.mouse.click(x, y);
  const canvas = page.locator('.noel-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
  await tap(...await page.evaluate(() => window.cartPoint([.498, .398, .469])));
  await expect(page.locator('.noel-page')).toHaveAttribute('data-focus', 'inspect');
  await canvas.press('Enter');
  const slider = page.getByRole('slider', { name: 'Position du mécanisme' });
  await expect(slider).toHaveAttribute('aria-valuetext', '7,00 sur 7');
  await slider.fill('4.24');
  await expect(slider).toHaveAttribute('aria-valuetext', '4,24 sur 7');
  const { x, y, width, height } = await page.locator('.rim-track').boundingBox();
  for (const offset of [7, -7]) {
    await tap(x + width * 4.24 / 7 + offset, y + height / 2);
    await expect(slider).toHaveValue('4.24');
    await expect(slider).toHaveAttribute('aria-valuetext', '4,24 sur 7');
  }
  await slider.press('Shift+PageUp');
  await expect(slider).toHaveAttribute('aria-valuetext', '4,241 sur 7');
  await slider.press('Shift+PageDown');
  await expect(slider).toHaveValue('4.24');
  expect(errors).toEqual([]);
});

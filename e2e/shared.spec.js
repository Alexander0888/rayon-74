import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { test, expect } from '@playwright/test';
import { shiftDay, todayInZurich } from '../src/app/calendar.js';
import { createSharedPlanStore } from '../src/features/herbs/data/sharedPlanStore.js';
import { emptySlots } from '../src/features/herbs/data/plans.js';
import { defaultDecemberLayout, defaultVisitLayout } from '../src/features/visit/layoutStorage.js';
import { chooseHerb, confirm, filled, noOverflow, openEditor, selectTemplate } from './helpers.js';

const settings = parseEnv(readFileSync('.env.shared.local', 'utf8'));
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(settings.VITE_SUPABASE_URL).hostname)) {
  throw new Error('Shared UI checks must never target a hosted database.');
}
const accounts = JSON.parse(readFileSync('supabase/demo-accounts.local', 'utf8'));
const account = accounts.find(({ role }) => role === 'manager');
const supervisor = accounts.find(({ role }) => role === 'super_manager');
const employee = accounts.find(({ role }) => role === 'employee');

async function login(page, credentials = account) {
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  await page.getByLabel('Identifiant', { exact: true }).fill(credentials.username?.toUpperCase() ?? credentials.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(credentials.password);
  await page.getByRole('dialog').getByRole('button', { name: 'Se connecter', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Se déconnecter', exact: true })).toBeVisible();
}

async function managerStore() {
  const client = createClient(settings.VITE_SUPABASE_URL, settings.VITE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await client.auth.signInWithPassword({ email: account.email, password: account.password });
  if (error) throw new Error('Could not sign in with the local demo manager.');
  return createSharedPlanStore(client);
}

test('holiday planning links dates and categories, searches all units and compares planned December deliveries', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00Z'));
  const product = (name, quantities, unit = 7, pending = {}) => ({
    reference: name, product_name: name, unit, per_box: 5, package_quantity_unit_id: 5, quantities, pending_quantities: pending,
  });
  const dec = '2025-12-';
  const current = '2026-12-';
  const products = [
    product('Clémentine de Corse', { [dec + '01']: 60, [dec + '02']: 3 }),
    product('Orange', { [dec + '01']: 32, [dec + '02']: 50, [current + '09']: 6 }, 7, { [current + '12']: 8 }),
    product('Poire', { [dec + '01']: 4, [dec + '02']: 62 }, 6, { [current + '12']: 2 }),
    product('Pomme', { [dec + '01']: 101 }, 5),
    product('Carotte julienne 4G', { [dec + '01']: 20 }, 6),
    product('Salade 4G', { [dec + '02']: 4 }),
  ];
  const days = [dec + '01', dec + '02', dec + '03', current + '09', current + '12'];
  const realRequests = [];
  await page.route('**/rest/v1/rpc/get_holiday_orders', (route) => {
    const { p_from, p_to, p_demo } = route.request().postDataJSON();
    if (!p_demo) realRequests.push([p_from, p_to]);
    const filter = (values) => Object.fromEntries(Object.entries(values).filter(([day]) => day >= p_from && day <= p_to));
    const rows = products.map((p) => ({ ...p, quantities: filter(p.quantities), pending_quantities: filter(p.pending_quantities) }))
      .filter((p) => Object.keys(p.quantities).length || Object.keys(p.pending_quantities).length);
    return route.fulfill({ json: p_demo ? { days: [], products: [] } : {
      days: days.filter((d) => d >= p_from && d <= p_to), products: rows, last_planned: current + '12',
    } });
  });
  await page.goto('/#/holiday-orders');
  await expect(page.getByText('Aucune livraison simulée pour cette période.')).toHaveCount(2);
  await login(page);
  const chart = page.getByRole('region', { name: 'Volumes par date de livraison', exact: true });
  const detail = page.getByRole('region', { name: 'Livraisons par produit', exact: true });
  const table = detail.getByRole('table');
  const plot = chart.getByRole('group', { name: /Volumes par date de livraison/ });
  const period = chart.getByRole('combobox', { name: 'Période', exact: true });
  await expect(table.getByRole('columnheader')).toHaveCount(33);
  expect(realRequests).toEqual([[dec + '01', dec + '31']]);
  await expect(chart.getByText('Moyenne mobile')).toHaveCount(0);
  const measure = chart.getByRole('combobox', { name: 'Unité du graphique' });
  const tooltip = plot.getByRole('status');
  await expect(measure).toContainText('Colis + pièces');
  const stack = plot.locator('.holiday-stack');
  await expect(stack.locator('polygon')).toHaveCount(2);
  const [bottom, top] = await stack.locator('polygon').evaluateAll((layers) =>
    layers.map((layer) => Array.from(layer.points, (point) => point.y)));
  const [baseline, firstBoxes, lastBoxes] = bottom;
  const [firstTotal, lastTotal, lastBoundary, firstBoundary] = top;
  expect([firstBoundary, lastBoundary]).toEqual([firstBoxes, lastBoxes]);
  expect((baseline - firstBoxes) / (baseline - firstTotal)).toBeCloseTo(92 / 96);
  expect((baseline - lastBoxes) / (baseline - lastTotal)).toBeCloseTo(53 / 115);
  await plot.press('Home');
  await expect(tooltip.getByText('96', { exact: true })).toBeVisible();
  await expect(tooltip).toContainText('92 colis · 4 pièces');
  await plot.press('End');
  await expect(tooltip).toContainText('2 décembre 2025');
  await expect(tooltip.getByText('115', { exact: true })).toBeVisible();
  await expect(tooltip).toContainText('53 colis · 62 pièces');
  await measure.click();
  await chart.getByRole('option', { name: 'Kg' }).click();
  await plot.press('Home');
  await expect(tooltip).toContainText('101 kg');
  await expect(stack).toHaveCount(0);
  await measure.click();
  await chart.getByRole('option', { name: 'Colis + pièces' }).click();
  await expect(table.getByRole('row', { name: /^Fruits Colis/ }).getByRole('cell').nth(3)).toHaveText('0');
  await expect(table.getByRole('row', { name: /^Fruits Colis/ }).getByRole('cell').nth(4)).toHaveText('—');

  await chart.getByRole('button', { name: 'Choisir les catégories' }).click();
  await page.getByRole('button', { name: 'Tout décocher' }).click();
  await page.getByRole('checkbox', { name: '4e gamme' }).check();
  await page.getByRole('button', { name: 'Appliquer', exact: true }).click();
  await expect(table.getByRole('rowheader', { name: /Orange/ })).toHaveCount(0);
  await expect(table.getByRole('rowheader', { name: /Carotte julienne 4G Pièces/ })).toBeVisible();
  await plot.press('Home');
  await expect(tooltip).toContainText('0 colis · 20 pièces');
  await plot.press('End');
  await expect(tooltip).toContainText('4 colis · 0 pièce');
  await detail.getByRole('searchbox').fill('julienne');
  await expect(table.getByRole('rowheader', { name: /Salade/ })).toHaveCount(0);
  await chart.getByRole('button', { name: 'Réinitialiser les filtres' }).click();

  await detail.getByRole('combobox', { name: 'Affichage' }).click();
  await detail.getByRole('option', { name: 'Par famille de produits' }).click();
  await table.getByRole('button', { name: 'Clémentines et mandarines' }).click();
  await expect(table.getByRole('rowheader', { name: /Clémentine de Corse/ })).toBeVisible();
  const rowHeaders = table.getByRole('rowheader');
  const originalOrder = await rowHeaders.allTextContents();
  await table.getByRole('button', { name: 'Surligner la colonne du 2 décembre 2025' }).click();
  expect(await rowHeaders.allTextContents()).toEqual(originalOrder);
  await period.click();
  await expect(chart.getByRole('option')).toHaveText(['Décembre 2025', 'Décembre 2026', '19–31 décembre 2025', 'Période personnalisée']);
  await chart.getByRole('option', { name: 'Décembre 2026' }).click();
  await expect(detail.getByText(/Dates de livraison.*31 décembre 2026/)).toBeVisible();
  await detail.getByRole('combobox', { name: 'Affichage' }).click();
  await detail.getByRole('option', { name: 'Tous les produits' }).click();
  await expect(table.locator('abbr')).toHaveText(['8', '2']);
  await chart.getByLabel('Comparer les deux décembres').check();
  await expect(plot.locator('polygon')).toHaveCount(0);
  await expect(chart.locator('.holiday-chart-legend span')).toHaveText(['Décembre 2025', 'Décembre 2026', 'À venir · 2026']);
  await expect(plot.locator('.holiday-future-zone')).toHaveCount(1);
  await plot.press('End');
  await expect(tooltip).toContainText('8 colis · 2 pièces');
  await expect(tooltip).toContainText('Dont en attente');
  await plot.press('Home');
  await expect(tooltip).toContainText('92 colis · 4 pièces');
  await page.screenshot({ path: info.outputPath('holiday-comparison.png'), fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  const scroll = detail.getByRole('region', { name: /défilement horizontal/ });
  const sticky = await table.getByRole('rowheader').first().boundingBox();
  await scroll.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
  expect((await table.getByRole('rowheader').first().boundingBox()).x).toBeCloseTo(sticky.x);
  await noOverflow(page);
  await period.click();
  await chart.getByRole('option', { name: 'Période personnalisée' }).click();
  await chart.getByLabel('Du', { exact: true }).fill(current + '07');
  await chart.getByLabel('Au', { exact: true }).fill(current + '09');
  await expect(detail.getByText(/Dates de livraison.*12 décembre 2026/)).toBeVisible();
  await expect(table.getByRole('columnheader')).toHaveCount(8);
  await expect(chart.getByText(/Commandes à venir incluses/)).toBeVisible();
});

test('holiday date headers only toggle the column highlight across the 19–31 December preset', async ({ page }) => {
  const quantities = { '2025-12-18': 10, '2025-12-19': 14, '2025-12-31': 8, '2026-12-18': 21, '2026-12-19': 17 };
  await page.route('**/rest/v1/rpc/get_holiday_orders', (route) => {
    const { p_from, p_to } = route.request().postDataJSON();
    const days = Object.keys(quantities).filter((day) => p_from <= day && day <= p_to);
    return route.fulfill({ json: { days, products: [{ reference: 'O', product_name: 'Orange', is_bio: true, unit: 7,
      per_box: 5, package_quantity_unit_id: 5, quantities: Object.fromEntries(days.map((d) => [d, quantities[d]])) }] } });
  });
  await page.goto('/#/holiday-orders');
  const chart = page.getByRole('region', { name: 'Volumes par date de livraison', exact: true });
  const plot = chart.getByRole('group', { name: /Volumes par date de livraison/ });
  const table = page.getByRole('table', { name: /Livraisons par produit/ });
  await expect(table.getByRole('rowheader', { name: /Orange/ }).getByText('Bio', { exact: true })).toBeVisible();
  const day = (date) => table.getByRole('columnheader', { name: date, exact: true });
  const highlight = (date) => day(date).getByRole('button', { name: /Surligner/ });
  const first = '19 décembre 2025';
  const missing = '20 décembre 2025';
  const last = '31 décembre 2025';
  await highlight(last).press('Enter');
  await chart.getByRole('combobox', { name: 'Période', exact: true }).click();
  await chart.getByRole('option', { name: '19–31 décembre 2025' }).click();
  await expect(table.getByRole('columnheader')).toHaveCount(15);
  await expect(table.locator('thead time').first()).toHaveAttribute('datetime', '2025-12-19');
  await expect(table.locator('thead time').last()).toHaveAttribute('datetime', '2025-12-31');
  await expect(highlight(last)).toHaveAttribute('aria-pressed', 'true');
  await plot.press('Home');
  await expect(plot.getByRole('status')).toContainText(first);
  await plot.press('End');
  await expect(plot.getByRole('status')).toContainText(last);

  const firstQuantity = table.locator('tbody tr').first().locator('td:nth-child(3)');
  const originalColor = await firstQuantity.evaluate((cell) => getComputedStyle(cell).backgroundColor);
  await highlight(first).click();
  await expect(firstQuantity).not.toHaveCSS('background-color', originalColor);
  await expect(highlight(last)).toHaveAttribute('aria-pressed', 'false');
  await expect(day('Produit').getByRole('button')).toHaveCount(0);
  await expect(table.locator('thead button')).toHaveCount(13);
  await expect(table.locator('th[aria-sort]')).toHaveCount(0);
  const rowCount = await table.locator('tbody tr').count();
  await expect(table.locator('tbody tr > td:nth-child(3)[data-highlighted]')).toHaveCount(rowCount);
  await expect(highlight(first)).toHaveAttribute('aria-pressed', 'true');
  await highlight(missing).press('Space');
  await expect(firstQuantity).toHaveCSS('background-color', originalColor);
  await expect(table.locator('tbody tr > td.holiday-missing[data-highlighted]')).toHaveCount(rowCount);
  await highlight(missing).click();
  await expect(table.locator('[data-highlighted]')).toHaveCount(0);

  await chart.getByLabel('Comparer les deux décembres').check();
  await plot.press('Home');
  await expect(plot.getByRole('status')).toContainText('19 déc.');
  await expect(plot.getByRole('status')).toContainText('14 colis');
  await expect(plot.getByRole('status')).toContainText('17 colis');
});

test('orders show the Zurich delivery date, categories, statuses and responsive controls', async ({ page }) => {
  const base = { ordered_unit_id: 7, package_quantity_unit_id: 5, per_box: 12,
    price_amount: 3.80, price_unit_id: 5, currency_id: 1, origin_id: 181, counting_status: 'active' };
  const lines = [
    { ...base, id: 1, product_name: 'Clémentine de Corse', ordered_quantity: 3, validated_quantity: 2, validated_unit_id: 7, is_bio: true },
    { ...base, id: 2, product_name: 'Avocat', ordered_quantity: 1, validated_quantity: null },
    { ...base, id: 3, product_name: 'Tomate', ordered_quantity: 9, validated_quantity: null, counting_status: 'cancelled' },
    { ...base, id: 4, product_name: 'Persil haché 4G', ordered_quantity: 1, validated_quantity: 1, validated_unit_id: 7 },
    { ...base, id: 5, product_name: 'Basilic', ordered_quantity: 1, validated_quantity: null },
    { ...base, id: 6, product_name: 'Olives noires', ordered_quantity: 1, validated_quantity: null },
    { ...base, id: 7, product_name: 'Dattes', ordered_quantity: 1, validated_quantity: null },
    { ...base, id: 8, product_name: 'Pomme', ordered_quantity: 1, counting_status: 'cancelled' },
    { ...base, id: 9, product_name: 'Concombre', ordered_quantity: 3, ordered_unit_id: 5, validated_quantity: 2, validated_unit_id: 5 },
    { ...base, id: 12, product_name: 'Produit spécial', ordered_quantity: 99, validated_quantity: 99, validated_unit_id: 7 },
  ];
  const nextDay = [
    { ...base, id: 10, product_name: 'Banane', ordered_quantity: 5, validated_quantity: 4, validated_unit_id: 7 },
    { ...base, id: 11, product_name: 'Poire', ordered_quantity: 1, counting_status: 'cancelled' },
  ];
  const sunday = [{ ...base, id: 13, product_name: 'Orange sanguine', ordered_quantity: 4, validated_quantity: 3, validated_unit_id: 7 }];
  const dates = [];
  await page.route('**/rest/v1/rpc/get_orders_for_delivery', (route) => {
    const day = route.request().postDataJSON().p_delivery_date;
    dates.push(day);
    return route.fulfill({ json: {
      lines: { '2026-11-22': sunday, '2026-11-23': lines, '2026-11-24': nextDay }[day] ?? [],
      latestDate: '2026-11-24',
    } });
  });
  await page.goto('/#/orders');
  await expect(page.getByLabel('Date de livraison', { exact: true })).toBeVisible();
  expect(dates).toHaveLength(0);
  await login(page);
  await page.clock.setFixedTime(new Date('2026-11-22T12:00:00Z'));
  await page.reload();
  const date = page.getByLabel('Date de livraison');
  await expect(date).toHaveValue('2026-11-23');
  await date.evaluate((input) => {
    input.showPicker = () => { input.dataset.pickerOpened = 'true'; };
  });
  await date.click({ position: { x: 15, y: 15 } });
  await expect(date).toHaveAttribute('data-picker-opened', 'true');
  await expect(date).toHaveCSS('outline-width', '1px');
  const navigation = page.getByRole('navigation', { name: 'Accès rapide aux catégories' });
  await expect(navigation.getByRole('button')).toHaveText(['Fruits', 'Légumes', '4e gamme', 'Herbes', 'Olives', 'Fruits secs']);
  const fruits = page.getByRole('table', { name: 'Fruits', exact: true });
  await expect(fruits.getByRole('columnheader')).toHaveText([
    'Produit', 'Commandé', 'Confirmé à l’expédition', 'Origine', 'Conditionnement', 'Prix unitaire',
  ]);
  await expect(fruits.getByRole('rowheader')).toHaveText(['PommeAnnulé', 'Avocat', 'Clémentine de CorseBio']);
  const summary = page.getByRole('table', { name: 'Totaux par catégorie' });
  const toolbar = page.locator('.orders-toolbar');
  const summaryPanel = page.getByRole('region', { name: 'Totaux par catégorie' });
  const [left, right] = await Promise.all([toolbar.boundingBox(), summaryPanel.boundingBox()]);
  expect(left.y).toBe(right.y);
  expect(Math.abs(left.width - right.width)).toBeLessThan(1);
  expect(left.x + left.width).toBeLessThan(right.x);
  const fruitSection = page.getByRole('region', { name: 'Fruits', exact: true });
  const titleBox = await fruitSection.getByRole('heading', { name: 'Fruits', exact: true }).boundingBox();
  const totalsBox = await fruitSection.locator('.orders-category-totals').boundingBox();
  expect(totalsBox.x - (titleBox.x + titleBox.width)).toBeLessThan(24);
  expect(titleBox.y).toBeGreaterThan(right.y + right.height);
  const total = summary.getByRole('row', { name: /^Total\b/ });
  await expect(summary.getByRole('columnheader')).toHaveText(['Catégorie', 'Commandé', 'Confirmé']);
  await expect(summary.getByRole('rowheader')).toHaveText(['Fruits', 'Légumes', '4e gamme', 'Herbes', 'Olives', 'Fruits secs', 'Total']);
  await expect(summary.getByRole('row', { name: /^4e gamme\b/ }).getByRole('cell')).toHaveText(['1 colis', '1 colis']);
  await expect(total.getByRole('cell')).toHaveText(['8 colis · 3 kg', '3 colis · 2 kg']);
  await expect(page.getByRole('region', { name: 'Herbes', exact: true }).locator('dd')).toHaveText(['1 colis', '0']);
  const clementine = fruits.getByRole('row', { name: /Clémentine de Corse/ });
  await expect(clementine.getByText('Bio', { exact: true })).toBeVisible();
  await expect(clementine.getByText('2 colis', { exact: false })).toBeVisible();
  await expect(clementine.getByRole('cell', { name: /3 colis/ })).toBeVisible();
  await expect(clementine.getByText(/3,80.*€.*kg/)).toBeVisible();
  const flag = clementine.getByRole('button', { name: 'France' });
  await flag.hover();
  await expect(clementine.locator('.orders-origin-tooltip')).toBeVisible();
  await flag.click();
  await expect(flag).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('combobox', { name: 'Trier par' }).click();
  await page.getByRole('option', { name: 'Quantité · Décroissante' }).click();
  await expect(fruits.getByRole('rowheader')).toHaveText(['PommeAnnulé', 'Clémentine de CorseBio', 'Avocat']);
  await expect(page.getByRole('row', { name: /Tomate/ }).getByText('Annulé', { exact: true })).toBeVisible();
  await navigation.getByRole('button', { name: 'Olives' }).click();
  await expect(page.getByRole('heading', { name: 'Olives', exact: true })).toBeFocused();
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill('clementine');
  await expect(page.getByRole('row', { name: /Tomate/ })).toHaveCount(0);
  await expect(total.getByRole('cell')).toHaveText(['8 colis · 3 kg', '3 colis · 2 kg']);
  await page.getByRole('searchbox', { name: 'Rechercher' }).clear();
  await page.getByRole('button', { name: 'Choisir une période' }).click();
  await page.getByLabel('Au', { exact: true }).fill('2026-11-22');
  await expect(page.getByText('La date de fin doit être égale ou postérieure à la date de début.')).toBeVisible();
  await page.getByLabel('Au', { exact: true }).fill('2026-11-24');
  const fruitRegion = page.getByRole('region', { name: 'Fruits', exact: true });
  await expect(fruitRegion.locator('time')).toHaveText(['lundi 23 novembre 2026', 'mardi 24 novembre 2026']);
  const fruitDays = fruitRegion.getByRole('table');
  await expect(fruitDays.first().getByRole('rowheader').first()).toContainText('Pomme');
  await expect(fruitDays.last().getByRole('rowheader').first()).toContainText('Poire');
  await expect(fruitRegion.locator('dd')).toHaveText(['9 colis', '6 colis']);
  await expect(total.getByRole('cell')).toHaveText(['13 colis · 3 kg', '7 colis · 2 kg']);
  await page.setViewportSize({ width: 860, height: 812 });
  await noOverflow(page);
  await page.setViewportSize({ width: 375, height: 812 });
  const [top, below] = await Promise.all([toolbar.boundingBox(), summaryPanel.boundingBox()]);
  expect(top.x).toBe(below.x);
  expect(top.width).toBe(below.width);
  expect(top.y + top.height).toBeLessThan(below.y);
  await noOverflow(page);
  await page.getByRole('button', { name: 'Un seul jour' }).click();
  await expect(fruitRegion.locator('time')).toHaveCount(0);
  await date.fill('2026-11-10');
  await expect(page.getByText('Aucune commande pour cette date.')).toBeVisible();
  await page.getByRole('button', { name: 'Dernière livraison importée' }).click();
  await expect(date).toHaveValue('2026-11-24');
  expect(dates).toContain('2026-11-10');
  await date.fill('2026-11-22');
  await expect(fruitRegion.getByRole('rowheader', { name: 'Orange sanguine' })).toBeVisible();
  await date.fill('2026-11-21');
  await page.getByRole('button', { name: 'Choisir une période' }).click();
  await page.getByLabel('Au', { exact: true }).fill('2026-11-23');
  await expect(fruitRegion.locator('time')).toHaveText(['dimanche 22 novembre 2026', 'lundi 23 novembre 2026']);
});

test('team logins keep their own permissions when the account changes', async ({ page }) => {
  await page.goto('/');
  for (const member of [employee, account, supervisor]) {
    await login(page, member);
    await expect(page.getByRole('link', { name: /Analyse des commandes/ }))
      .toHaveCount(member.role === 'employee' ? 0 : 1);
    await page.getByRole('button', { name: 'Se déconnecter', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Se connecter', exact: true })).toBeVisible();
  }
});

test('shared login persists through routes; publication updates a separate public session', async ({ page, browser }) => {
  const store = await managerStore();
  const before = await store.load(true);
  let model = await store.saveTemplate({ id: randomUUID(), name: `UI ${randomUUID()}`, slots: emptySlots(), example: false });
  const visitor = await browser.newContext();
  const publicPage = await visitor.newPage();
  let planReads = 0;
  publicPage.on('response', (response) => {
    if (new URL(response.url()).pathname === '/rest/v1/published_plan' && response.ok()) planReads += 1;
  });
  try {
    await publicPage.goto('http://127.0.0.1:5181/#/herbs');
    await expect(publicPage.locator('.stand-heading h2')).toHaveText(before.published.name);
    await expect.poll(() => planReads).toBeGreaterThanOrEqual(2);
    const beforeLabels = await publicPage.locator('.slot').evaluateAll((slots) => slots.map((slot) => slot.getAttribute('aria-label')));
    await expect(publicPage.getByRole('button', { name: 'Éditeur', exact: true })).toHaveCount(0);
    await page.goto('/');
    await login(page);
    await page.getByRole('link', { name: /Herbes fraîches/ }).click();
    await openEditor(page);
    await selectTemplate(page, model.name);
    await chooseHerb(page, 'Basilic');
    await page.locator('.slot').first().click();
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.getByText('Modèle enregistré.', { exact: true })).toBeVisible();
    expect(await publicPage.locator('.slot').evaluateAll((slots) => slots.map((slot) => slot.getAttribute('aria-label')))).toEqual(beforeLabels);
    await page.getByRole('button', { name: 'Appliquer au présentoir', exact: true }).click();
    await expect(publicPage.locator('.stand-heading h2')).toHaveText(model.name, { timeout: 15000 });
    await filled(publicPage, 1);
    await page.getByRole('link', { name: 'Accueil', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Se déconnecter', exact: true })).toBeVisible();
    await page.getByRole('link', { name: /Herbes fraîches/ }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Se déconnecter', exact: true })).toBeVisible();
    await filled(page, 1);
    await openEditor(page);
    await selectTemplate(page, model.name);
    await chooseHerb(page, 'Menthe');
    await page.locator('.slot').nth(1).click();
    await page.getByRole('button', { name: 'Se déconnecter', exact: true }).click();
    await confirm(page, 'Annuler');
    await filled(page, 2);
    await page.getByRole('button', { name: 'Se déconnecter', exact: true }).click();
    await confirm(page, 'Abandonner les modifications');
    await expect(page.getByRole('button', { name: 'Se connecter', exact: true })).toBeVisible();
    await filled(page, 1);
    await expect(page.getByRole('button', { name: 'Éditeur', exact: true })).toHaveCount(0);
    // An employee tab returns from the menu to the latest published plan.
    await publicPage.getByRole('link', { name: 'Accueil', exact: true }).click();
    const fresh = (await store.load(true)).templates.find(({ id }) => id === model.id);
    await store.applyTemplate({ ...fresh, name: `${model.name} suivant`, slots: emptySlots() });
    await publicPage.getByRole('link', { name: /Herbes fraîches/ }).click();
    await filled(publicPage, 0);
    await expect(publicPage.locator('.stand-heading h2')).toHaveText(`${model.name} suivant`);
  } finally {
    const current = await store.load(true);
    const source = current.templates.find(({ id }) => id === before.published.templateId) || current.templates[0];
    await store.applyTemplate({ ...source, name: before.published.name, slots: before.published.slots });
    model = current.templates.find(({ id }) => id === model.id);
    if (model) await store.deleteTemplate(model);
    await visitor.close();
  }
});

test('waste dashboard ranks subgroups, reveals articles and keeps report controls independent', async ({ page }) => {
  const longName = 'Pommes 1 sélection du verger, variété ancienne à chair croquante KG';
  const products = [
    [1, 'Aubergine CH', 'Légumes', 'Aubergines', 'Aubergines KG', '1001'],
    [2, 'Aubergine IMP', 'Légumes', 'Aubergines', 'Aubergines KG', '1002'],
    [3, 'Aubergine Bio', 'Légumes', 'Aubergines Bio', 'Aubergines Bio KG', '1003'],
    ...Array.from({ length: 10 }, (_, index) => [
      index + 4, `Pomme ${index + 1}`, 'Fruits', 'Pommes', index === 0 ? longName : `Pommes ${index + 1} KG`,
    ]),
  ];
  const historical = Array.from({ length: 53 }, (_, index) => [
    index + 20, `Poire ${index + 1}`, 'Fruits', 'Poires', `Poires ${index + 1} KG`,
  ]);
  const entries = [
    ...products.map(([id]) => ['2026-11-13', id, 1435 - id * 100, 2870 - id * 200]),
    ...historical.map(([id]) => ['2026-10-02', id, 100, 200]),
  ];
  let requests = 0;
  await page.route('**/rest/v1/rpc/get_demo_waste_report', (route) => route.fulfill({ json: {
    coverage: [['2026-10-01', '2026-11-21']],
    days: ['2026-10-31', '2026-11-21'],
    products: [[1, 'Poire de démonstration', 'Fruits', 'Poires', 'Poires KG', '4709']],
    entries: [[0, 1, 1000, 2000], [1, 1, 2700, 5400]],
  } }));
  await page.route('**/rest/v1/rpc/get_waste_dashboard', (route) => {
    requests += 1;
    return route.fulfill({ json: {
      importedAt: '2026-11-20T06:30:00Z', coverage: [['2026-09-01', '2026-11-14']], products: [...products, ...historical], entries,
    } });
  });

  async function select(scope, name, option) {
    await scope.getByRole('combobox', { name, exact: true }).click();
    await scope.getByRole('listbox', { name, exact: true }).getByRole('option', { name: option, exact: true }).click();
  }

  await page.clock.setFixedTime(new Date('2026-12-02T11:00:00Z'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/waste');
  await expect(page.getByText('Mode démo', { exact: true })).toBeVisible();
  await expect(page.getByText('Données simulées jusqu’au')).toBeVisible();
  await expect(page.getByText('Dernier import', { exact: true })).toHaveCount(0);
  await expect(page.locator('.waste-total').first()).toHaveText(/^27\sCHF$/);
  await expect(page.getByRole('columnheader', { name: '21 nov.', exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: '22 nov.', exact: true })).toHaveCount(0);
  const monthly = page.locator('.waste-summary').last();
  await expect(monthly.locator('.waste-total')).toHaveText(/^37\sCHF$/);
  await select(monthly, 'Période', 'Décembre 2026');
  await expect(monthly).toContainText('1 déc. – 31 décembre 2026');
  const novemberRange = '1 nov. – 30 novembre 2026';
  await select(monthly, 'Période', 'Novembre 2026');
  await expect(monthly).toContainText(novemberRange);
  await expect(monthly.locator('.waste-total')).toHaveText(/^27\sCHF$/);
  for (const selector of ['.waste-trend', '.waste-detail', '.waste-heat']) {
    const panel = page.locator(selector);
    await select(panel, 'Période', 'Novembre 2026');
    await expect(panel).toContainText(novemberRange);
  }
  await expect(page.getByRole('columnheader', { name: '30 nov.', exact: true })).toBeVisible();
  await noOverflow(page);
  expect(requests).toBe(0);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page);
  await page.clock.setFixedTime(new Date('2026-11-21T11:00:00Z'));
  await page.reload();
  const summaries = page.locator('.waste-summary');
  const first = summaries.first();
  const dashboard = page.locator('.waste-page');
  await expect(summaries).toHaveCount(3);
  await expect(page.getByText('Mode démo', { exact: true })).toHaveCount(0);
  const freshness = dashboard.locator('.waste-freshness');
  await expect(freshness.getByText('Dernier jour chargé')).toBeVisible();
  await expect(freshness.locator('time[datetime="2026-11-13"]')).toBeVisible();
  await expect(dashboard.locator('select')).toHaveCount(0);
  const firstPeriod = first.getByRole('combobox', { name: 'Période' });
  await expect(firstPeriod).toHaveText('Dernier jour chargé');
  await expect(first).toContainText('13 novembre 2026');
  await expect(first.locator('.waste-total')).toHaveText(/^96\sCHF$/);
  await select(first, 'Période', 'Hier');
  await expect(first).toContainText('20 novembre 2026');
  await expect(first).toContainText('Aucune donnée pour cette période.');
  await select(first, 'Période', 'Aujourd’hui');
  await expect(first).toContainText('21 novembre 2026');
  await select(first, 'Période', 'Avant-hier');
  await expect(first).toContainText('19 novembre 2026');
  await select(first, 'Période', 'Choisir une date');
  const date = first.getByLabel('Date du rapport');
  await date.focus();
  await expect(date).toHaveCSS('outline-width', '1px');
  const periodBox = await firstPeriod.boundingBox();
  const dateBox = await date.boundingBox();
  expect(dateBox.x).toBeGreaterThanOrEqual(periodBox.x + periodBox.width);
  expect(Math.abs(dateBox.y + dateBox.height / 2 - periodBox.y - periodBox.height / 2)).toBeLessThanOrEqual(2);
  await date.fill('2026-11-14');
  await expect(first.locator('.waste-total')).toHaveText(/^0\sCHF$/);
  await date.fill('2026-11-13');
  await expect(first.locator('.waste-total')).toHaveText(/^96 CHF$/);
  await select(dashboard, 'Évaluation des pertes', 'Prix de vente (Ventes)');
  await expect(first.locator('.waste-total')).toHaveText(/^191 CHF$/);
  await expect(page.getByRole('columnheader', { name: 'Pertes au prix de vente (CHF)' })).toBeVisible();
  await select(dashboard, 'Évaluation des pertes', 'Prix d’achat (PA)');
  await expect(summaries.nth(1)).toContainText('8 nov. – 14 novembre 2026');
  const week = 'Cette semaine (Semaine 47)';
  await select(summaries.nth(1), 'Période', week);
  await expect(summaries.nth(1)).toContainText('Aucune donnée pour cette période.');
  await select(summaries.nth(1), 'Période', '7 derniers jours');
  const fruits = first.getByRole('button', { name: /^Fruits \d/ });
  await expect(first.locator('.waste-breakdown button').first()).toHaveText(/^Fruits/);
  await expect(first.locator('.waste-breakdown button').nth(1)).toHaveText(/^Légumes/);
  await fruits.hover();
  await expect(first.locator('.waste-ring-slice[data-category="Fruits"]')).toHaveClass(/is-active/);
  const ring = first.locator('.waste-ring');
  const ringBounds = await ring.boundingBox();
  await ring.hover({ position: { x: ringBounds.width - 8, y: ringBounds.height / 2 } });
  await expect(fruits).toHaveAttribute('aria-pressed', 'true');
  await select(first, 'Classement par', 'Groupe');
  await expect(first.getByRole('button', { name: /^Pommes Fruits/ })).toBeVisible();
  await select(first, 'Classement par', 'Produit');
  await first.getByRole('button', { name: 'Aubergines KG', exact: true }).click();
  await expect(first.getByText('Aubergine IMP')).toBeVisible();
  await expect(first.getByText('1002')).toBeVisible();
  await first.getByRole('button', { name: 'Aubergines KG', exact: true }).click();

  const trend = page.locator('.waste-trend');
  const detail = page.locator('.waste-detail');
  await select(trend, 'Période', week);
  await expect(trend.getByText('Aucune donnée pour cette période.')).toBeVisible();
  await expect(detail.locator('tbody tr')).toHaveCount(12);
  await select(detail, 'Période', week);
  await expect(detail.locator('tbody tr')).toHaveCount(0);
  await select(detail, 'Période', '30 derniers jours');

  const group = detail.getByRole('button', { name: 'Groupe', exact: true });
  await expect(group).toBeDisabled();
  await detail.getByRole('button', { name: 'Catégorie', exact: true }).click();
  const categoryMenu = detail.getByRole('group', { name: 'Catégorie', exact: true });
  const detailVegetables = categoryMenu.getByRole('checkbox', { name: 'Légumes', exact: true });
  await expect(detailVegetables).toBeChecked();
  await categoryMenu.getByRole('button', { name: 'Tout décocher' }).click();
  await expect(detailVegetables).not.toBeChecked();
  await expect(detail.locator('tbody tr')).toHaveCount(12);
  await page.keyboard.press('Escape');
  await expect(categoryMenu).toBeHidden();
  await detail.getByRole('button', { name: 'Catégorie', exact: true }).click();
  await expect(detailVegetables).toBeChecked();
  await categoryMenu.getByRole('button', { name: 'Tout décocher' }).click();
  await detailVegetables.check();
  await categoryMenu.getByRole('button', { name: 'Appliquer', exact: true }).click();
  await expect(categoryMenu).toBeHidden();
  await expect(detail.locator('tbody tr')).toHaveCount(2);
  await expect(group).toBeEnabled();
  await group.click();
  await detail.getByRole('group', { name: 'Groupe', exact: true }).getByRole('button', { name: 'Aubergines', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(detail.locator('tbody tr')).toHaveCount(1);
  await detail.getByRole('button', { name: 'Aubergines KG', exact: true }).click();
  await expect(detail.locator('tbody tr')).toHaveCount(3);
  await expect(detail.getByText('Aubergine IMP')).toBeVisible();
  await detail.getByRole('button', { name: 'Aubergines KG', exact: true }).click();
  await detail.getByRole('button', { name: 'Catégorie', exact: true }).click();
  await categoryMenu.getByRole('button', { name: 'Tout cocher' }).click();
  await categoryMenu.getByRole('button', { name: 'Appliquer', exact: true }).click();

  await detail.getByRole('button', { name: 'Produit', exact: true }).click();
  await expect(detail.locator('tbody tr').first()).toContainText('Aubergines Bio KG');
  await detail.getByRole('button', { name: 'Produit', exact: true }).click();
  await expect(detail.getByRole('columnheader', { name: 'Produit' })).toHaveAttribute('aria-sort', 'descending');
  await expect(detail.locator('tbody tr').first()).toContainText('Pommes 10 KG');
  await detail.getByRole('button', { name: 'Pertes au PA (CHF)', exact: true }).click();
  await expect(detail.locator('tbody tr').first()).toContainText('Aubergines KG');
  await detail.getByRole('button', { name: 'Pertes au PA (CHF)', exact: true }).click();
  await expect(detail.locator('tbody tr').first()).toContainText('Pommes 10 KG');

  const search = detail.getByRole('searchbox', { name: 'Rechercher un produit' });
  await search.fill('aub');
  await expect(search).toHaveCSS('outline-width', '1px');
  await expect(detail.locator('tbody tr')).toHaveCount(2);
  await expect(detail.locator('tbody')).toContainText('Aubergines KG');
  await expect(detail.locator('tbody')).not.toContainText('Aubergine IMP');
  await trend.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
  await expect(search).toHaveValue('aub');
  await expect(detail.locator('tbody tr')).toHaveCount(2);

  await page.setViewportSize({ width: 390, height: 844 });
  const phonePeriod = await firstPeriod.boundingBox();
  const phoneDate = await date.boundingBox();
  expect(phoneDate.x).toBeGreaterThanOrEqual(phonePeriod.x + phonePeriod.width);
  expect(Math.abs(phoneDate.y + phoneDate.height / 2 - phonePeriod.y - phonePeriod.height / 2)).toBeLessThanOrEqual(2);
  await select(first, 'Période', 'Dernier jour chargé');
  await expect(first.locator('.waste-total')).toHaveText(/^96\sCHF$/);
  for (let index = 1; index < 3; index += 1) {
    const previous = await summaries.nth(index - 1).boundingBox();
    const current = await summaries.nth(index).boundingBox();
    expect(current.y).toBeGreaterThan(previous.y + previous.height - 1);
  }
  await expect(first.locator('.waste-ranking ol > li:visible')).toHaveCount(5);
  await first.getByRole('button', { name: 'Voir le top 10' }).click();
  await expect(first.locator('.waste-ranking ol > li:visible')).toHaveCount(10);

  const chart = page.getByRole('group', { name: /Graphique des pertes par jour/ });
  const trendButton = trend.getByRole('button', { name: 'Choisir les catégories' });
  await trendButton.click();
  const trendMenu = trend.getByRole('group', { name: 'Choisir les catégories' });
  const trendFruits = trendMenu.getByRole('checkbox', { name: 'Fruits', exact: true });
  await expect(trendFruits).toBeChecked();
  await trendMenu.getByRole('button', { name: 'Tout décocher' }).click();
  await expect(trendFruits).not.toBeChecked();
  await expect(chart).toBeVisible();
  await trendMenu.getByRole('button', { name: 'Appliquer', exact: true }).click();
  await expect(trend.getByText('Sélectionnez au moins une catégorie.')).toBeVisible();
  await trendButton.click();
  await expect(trendFruits).not.toBeChecked();
  await trendMenu.getByRole('button', { name: 'Tout cocher' }).click();
  await trendMenu.getByRole('button', { name: 'Appliquer', exact: true }).click();
  await chart.press('End');
  await expect(chart.getByRole('status')).toContainText('14 novembre');
  await expect(chart.getByRole('status')).toContainText('Moyenne mobile');
  const heat = page.locator('.waste-heat');
  await expect(heat.getByRole('columnheader', { name: '8 nov.', exact: true })).toHaveCount(0);
  await heat.getByRole('button', { name: 'Aubergines KG', exact: true }).click();
  await expect(heat.getByText('Aubergine IMP')).toBeVisible();
  await heat.locator('.waste-heat-child .waste-heat-cell').first().click();
  await expect(heat.locator('.waste-heat-selection')).toContainText('CHF');
  await page.setViewportSize({ width: 1024, height: 768 });
  await select(heat, 'Période', 'Mois précédent');
  await expect(heat.locator('tbody tr')).toHaveCount(50);
  await expect(heat.getByRole('columnheader', { name: '31 oct.', exact: true })).toBeVisible();
  expect(await heat.locator('.waste-heat-scroll').evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  const square = await heat.locator('.waste-heat-cell').first().boundingBox();
  expect(Math.abs(square.width - square.height)).toBeLessThanOrEqual(1);
  await heat.getByRole('button', { name: 'Suivant' }).click();
  await expect(heat.locator('tbody tr')).toHaveCount(3);
  await select(heat, 'Période', 'Période personnalisée');
  await heat.getByLabel('Du', { exact: true }).fill('2026-10-01');
  await heat.getByLabel('Au', { exact: true }).fill('2026-10-31');
  await expect(heat.getByText('Choisissez une période de 30 jours maximum.')).toBeVisible();
  await expect(heat.locator('tbody tr')).toHaveCount(0);
  await heat.getByLabel('Au', { exact: true }).fill('2026-10-30');
  await expect(heat.locator('tbody tr')).toHaveCount(50);

  const longLabel = first.locator('.waste-ranking-label').filter({ hasText: longName });
  const clippedTitle = longLabel.locator('.waste-report-title');
  const fullTitle = longLabel.locator('.waste-ranking-tooltip');
  await expect(clippedTitle).toHaveCSS('text-overflow', 'ellipsis');
  await expect(clippedTitle).toHaveCSS('white-space', 'nowrap');
  expect(await clippedTitle.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  await clippedTitle.hover();
  await expect(fullTitle).toHaveText(longName);
  await first.getByRole('heading', { name: 'Top 10' }).hover();
  await expect(fullTitle).toHaveCount(0);

  await test.step('touch highlights clear on release and cancellation, and clipped names open on tap', async () => {
    const touch = await page.context().newCDPSession(page);
    await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    async function startTouch(target) {
      await target.scrollIntoViewIfNeeded();
      const { x, y, width, height } = await target.boundingBox();
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: Math.round(x + width / 2), y: Math.round(y + height / 2) }],
      });
    }

    const cell = heat.locator('.waste-heat-cell').first();
    const selection = heat.locator('.waste-heat-selection');
    for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }]) {
      await page.setViewportSize(viewport);
      for (const type of ['touchEnd', 'touchCancel']) {
        await startTouch(chart);
        await expect(chart.getByRole('status')).toContainText('Moyenne mobile');
        await touch.send('Input.dispatchTouchEvent', { type, touchPoints: [] });
        await expect(chart.getByRole('status')).toHaveCount(0);

        await startTouch(cell);
        await expect(cell).toHaveAttribute('aria-pressed', 'true');
        await expect(heat.locator('th.is-active')).toHaveCount(2);
        await expect(selection).toContainText('CHF');
        await touch.send('Input.dispatchTouchEvent', { type, touchPoints: [] });
        await expect(cell).toHaveAttribute('aria-pressed', 'false');
        await expect(heat.locator('th.is-active')).toHaveCount(0);
        await expect(selection).toBeEmpty();
      }

      await startTouch(clippedTitle);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect(fullTitle).toHaveText(longName);
      await startTouch(first.getByRole('heading', { name: 'Top 10' }));
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect(fullTitle).toHaveCount(0);
    }
    await touch.detach();
  });

  await page.getByRole('button', { name: 'Se déconnecter', exact: true }).click();
  await expect(page.getByText('Mode démo', { exact: true })).toBeVisible();
  await expect(first.locator('.waste-total')).toHaveText(/^27\sCHF$/);
});

test('a failed save during navigation keeps the draft and allows retry', async ({ page }) => {
  const store = await managerStore();
  let model = await store.saveTemplate({ id: randomUUID(), name: `UI ${randomUUID()}`, slots: emptySlots(), example: false });
  try {
    await page.goto('/#/herbs');
    await login(page);
    await expect(page.locator('button.slot')).toHaveCount(48);
    await selectTemplate(page, model.name);
    await chooseHerb(page, 'Basilic');
    await page.locator('.slot').first().click();
    let releaseRequest;
    const gate = new Promise((resolve) => { releaseRequest = resolve; });
    await page.route('**/rest/v1/plan_templates?*', async (route) => {
      if (route.request().method() !== 'PATCH') return route.continue();
      await gate;
      await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Test: temporary outage' }) });
    });
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await page.getByRole('link', { name: 'Accueil', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Opération en cours');
    releaseRequest();
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Abandonner les modifications ?');
    await confirm(page, 'Annuler');
    await filled(page, 1);
    await expect(page.getByText('Modifications non enregistrées', { exact: true })).toBeVisible();
    await page.unroute('**/rest/v1/plan_templates?*');
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.getByText('Modèle enregistré.', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Accueil', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Les outils du rayon');
  } finally {
    model = (await store.load(true)).templates.find(({ id }) => id === model.id);
    if (model) await store.deleteTemplate(model);
  }
});

test('the HUD serves simulations to guests and queries product data after manager login', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const requests = [];
  page.on('request', (request) => {
    const source = request.url().match(/\/rpc\/(get_demo_product_hud|get_cart_product_hud)$/)?.[1];
    if (source) requests.push([source, request.postDataJSON().p_product]);
  });

  await page.goto('/#/visit');
  const draft = page.getByRole('dialog', { name: 'Visite virtuelle en développement' });
  await expect(draft).toBeVisible();
  await draft.getByRole('button', { name: 'Compris' }).click();
  await expect(page.getByText('Mode démo', { exact: true })).toBeVisible();
  const toggle = page.getByRole('button', { name: 'Mode HUD', exact: true });
  const avocado = page.getByRole('button', { name: /Voir les données.*Avocat Hass/ });
  await expect(toggle).toBeEnabled({ timeout: 60_000 });
  await toggle.click();
  await avocado.click();
  await expect(page.locator('.hud-card').getByText('Mode démo', { exact: true })).toBeVisible();
  expect(requests).toEqual([['get_demo_product_hud', 'avocado']]);

  await login(page);
  await expect(draft).toBeHidden();
  await expect(page.getByText('Mode démo', { exact: true })).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Se placer près de la charrette' }).click();
  await avocado.click();
  await expect(page.getByRole('heading', { name: 'Avocat Hass' })).toBeVisible();
  await expect(page.getByRole('button', { name: '30 jours' })).toHaveAttribute('aria-pressed', 'true');
  expect(requests).toEqual([['get_demo_product_hud', 'avocado'], ['get_cart_product_hud', 'avocado']]);
});

test.describe('HUD end date and received losses', () => {
  for (const mode of ['guest', 'manager']) {
    test(`${mode} can pick an inclusive period in the HUD`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.clock.setFixedTime(new Date('2026-11-29T12:00:00+01:00'));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const today = '2026-11-29';
      const wasteThrough = '2026-11-21';
      let ordersThrough = '2026-11-28';
      const shipments = [
        ['2026-10-23', 18, 12], ['2026-11-15', 84, 72], ['2026-11-28', 24, 18],
      ];
      const waste = [{ day: '2026-11-08', unit: 'PCE', quantity: 1 }, { day: wasteThrough, unit: 'PCE', quantity: 45 }];
      const requests = [];
      const rpc = mode === 'guest' ? 'get_demo_product_hud' : 'get_cart_product_hud';
      await page.route(`**/rest/v1/rpc/${rpc}`, (route) => {
        const { p_end_date: requested } = route.request().postDataJSON();
        requests.push(requested);
        const end = requested ?? [wasteThrough, ordersThrough].filter(Boolean).sort()[0];
        const start = shiftDay(end, -29);
        const inWindow = (day) => start <= day && day <= end;
        return route.fulfill({ json: {
          today, periodEnd: end, wasteThrough, ordersThrough, wasteUnit: 'PCE',
          orders: shipments.filter(([day]) => ordersThrough && day <= ordersThrough && inWindow(day)).flatMap(([day, ordered, confirmed]) => [
            { day, unit: 'PCE', kind: 'ordered', quantity: ordered }, { day, unit: 'PCE', kind: 'confirmed', quantity: confirmed },
          ]),
          waste: waste.filter(({ day }) => inWindow(day)),
          wasteDays: Array.from({ length: 30 }, (_, i) => shiftDay(start, i)).filter((day) => day <= wasteThrough),
        } });
      });

      if (mode === 'manager') {
        await page.goto('/');
        await login(page);
      }
      await page.goto('/#/visit');
      if (mode === 'guest') await confirm(page, 'Compris');
      const toggle = page.getByRole('button', { name: 'Mode HUD', exact: true });
      await expect(toggle).toBeEnabled({ timeout: 60_000 });
      await toggle.click();
      const product = page.getByRole('button', { name: /Voir les données.*Avocat Hass/ });
      const card = page.locator('.hud-card');
      const end = card.getByLabel('Fin de période', { exact: true });
      const range = card.locator('.hud-range');
      const totals = card.locator('.hud-summary strong');
      const period = (days) => card.getByRole('button', { name: `${days} jours`, exact: true });
      const close = card.getByRole('button', { name: 'Fermer la fiche produit' });

      await product.click();
      await expect(end).toHaveValue('2026-11-21');
      await expect(range).toHaveText('23 oct. – 21 nov.');
      await expect(card.locator('.hud-summary > div > span')).toHaveText(['Jetées', 'Reçues', 'Taux de perte']);
      await expect(totals).toHaveText(['46 pce', '84 pce', /54,8\s%/]);
      await expect(card.locator('[data-source=waste] tr:has(time[datetime="2026-11-08"]) td')).toHaveText('1 pce');
      await expect(card.locator('[data-source=orders] tr:has(time[datetime="2026-11-15"]) td')).toHaveText('72 pce');

      await period(7).click();
      await expect(end).toHaveValue('2026-11-21');
      await expect(range).toHaveText('15 nov. – 21 nov.');
      await expect(totals).toHaveText(['45 pce', '72 pce', /62,5\s%/]);
      expect(requests).toEqual([null]);

      await end.fill('2026-11-28');
      await period(30).click();
      await expect(end).toHaveValue('2026-11-28');
      await expect(range).toHaveText('30 oct. – 28 nov.');
      await expect(totals).toHaveText(['46 pce', '90 pce', /51,1\s%/]);
      await expect(card.getByText('Déchets chargés jusqu’au 21 nov. 2026')).toBeVisible();
      await expect(card.getByText('Klarys chargé jusqu’au 28 nov. 2026')).toBeVisible();

      await end.fill('2026-10-25');
      await period(7).click();
      await expect(end).toHaveValue('2026-10-25');
      await expect(range).toHaveText('19 oct. – 25 oct.');
      await expect(totals).toHaveText(['0 pce', '12 pce', /^0\s%$/]);
      expect(requests).toEqual([null, '2026-11-28', '2026-10-25']);

      await close.click();
      ordersThrough = '2026-11-18';
      await product.click();
      await expect(end).toHaveValue('2026-11-18');
      await expect(period(30)).toHaveAttribute('aria-pressed', 'true');
      await expect(card.getByText('Klarys chargé jusqu’au 18 nov. 2026')).toBeVisible();

      await close.click();
      ordersThrough = null;
      await product.click();
      await expect(card.getByText('Aucun relevé Klarys chargé.')).toBeVisible();
      await end.fill('2026-11-28');
      await expect(totals).toHaveText(['46 pce', '—', '—']);
    });
  }
});

test.describe('walking with a product HUD on a touchscreen', () => {
  test.use({ hasTouch: true, viewport: { width: 1024, height: 950 }, reducedMotion: 'reduce' });

  for (const mode of ['guest', 'manager']) {
    test(`${mode} can walk, change the history period and dismiss the card`, async ({ page }) => {
      test.setTimeout(160_000);
      const today = '2026-11-25';
      const day = (offset) => shiftDay(today, offset);
      const past = [-29, -27, -26, -20, -12, -7, -6, -3, -2, -1];
      const future = [1, 5];
      const amounts = new Map([[-1, 20], [0, 20], [1, 50]]);
      const orders = [...past, -30, 0, ...future].flatMap((offset) => [
        { day: day(offset), unit: 'PCE', quantity: amounts.get(offset) ?? 10, kind: 'ordered' },
        ...(offset <= 0 ? [{ day: day(offset), unit: 'PCE', quantity: 8, kind: 'confirmed' }] : []),
      ]);
      const rpc = mode === 'guest' ? 'get_demo_product_hud' : 'get_cart_product_hud';
      const requests = [];
      await page.route(`**/rest/v1/rpc/${rpc}`, (route) => {
        requests.push(route.request().postDataJSON().p_product);
        return route.fulfill({ json: {
          today, periodEnd: today, wasteThrough: today, ordersThrough: today, orders,
          waste: [{ day: day(-29), unit: 'PCE', quantity: 10 }], wasteUnit: 'PCE', wasteDays: [...past.map(day), today],
        } });
      });
      // Record the actual rendered camera pose without adding a hook to the app.
      await page.route(/\/visit\/christmas\/viewer\.js(\?|$)/, async (route) => {
        const response = await route.fetch();
        const original = await response.text();
        const body = original.replace(/last\s*=\s*time;/, (statement) => `${statement}
          window.walkCamera = { x: camera.position.x, z: camera.position.z, yaw: camera.rotation.y };`);
        expect(body).not.toBe(original);
        await route.fulfill({ response, body });
      });

      if (mode === 'manager') {
        await page.goto('/');
        await login(page);
      }
      await page.goto('/#/visit');
      if (mode === 'guest') await confirm(page, 'Compris');
      const stage = page.locator('.noel-stage');
      const walk = page.getByRole('button', { name: 'À pied', exact: true });
      const toggle = page.getByRole('button', { name: 'Mode HUD', exact: true });
      const card = page.locator('.hud-card');
      const period = (days) => card.getByRole('button', { name: `${days} jours`, exact: true });
      const product = (name) => page.getByRole('button', { name: `Voir les données · ${name}`, exact: true });
      const dates = (kind) => card.locator(`[data-source=${kind}] tbody time`).evaluateAll((nodes) => nodes.map((node) => node.dateTime));
      const pose = () => page.evaluate(() => window.walkCamera);
      async function moves(press, turn = false) {
        const before = await pose();
        await press();
        await expect.poll(async () => {
          const after = await pose();
          return turn ? Math.abs(after.yaw - before.yaw) : Math.hypot(after.x - before.x, after.z - before.z);
        }).toBeGreaterThan(0.02);
      }
      const key = (name, turn) => moves(() => page.keyboard.press(name), turn);

      await expect(walk).toBeEnabled({ timeout: 60_000 });
      await walk.click();
      await expect.poll(async () => Math.abs((await pose())?.yaw - 0.055)).toBeLessThan(0.005);
      await key('ArrowUp');
      await key('ArrowDown');
      await toggle.click();
      await key('z');
      await key('s');

      // Turn from the aisle towards the baskets by the cart.
      const frame = await stage.boundingBox();
      const x = frame.x + frame.width * 0.75;
      const y = frame.y + frame.height * 0.45;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 450, y + 45, { steps: 5 });
      await page.mouse.up();
      await product('Avocat Hass').click();
      await expect(card).toBeVisible();
      await key('w');
      await key('s');
      await key('ArrowLeft', true);
      await key('ArrowRight', true);
      await expect(stage).toHaveAttribute('data-hud-open', 'true');

      await expect(period(30)).toHaveAttribute('aria-pressed', 'true');
      expect(await dates('orders')).toEqual([...past, 0, ...future].map(day));
      expect(await dates('waste')).toEqual(Array.from({ length: 30 }, (_, index) => day(index - 29)));
      await expect(card.locator('[data-source=orders] tr[data-phase=today] td')).toHaveText('8 pce');
      await expect(card.locator('[data-source=orders] tr[data-phase=future] td').first()).toHaveText('50 pce');
      await expect(card.locator('.hud-summary strong')).toHaveText(['10 pce', '88 pce', /11,4\s%/]);
      const orderList = card.locator('[data-source=orders] .hud-history-scroll');
      await orderList.hover();
      await page.mouse.wheel(0, 120);
      await expect.poll(() => orderList.evaluate((list) => list.scrollTop)).toBeGreaterThan(0);
      const wasteList = card.locator('[data-source=waste] .hud-history-scroll');
      await wasteList.focus();
      await page.keyboard.press('ArrowDown');
      await expect.poll(() => wasteList.evaluate((list) => list.scrollTop)).toBeGreaterThan(0);

      await period(7).tap();
      await expect(period(7)).toHaveAttribute('aria-pressed', 'true');
      expect(await dates('orders')).toEqual([-6, -3, -2, -1, 0, ...future].map(day));
      expect(await dates('waste')).toEqual([-6, -5, -4, -3, -2, -1, 0].map(day));
      for (const name of ['a', 'd', 'q', 'd', 'ArrowUp', 'ArrowDown']) await key(name);
      await key('ArrowLeft', true);
      await key('ArrowRight', true);
      for (const [name, turn] of [['Avancer', false], ['Reculer', false], ['Tourner à gauche', true], ['Tourner à droite', true]]) {
        await moves(() => page.getByRole('button', { name, exact: true }).tap(), turn);
        await expect(stage).toHaveAttribute('data-hud-open', 'true');
      }

      await page.keyboard.press('Escape');
      await expect(card).toBeHidden();
      await product('Ananas Extra Sweet').tap();
      await expect(period(30)).toHaveAttribute('aria-pressed', 'true');
      await card.getByRole('button', { name: 'Fermer la fiche produit' }).tap();
      await expect(card).toBeHidden();
      expect(requests).toEqual(['avocado', 'pineapple']);
    });
  }
});

test('the hosted December tour opens independently of the shared statistics layout', async ({ page }) => {
  test.setTimeout(120_000);
  const layoutRequests = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.endsWith('/published_visit_layout') || pathname.endsWith('/publish_visit_layout')) {
      layoutRequests.push(pathname);
    }
  });
  await page.goto('/');
  await page.getByRole('link', { name: /Visite virtuelle/ }).click();
  await expect(page).toHaveURL(/#\/visit\/decembre$/);
  await expect(page.locator('canvas.noel-canvas')).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
  await expect(page.getByRole('combobox', { name: 'Se placer dans le rayon' })).toHaveValue('aisle');
  await expect(page.getByText('Brouillon local')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mode HUD' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mode déplacement' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Statistiques de performance' })).toHaveAttribute('aria-expanded', 'false');
  await page.getByLabel('Actions de la scène', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ancienne visite avec statistiques' })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter la disposition' }).click(),
  ]);
  expect(JSON.parse(readFileSync(await download.path(), 'utf8'))).toEqual(defaultDecemberLayout());
  expect(layoutRequests).toEqual([]);
});

test('a super manager can protect a draft and publish it for a new visitor', async ({ page, browser }) => {
  test.setTimeout(160_000);
  const client = createClient(settings.VITE_SUPABASE_URL, settings.VITE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  async function publishedLayout() {
    const { data, error } = await client.from('published_visit_layout').select('layout,revision').eq('id', 1).single();
    expect(error).toBeNull();
    return data;
  }
  const initial = await publishedLayout();
  const base = initial.layout ?? defaultVisitLayout();
  const fence = base.fixtures['fence-15'] ?? defaultVisitLayout().fixtures['fence-15'];
  const movedFence = { ...fence, x: fence.x + 0.17 };
  const changed = { ...base, fixtures: { ...base.fixtures, 'fence-15': movedFence } };
  const moveMode = page.getByRole('button', { name: 'Mode déplacement', exact: true });
  const save = page.getByRole('button', { name: 'Enregistrer les modifications', exact: true });
  const leave = page.getByRole('dialog', { name: 'Enregistrer les modifications ?' });
  try {
    await page.goto('/');
    await page.getByRole('link', { name: 'Ancienne visite avec statistiques' }).click();
    await page.getByRole('button', { name: 'Compris' }).click();
    await expect(page.getByRole('button', { name: 'À pied', exact: true })).toBeEnabled({ timeout: 60_000 });
    await expect(moveMode).toHaveCount(0);
    await login(page, supervisor);
    await expect(moveMode).toBeEnabled({ timeout: 60_000 });
    await expect(save).toHaveCount(0);
    await moveMode.click();
    await page.locator('input[type=file]').setInputFiles({
      name: 'layout.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(changed)),
    });
    const importer = page.getByRole('dialog', { name: 'Importer la disposition' });
    await importer.getByRole('button', { name: 'Importer la disposition' }).click();
    await expect(save).toBeEnabled();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Plein écran', exact: true }).click();
    await expect(save).toBeInViewport();
    const viewButtons = await page.locator('.noel-views').boundingBox();
    const editButtons = await page.locator('.noel-heading-actions').boundingBox();
    expect(viewButtons.y).toBeGreaterThanOrEqual(editButtons.y + editButtons.height);
    await page.getByRole('button', { name: 'Quitter le plein écran', exact: true }).click();
    await page.setViewportSize({ width: 1440, height: 1000 });
    expect(await page.evaluate(() => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    })).toBe(true);
    expect(await publishedLayout()).toEqual(initial);

    await page.evaluate(() => history.back());
    await expect(leave).toBeVisible();
    await leave.getByRole('button', { name: 'Rester dans le tour' }).click();
    await expect(page).toHaveURL(/#\/visit$/);
    await expect(save).toBeEnabled();

    await page.route(/\/rpc\/publish_visit_layout(\?|$)/, (route) =>
      route.fulfill({ status: 503, json: { message: 'Temporary interruption' } }), { times: 1 });
    await page.getByRole('navigation', { name: 'Navigation' }).getByRole('link', { name: 'Accueil', exact: true }).click();
    const saveAndLeave = leave.getByRole('button', { name: 'Enregistrer et quitter' });
    await saveAndLeave.click();
    await expect(leave.getByRole('alert')).toContainText('Impossible d’enregistrer');
    await expect(page).toHaveURL(/#\/visit$/);
    expect(await publishedLayout()).toEqual(initial);
    await saveAndLeave.click();
    await expect(page.getByRole('heading', { name: 'Les outils du rayon' })).toBeVisible();
    expect(await publishedLayout()).toMatchObject({ revision: initial.revision + 1, layout: { fixtures: { 'fence-15': movedFence } } });

    const visitor = await browser.newPage();
    try {
      await visitor.goto(new URL('/#/visit', page.url()).href);
      await visitor.getByRole('button', { name: 'Compris' }).click();
      const actions = visitor.getByLabel('Actions de la scène', { exact: true });
      await expect(visitor.getByRole('button', { name: 'À pied', exact: true })).toBeEnabled({ timeout: 60_000 });
      await expect(visitor.getByRole('button', { name: 'Mode déplacement', exact: true })).toHaveCount(0);
      await actions.click();
      const [exported] = await Promise.all([
        visitor.waitForEvent('download'),
        visitor.getByRole('button', { name: 'Exporter la disposition' }).click(),
      ]);
      expect(JSON.parse(readFileSync(await exported.path(), 'utf8')).fixtures['fence-15']).toEqual(movedFence);
    } finally {
      await visitor.close();
    }
  } finally {
    const current = await publishedLayout();
    if (current.revision === initial.revision + 1 && current.layout?.fixtures['fence-15']?.x === movedFence.x) {
      const { error: signInError } = await client.auth.signInWithPassword({ email: supervisor.email, password: supervisor.password });
      expect(signInError).toBeNull();
      const { error } = await client.rpc('publish_visit_layout', { expected_revision: current.revision, snapshot: base });
      expect(error).toBeNull();
    }
  }
});

test('guests browse several demo months and open a HUD for another catalog item', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const guest = createClient(settings.VITE_SUPABASE_URL, settings.VITE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: report, error } = await guest.rpc('get_demo_waste_report');
  expect(error).toBeNull();
  test.skip(!report.products.length, 'Requires the local order and waste imports.');
  const extra = report.products.find(([, name]) => /^Basilic\b/i.test(name));
  const [id, title] = extra;
  const { data: product } = await guest.rpc('get_demo_product_hud', { p_product: String(id) });
  expect(product.wasteName).toBe(title);

  await page.goto('/#/orders');
  await expect(page.getByText('Mode démo', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Choisir une période' }).click();
  await page.getByLabel('Du', { exact: true }).fill(report.days[0]);
  await page.getByLabel('Au', { exact: true }).fill(todayInZurich());
  const fruitGroup = page.getByRole('region', { name: 'Fruits', exact: true });
  await expect(fruitGroup.getByRole('rowheader')).toHaveCount(48);
  const firstReference = await fruitGroup.locator('.orders-reference').first().textContent();
  await fruitGroup.getByRole('button', { name: 'Suivant', exact: true }).click();
  await expect(fruitGroup.getByText(/^49–96 sur /)).toBeVisible();
  await expect(fruitGroup.locator('.orders-reference').first()).not.toHaveText(firstReference);
  const totals = page.getByRole('table', { name: 'Totaux par catégorie' });
  const totalsText = await totals.textContent();
  await page.getByRole('searchbox', { name: 'Rechercher', exact: true }).fill(product.manorVariant);
  await expect(page.getByRole('rowheader').filter({ hasText: product.name }).first()).toBeVisible();
  await expect(totals).toHaveText(totalsText);
  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow(page);

  await page.goto('/#/waste');
  await expect(page.getByRole('group', { name: /Graphique des pertes par jour/ })).toBeVisible();
  const heat = page.locator('.waste-heat');
  await heat.getByRole('combobox', { name: 'Période' }).click();
  await page.getByRole('option', { name: 'Mois précédent' }).click();
  await expect(heat.locator('tbody tr').first()).toBeVisible();
  const months = await heat.locator('th[scope=col] time').evaluateAll((nodes) =>
    nodes.map((node) => new Date(node.dateTime + 'T00:00:00Z').getUTCDay()));
  expect(months).not.toContain(0);
  await noOverflow(page);

  // Bind an existing basket to a fourth catalog product in this browser alone.
  let linked = false;
  await page.route(/\/visit\/pear\/baskets\.js(\?|$)/, async (route) => {
    const response = await route.fetch();
    const original = await response.text();
    const body = original.replace('node.userData.hudTargets = hudTargets;',
      `node.userData.hudTargets = hudTargets.map((target) => target.id === 'avocado'
        ? { ...target, product: ${JSON.stringify(id)} } : target);`);
    linked = body !== original;
    await route.fulfill({ response, body });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/#/visit');
  await page.getByRole('button', { name: 'Compris' }).click();
  const toggle = page.getByRole('button', { name: 'Mode HUD', exact: true });
  await expect(toggle).toBeEnabled({ timeout: 45_000 });
  expect(linked).toBe(true);
  await toggle.click();
  const basket = page.locator('button[data-hud-product="' + id + '"]');
  await expect(basket).toHaveCount(1);
  const [response] = await Promise.all([
    page.waitForResponse((item) => item.url().endsWith('/rpc/get_demo_product_hud') && item.request().method() === 'POST',
      { timeout: 25_000 }),
    basket.evaluate((button) => button.click()),
  ]);
  expect(response.ok()).toBe(true);
  expect(response.request().postDataJSON().p_product).toBe(String(id));
  await expect(page.locator('.hud-card').getByRole('heading', { name: product.name, exact: true })).toBeVisible({ timeout: 15_000 });
  const card = page.locator('.hud-card');
  const wasteRows = card.locator('[data-source=waste] tbody tr');
  await expect(card.getByLabel('Fin de période', { exact: true })).toHaveValue(product.periodEnd);
  await expect(card.getByRole('button', { name: '30 jours' })).toHaveAttribute('aria-pressed', 'true');
  await expect(wasteRows).toHaveCount(30);
  await card.getByRole('button', { name: '7 jours' }).click();
  await expect(wasteRows).toHaveCount(7);
  await card.getByRole('button', { name: '30 jours' }).click();
  await expect(wasteRows).toHaveCount(30);
});

test('an employee can sign in, read product HUD data and sign out without report access', async ({ page }) => {
  test.setTimeout(100_000);
  await page.goto('/');
  await login(page, employee);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const reports = [];
  page.on('request', (request) => {
    if (/\/rpc\/get_(orders_for_delivery|holiday_orders|waste_dashboard|demo_)/.test(request.url())) reports.push(request.url());
  });
  for (const path of ['orders', 'holiday-orders', 'waste']) {
    await expect(page.locator(`a[href="#/${path}"]`)).toHaveCount(0);
  }
  for (const path of ['orders', 'holiday-orders', 'waste']) {
    await page.goto('/#/' + path);
    await expect(page.getByText(/réservée aux gestionnaires/)).toBeVisible();
    await expect(page.getByText('Mode démo', { exact: true })).toHaveCount(0);
  }
  await page.goto('/#/herbs');
  await expect(page.locator('.stand-heading h2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Éditeur' })).toHaveCount(0);
  await page.goto('/#/visit');
  const hud = page.getByRole('button', { name: 'Mode HUD', exact: true });
  await expect(hud).toBeEnabled({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Mode déplacement' })).toHaveCount(0);
  await hud.click();
  const response = page.waitForResponse(/\/rpc\/get_cart_product_hud$/);
  await page.getByRole('button', { name: /Voir les données.*Avocat Hass/ }).click();
  const working = await response;
  expect(working.ok()).toBeTruthy();
  expect((await working.json()).orders).toBeInstanceOf(Array);
  await expect(page.getByRole('button', { name: '30 jours' })).toBeVisible();
  expect(reports).toEqual([]);
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByText('Mode démo', { exact: true }).first()).toBeVisible();
});

test('a manager can rearrange the tour temporarily but cannot save or export changes', async ({ page }) => {
  test.setTimeout(120_000);
  const writes = [];
  page.on('request', (request) => {
    if (request.url().includes('/rpc/publish_visit_layout')) writes.push(request.url());
  });
  await page.goto('/');
  await login(page);
  await page.goto('/#/visit');
  const moveMode = page.getByRole('button', { name: 'Mode déplacement' });
  await expect(moveMode).toBeEnabled({ timeout: 60_000 });
  await moveMode.click();
  await expect(page.getByText(/Essai temporaire/)).toBeVisible();
  const changed = defaultVisitLayout();
  changed.fixtures = { ...changed.fixtures, 'fence-15': { x: 3, z: 4, yaw: 0 } };
  await page.locator('input[type=file]').setInputFiles({
    name: 'layout.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(changed)),
  });
  await page.getByRole('dialog').getByRole('button', { name: 'Importer la disposition' }).click();
  await expect(page.getByRole('button', { name: 'Enregistrer les modifications' })).toHaveCount(0);
  await moveMode.click();
  const actions = page.getByLabel('Actions de la scène', { exact: true });
  await actions.click();
  await expect(page.getByRole('button', { name: 'Exporter la disposition' })).toBeDisabled();
  await actions.click();
  await page.getByRole('navigation', { name: 'Navigation' }).getByRole('link', { name: 'Accueil', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Les outils du rayon' })).toBeVisible();
  await page.goto('/#/visit');
  await expect(moveMode).toBeEnabled({ timeout: 60_000 });
  await actions.click();
  await expect(page.getByRole('button', { name: 'Exporter la disposition' })).toBeEnabled();
  expect(writes).toEqual([]);
});

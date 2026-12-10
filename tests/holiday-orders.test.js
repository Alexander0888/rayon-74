import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarDays, chartDates, dailyQuantities, decemberPeriods, includeUpcoming, matrixDates, matrixRows, readHolidayReport, selectedProducts } from '../src/features/holidayOrders/holidayData.js';
import { periodRange } from '../src/features/waste/wasteData.js';

const range = ['2025-12-01', '2025-12-03'];
const [first, , last] = calendarDays(range);
const box = { unit: 7, per_box: 5, package_quantity_unit_id: 5 };
const mandarin = { ...box, product_name: 'Mandarine', reference: 'M', quantities: { [first]: 3 } };
const report = readHolidayReport({
  days: [first, last],
  products: [
    mandarin,
    { ...mandarin, product_name: 'Mandarine Corse', quantities: { [last]: 7 } },
    { ...mandarin, per_box: 12, package_quantity_unit_id: 6, quantities: { [first]: 4 } },
    { ...mandarin, unit: 6, quantities: { [first]: 9 } },
    { ...box, product_name: 'Clémentine', reference: 'C', quantities: { [first]: 9 } },
    { ...box, product_name: 'Tomate', reference: 'T', quantities: { [first]: 2 } },
    { ...box, product_name: 'Tomate en dés', category: '4e gamme', reference: 'Q', quantities: { [first]: 12 } },
    { ...box, product_name: 'Orange', reference: 'O', quantities: { [last]: 4 } },
  ],
});

test('December presets cover both full months and the holiday dates, and current ranges include known orders', () => {
  assert.deepEqual(decemberPeriods, ['2025-12', '2026-12']);
  for (const month of decemberPeriods) assert.equal(calendarDays(periodRange(month)).length, 31);
  assert.deepEqual(periodRange('lateDecember2025'), ['2025-12-19', '2025-12-31']);
  const today = '2026-12-09';
  const lastPlanned = '2026-12-12';
  assert.deepEqual(includeUpcoming(['2026-12-03', today], today, lastPlanned), ['2026-12-03', lastPlanned]);
  assert.deepEqual(includeUpcoming(range, today, lastPlanned), range);
  assert.deepEqual(includeUpcoming(['2026-12-10', '2026-12-11'], today, lastPlanned), ['2026-12-10', '2026-12-11']);
  assert.deepEqual(matrixDates(['2025-12-30', '2026-01-02'], ['2025-12-31']), ['2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02']);
});

test('delivery totals count boxes and pieces as ordered and keep kilograms separate', () => {
  const fruitVeg = selectedProducts(report, new Set(['Fruits', 'Légumes']));
  assert.deepEqual(dailyQuantities(fruitVeg, range), [
    { day: first, amount: 27, boxes: 18, pieces: 9, pending: 0 },
    { day: last, amount: 11, boxes: 11, pieces: 0, pending: 0 },
  ]);
  const weights = readHolidayReport({ days: [first], products: [{ ...mandarin, unit: 5, quantities: { [first]: 2.5 } }] });
  assert.deepEqual(dailyQuantities(weights.products, range), [{ day: first, amount: null, boxes: 0, pieces: 0, pending: 0 }]);
  assert.deepEqual(dailyQuantities([...fruitVeg, ...weights.products], range, 'weight'), [
    { day: first, amount: 2.5, boxes: 0, pieces: 0, pending: 0 },
    { day: last, amount: null, boxes: 0, pieces: 0, pending: 0 },
  ]);
});

test('comparison aligns sparse December data by calendar day and retains pending portions', () => {
  const day = '2026-12-03';
  const current = readHolidayReport({ days: [day], products: [
    { ...mandarin, quantities: { [day]: 2 }, pending_quantities: { [day]: 4 } },
    { ...mandarin, unit: 6, quantities: { [day]: 3 }, pending_quantities: { [day]: 1 } },
    { ...mandarin, unit: 5, quantities: {}, pending_quantities: { [day]: 12 } },
  ] });
  const points = chartDates([
    { id: '2025', values: dailyQuantities(report.products, range) },
    { id: '2026', values: dailyQuantities(current.products, ['2026-12-01', '2026-12-31']) },
  ], true);
  assert.deepEqual(points.map((p) => p.day), ['2026-12-01', day]);
  assert.equal(points[0].entries['2026'], undefined);
  assert.equal(points[1].entries['2025'].amount, 11);
  assert.deepEqual(points[1].entries['2026'], { day, amount: 10, boxes: 6, pieces: 4, pending: 5 });
});

test('product search and the category filter keep all units available without adding boxes and pieces', () => {
  const fruits = selectedProducts(report, new Set(['Fruits']));
  const rows = matrixRows(fruits, range, 0, 'category', 'mandarine');
  assert.deepEqual(rows.map((row) => [row.unit, row.values.get(first)]), [[7, 7], [6, 9]]);
  assert.deepEqual(matrixRows(fruits, range, 0, 'alphabetical', 'clementine').map((r) => r.name), ['Clémentine']);
  assert.equal(matrixRows(fruits, range, 0, 'alphabetical', 'tomate').length, 0);
});

test('the holiday matrix keeps organic variants distinct and groups mushroom abbreviations under Champignons', () => {
  const line = { ...box, category: 'Légumes', product_name: 'Champ. Paris blanc', reference: 'white', quantities: { [first]: 2 } };
  const { products } = readHolidayReport({ days: [first], products: [
    line,
    { ...line, is_bio: true, quantities: { [first]: 3 } },
    { ...line, reference: 'brown', product_name: 'Champignons - Bruns 225g', is_bio: true },
    { ...line, reference: 'pleurotes', product_name: 'Pleurotes', product_group: 'Champ' },
    { ...line, reference: 'other', product_name: 'Champagne', product_group: 'Autres' },
  ] });
  const [section] = matrixRows(products, range, 7, 'family');
  assert.deepEqual(section.children.map((r) => [r.name, r.values.get(first)]), [['Autres', 2], ['Champignons', 9]]);
  const bio = matrixRows(products, range, 7, 'alphabetical', 'champ bio');
  assert.deepEqual(bio.map((r) => [r.reference, r.values.get(first)]), [['white', 3], ['brown', 2]]);
  assert.equal(products.find((r) => r.reference === 'white' && !r.bio).values.get(first), 2);
});

test('the matrix keeps pack changes separate and lists products and families alphabetically', () => {
  const [fruits, vegetables, freshCut] = matrixRows(report.products, range, 7, 'family');
  assert.deepEqual([fruits.name, vegetables.name, freshCut.name], ['Fruits', 'Légumes', '4e gamme']);
  const [citrus, oranges] = fruits.children;
  assert.deepEqual([citrus.name, oranges.name], ['Clémentines et mandarines', 'Oranges']);
  assert.deepEqual([citrus.values.get(first), citrus.values.get(last)], [16, 7]);
  assert.deepEqual(citrus.children.map((p) => [p.name, p.pack]), [['Clémentine', '5 kg'], ['Mandarine', '5 kg'], ['Mandarine', '12 pièces']]);
  assert.deepEqual(matrixRows(report.products, range, 6, 'category')[0].values.get(first), 9);
  const flat = matrixRows(report.products, [last, last], 7, 'alphabetical');
  assert.deepEqual(flat.map((p) => p.name), ['Mandarine', 'Orange']);
  assert.deepEqual(matrixRows(report.products, range, 7, 'alphabetical').map((p) => p.name),
    ['Clémentine', 'Mandarine', 'Mandarine', 'Orange', 'Tomate', 'Tomate en dés']);
});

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
  const sort = { field: 'name', direction: 1 };
  const rows = matrixRows(fruits, range, 0, 'category', sort, 'mandarine');
  assert.deepEqual(rows.map((row) => [row.unit, row.values.get(first)]), [[7, 7], [6, 9]]);
  assert.deepEqual(matrixRows(fruits, range, 0, 'alphabetical', sort, 'clementine').map((r) => r.name), ['Clémentine']);
  assert.equal(matrixRows(fruits, range, 0, 'alphabetical', sort, 'tomate').length, 0);
});

test('the matrix keeps pack changes separate and sorts products and family subtotals by the selected day', () => {
  const sort = { field: first, direction: -1 };
  const [fruits, vegetables, freshCut] = matrixRows(report.products, range, 7, 'family', sort);
  assert.deepEqual([fruits.name, vegetables.name, freshCut.name], ['Fruits', 'Légumes', '4e gamme']);
  const [citrus, oranges] = fruits.children;
  assert.deepEqual([citrus.name, oranges.name], ['Clémentines et mandarines', 'Oranges']);
  assert.deepEqual([citrus.values.get(first), citrus.values.get(last)], [16, 7]);
  assert.deepEqual(citrus.children.map((p) => [p.name, p.pack]), [['Clémentine', '5 kg'], ['Mandarine', '12 pièces'], ['Mandarine', '5 kg']]);
  assert.deepEqual(matrixRows(report.products, range, 6, 'category', sort)[0].values.get(first), 9);
  const flat = matrixRows(report.products, [last, last], 7, 'alphabetical', { field: 'name', direction: 1 });
  assert.deepEqual(flat.map((p) => p.name), ['Mandarine', 'Orange']);
  assert.deepEqual(matrixRows(report.products, range, 7, 'alphabetical', sort).slice(0, 2).map((p) => p.name), ['Tomate en dés', 'Clémentine']);
});

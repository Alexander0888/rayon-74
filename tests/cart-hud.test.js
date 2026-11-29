import assert from 'node:assert/strict';
import test from 'node:test';
import { shiftDay, todayInZurich } from '../src/app/calendar.js';
import { summarizeProduct, weightInKg } from '../src/features/visit/hud/productData.js';

const today = '2026-11-29';
const day = (offset) => shiftDay(today, offset);
const order = (day, kind, quantity, unit = 'PCE') => ({ day, kind, unit, quantity });
const waste = (day, quantity, unit = 'PCE') => ({ day, unit, quantity });
const coveredDays = (start, count) => Array.from({ length: count }, (_, i) => shiftDay(start, i));
const snapshot = (details) => ({ today, periodEnd: today, orders: [], waste: [], wasteDays: [], wasteUnit: 'PCE', ...details });

test('the HUD sums shipments and waste independently on an inclusive Zurich calendar', () => {
  assert.equal(todayInZurich(new Date('2026-11-28T23:30:00Z')), today);
  const history = snapshot({
    periodEnd: '2026-11-21', wasteThrough: '2026-11-21', ordersThrough: '2026-11-28',
    orders: [
      ['2026-10-23', 18, 12], ['2026-11-15', 84, 72], ['2026-11-28', 24, 18],
    ].flatMap(([date, ordered, confirmed]) => [order(date, 'ordered', ordered), order(date, 'confirmed', confirmed)]),
    waste: [waste('2026-11-08', 1), waste('2026-11-21', 45)],
    wasteDays: coveredDays('2026-10-01', 52),
  });

  const month = summarizeProduct(history, 30);
  assert.deepEqual([month.start, month.end], ['2026-10-23', '2026-11-21']);
  assert.deepEqual(month.totalWaste, [{ unit: 'PCE', quantity: 46 }]);
  assert.deepEqual(month.totalReceived, [{ unit: 'PCE', quantity: 84 }]);
  assert.equal(month.percentage, 46 / 84);
  assert.equal(month.wasteRows.length, 30);
  assert.deepEqual(month.wasteRows.find(({ day }) => day === '2026-11-08').values, [{ unit: 'PCE', quantity: 1 }]);
  assert.deepEqual(month.orderRows.map(({ day }) => day), ['2026-10-23', '2026-11-15']);

  const week = summarizeProduct(history, 7);
  assert.deepEqual([week.start, week.end], ['2026-11-15', '2026-11-21']);
  assert.equal(week.totalWaste[0].quantity, 45);
  assert.equal(week.totalReceived[0].quantity, 72);
  assert.equal(week.percentage, 45 / 72);

  const extended = summarizeProduct(history, 30, undefined, '2026-11-28');
  assert.deepEqual([extended.start, extended.end], ['2026-10-30', '2026-11-28']);
  assert.equal(extended.totalWaste[0].quantity, 46);
  assert.equal(extended.totalReceived[0].quantity, 90);
  assert.equal(extended.percentage, 46 / 90);
  assert.deepEqual(extended.wasteRows.at(-1).values, []);

  const earlier = summarizeProduct(history, 7, undefined, '2026-10-25');
  assert.deepEqual([earlier.start, earlier.end], ['2026-10-19', '2026-10-25']);
  assert.equal(earlier.totalReceived[0].quantity, 12);
  assert.equal(earlier.totalWaste[0].quantity, 0);
  assert.equal(earlier.percentage, 0);
});

test('a partial shipment of two out of ten and one discarded gives a 50% loss', () => {
  const data = summarizeProduct(snapshot({
    orders: [order(day(-4), 'ordered', 10), order(day(-4), 'confirmed', 2)],
    waste: [waste(day(-1), 1)],
  }), 7);
  assert.equal(data.totalReceived[0].quantity, 2);
  assert.equal(data.percentage, 0.5);
});

test('pending and future deliveries stay out of receipts, and a confirmed zero stays visible', () => {
  const history = snapshot({
    wasteDays: [today],
    orders: [order(day(-2), 'ordered', 10), order(day(-2), 'pending', 10), order(day(1), 'ordered', 20),
      order(day(1), 'confirmed', 20)],
  });
  const pending = summarizeProduct(history, 7);
  assert.deepEqual(pending.totalReceived, []);
  assert.deepEqual(pending.orderRows.map(({ day, phase }) => [day, phase]), [[day(-2), 'pending'], [day(1), 'future']]);
  assert.equal(pending.percentage, null);

  history.orders.push(order(today, 'confirmed', 0));
  const confirmedZero = summarizeProduct(history, 7, undefined, day(1));
  assert.deepEqual(confirmedZero.totalReceived, [{ unit: 'PCE', quantity: 0 }]);
  assert.deepEqual(confirmedZero.orderRows.find(({ phase }) => phase === 'today').values, [{ unit: 'PCE', quantity: 0 }]);
  assert.equal(confirmedZero.percentage, null);
});

test('the HUD uses zero for a covered waste day and a dash for missing or incompatible data', () => {
  const history = snapshot({ orders: [order(today, 'confirmed', 16)] });
  const unknownWaste = summarizeProduct(history, 7);
  assert.equal(unknownWaste.percentage, null);
  assert.deepEqual(unknownWaste.totalWaste, []);

  history.wasteDays.push(today);
  const knownZero = summarizeProduct(history, 7);
  assert.equal(knownZero.percentage, 0);
  assert.deepEqual(knownZero.totalWaste, [{ unit: 'PCE', quantity: 0 }]);

  history.orders.push(order(today, 'confirmed', 3, 'COLIS'));
  const incompatible = summarizeProduct(history, 7);
  assert.deepEqual(incompatible.totalReceived, [{ unit: 'PCE', quantity: 16 }, { unit: 'COLIS', quantity: 3 }]);
  assert.equal(incompatible.percentage, null);
});

test('romaine loss estimates both sources in kg when confirmed deliveries mix pieces and weight', () => {
  const history = snapshot({
    orders: [order(day(-2), 'confirmed', 8), order(today, 'confirmed', 5, 'KG')],
    waste: [waste(day(-1), 4)],
  });
  const mixed = summarizeProduct(history, 30, 'salad-romaine');
  assert.equal(mixed.percentage, 2 / 9);
  assert.equal(mixed.percentageEstimated, true);
  assert.equal(weightInKg(mixed.totalReceived, mixed.kgPerPiece), 9);
  assert.equal(weightInKg(mixed.totalWaste, mixed.kgPerPiece), 2);
  assert.equal(summarizeProduct(history, 30, 'salad-butter').percentage, null);
  assert.equal(summarizeProduct({ ...history, waste: [] }, 7, 'salad-romaine').percentage, null);

  const zero = summarizeProduct({ ...history, waste: [], wasteDays: [today] }, 7, 'salad-romaine');
  assert.equal(zero.percentage, 0);
  assert.equal(zero.percentageEstimated, false);

  const pieces = summarizeProduct(history, 7, 'salad-romaine', day(-1));
  assert.equal(pieces.percentage, 0.5);
  assert.equal(pieces.percentageEstimated, false);
});

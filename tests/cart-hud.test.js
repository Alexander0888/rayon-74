import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shiftDay } from '../src/app/calendar.js';
import { summarizeProduct, weightInKg } from '../src/features/visit/hud/productData.js';

const today = '2026-11-25';
const day = (offset) => shiftDay(today, offset);
const order = (offset, kind, quantity, unit = 'PCE') => ({ day: day(offset), kind, quantity, unit });
const waste = (offset, quantity, unit = 'PCE') => ({ day: day(offset), quantity, unit });

test('the product HUD uses inclusive calendar periods for history and totals', () => {
  const past = [-29, -21, -12, -7, -6];
  const snapshot = {
    today, wasteUnit: 'PCE',
    orders: [
      order(1, 'ordered', 50), order(4, 'ordered', 100),
      ...past.flatMap((offset) => [order(offset, 'confirmed', 16), order(offset, 'ordered', 20)]).reverse(),
      order(0, 'ordered', 20), order(0, 'confirmed', 12),
      order(-30, 'confirmed', 200), order(-30, 'ordered', 200),
      order(-3, 'confirmed', 200), order(-3, 'ordered', 200),
    ],
    waste: [waste(-29, 6), waste(-7, 4), waste(-2, 5), waste(-3, 200), waste(-30, 200), waste(1, 200)],
    orderDays: [...past.map(day), day(-30), day(-3), today, day(1)],
    wasteDays: [-30, -29, -21, -12, -7, -3, -2, 0, 1].map(day),
  };
  const month = summarizeProduct(snapshot, 30);
  assert.equal(month.start, day(-29));
  assert.equal(month.wasteRows[0].day, day(-29));
  assert.equal(month.wasteRows.at(-1).day, today);
  assert.deepEqual(month.orderRows.map(({ day, phase }) => [day, phase]), [
    ...past.map((offset) => [day(offset), 'past']), [today, 'today'], [day(1), 'future'],
  ]);
  assert.equal(month.orderRows.at(-1).values[0].quantity, 50);
  assert.equal(month.orderRows.at(-2).values[0].quantity, 12);
  assert.equal(month.totalOrders[0].quantity, 120);
  assert.equal(month.totalWaste[0].quantity, 15);
  assert.equal(month.percentage, 0.1);
  assert.equal(month.comparedDays, 5);
  assert.deepEqual(month.wasteRows.find((row) => row.day === day(-21)).values, [{ unit: 'PCE', quantity: 0 }]);
  assert.deepEqual(month.wasteRows.find((row) => row.day === day(-6)).values, []);

  const week = summarizeProduct(snapshot, 7);
  assert.equal(week.start, day(-6));
  assert.deepEqual(week.orderRows.map(({ day, phase }) => [day, phase]), [
    [day(-6), 'past'], [today, 'today'], [day(1), 'future'],
  ]);
  assert.deepEqual(week.wasteRows.map((row) => row.day), [-6, -5, -4, -2, -1, 0].map(day));
  assert.equal(week.percentage, 0);
  assert.equal(week.comparedDays, 1);
  assert.equal(week.totalWaste[0].quantity, 5);
  assert.equal(week.totalOrders[0].quantity, 40);
});

test('the HUD prefers today’s confirmation, including zero, over an unconfirmed quantity', () => {
  const snapshot = {
    today, wasteUnit: 'PCE', waste: [], wasteDays: [], orderDays: [day(-1), today],
    orders: [order(-1, 'ordered', 8), order(0, 'ordered', 32)],
  };
  const pending = summarizeProduct(snapshot, 7);
  assert.deepEqual(pending.orderRows, [{ day: today, phase: 'today', values: [{ unit: 'PCE', quantity: 32 }] }]);
  assert.equal(pending.totalOrders[0].quantity, 40);
  assert.equal(pending.percentage, null);

  snapshot.orders.push(order(0, 'confirmed', 0));
  assert.deepEqual(summarizeProduct(snapshot, 7).orderRows, [
    { day: today, phase: 'today', values: [{ unit: 'PCE', quantity: 0 }] },
  ]);
});

test('a Sunday snapshot keeps the calendar end date and omits Sunday deliveries and waste', () => {
  const snapshot = {
    today: day(-3), wasteUnit: 'PCE', waste: [waste(-3, 8)], wasteDays: [day(-3)],
    orders: [order(-9, 'confirmed', 8), order(-3, 'ordered', 32), order(-2, 'ordered', 16)],
    orderDays: [day(-9), day(-3), day(-2)],
  };
  const data = summarizeProduct(snapshot, 7);
  assert.equal(data.today, day(-3));
  assert.equal(data.start, day(-9));
  assert.deepEqual(data.orderRows.map(({ day, phase }) => [day, phase]), [[day(-9), 'past'], [day(-2), 'future']]);
  assert.equal(data.wasteRows.at(-1).day, day(-4));
  assert.deepEqual(data.totalWaste, []);
  assert.deepEqual(data.totalOrders, []);
});

test('the HUD preserves separate units and omits a percentage for boxes with unknown packaging', () => {
  const snapshot = {
    today, wasteUnit: 'PCE',
    orders: [order(0, 'ordered', 3, 'COLIS'), order(0, 'ordered', 16)],
    waste: [],
    orderDays: [today], wasteDays: [today],
  };
  const data = summarizeProduct(snapshot, 7);
  assert.equal(data.percentage, null);
  assert.deepEqual(data.totalOrders.map(({ unit, quantity }) => [unit, quantity]), [['COLIS', 3], ['PCE', 16]]);
  assert.deepEqual(data.wasteRows.at(-1).values, [{ unit: 'PCE', quantity: 0 }]);
});

test('the HUD omits a percentage when the comparable ordered quantity is zero', () => {
  const snapshot = {
    today, wasteUnit: 'PCE',
    orders: [order(-1, 'ordered', 0), order(0, 'ordered', 20)],
    waste: [waste(-1, 3)], orderDays: [day(-1), today], wasteDays: [day(-1)],
  };
  const data = summarizeProduct(snapshot, 30);
  assert.equal(data.comparedDays, 1);
  assert.equal(data.totalOrders[0].quantity, 20);
  assert.equal(data.percentage, null);
});

test('romaine loss uses only common days and estimates weight when those orders include kilograms', () => {
  const snapshot = {
    today, wasteUnit: 'PCE',
    orders: [order(-2, 'ordered', 8), order(0, 'ordered', 5, 'KG')],
    waste: [waste(-2, 2), waste(0, 2)],
    orderDays: [day(-2), today], wasteDays: [day(-2)],
  };
  const pieces = summarizeProduct(snapshot, 7, 'salad-romaine');
  assert.equal(pieces.percentage, 0.25);
  assert.equal(pieces.percentageEstimated, false);
  assert.equal(weightInKg(pieces.totalOrders, pieces.kgPerPiece), 9);

  const kilograms = summarizeProduct({ ...snapshot, wasteDays: [today] }, 7, 'salad-romaine');
  assert.equal(kilograms.percentage, 0.2);
  assert.equal(kilograms.percentageEstimated, true);
  assert.deepEqual(kilograms.wasteRows.at(-1).values, [{ unit: 'PCE', quantity: 2 }]);

  snapshot.wasteDays.push(today);
  const mixed = summarizeProduct(snapshot, 30, 'salad-romaine');
  assert.equal(mixed.percentage, 2 / 9);
  assert.equal(mixed.percentageEstimated, true);
  assert.equal(summarizeProduct(snapshot, 30, 'salad-butter').percentage, null);
  assert.equal(summarizeProduct({ ...snapshot, wasteDays: [] }, 7, 'salad-romaine').percentage, null);
  assert.equal(summarizeProduct({ ...snapshot, orders: [order(0, 'ordered', 0, 'KG')] }, 7, 'salad-romaine').percentage, null);
});

test('salad delivery history keeps unconfirmed orders separate from confirmed quantities and zeros', () => {
  const snapshot = {
    today, wasteUnit: 'PCE', waste: [], wasteDays: [], orderDays: [day(-1), today],
    orders: [
      order(-1, 'ordered', 8), order(-1, 'confirmed', 8), order(-1, 'ordered', 5, 'KG'), order(-1, 'pending', 5, 'KG'),
      order(0, 'ordered', 8), order(0, 'confirmed', 0), order(0, 'ordered', 5, 'KG'), order(0, 'pending', 5, 'KG'),
      order(1, 'ordered', 5, 'KG'),
    ],
  };
  const data = summarizeProduct(snapshot, 7, 'salad-romaine');
  assert.deepEqual(data.orderRows.map(({ day, phase, values }) => [day, phase, values[0]]), [
    [day(-1), 'past', { unit: 'PCE', quantity: 8 }],
    [day(-1), 'pending', { unit: 'KG', quantity: 5 }],
    [today, 'today', { unit: 'PCE', quantity: 0 }],
    [today, 'pending', { unit: 'KG', quantity: 5 }],
    [day(1), 'future', { unit: 'KG', quantity: 5 }],
  ]);
  assert.deepEqual(data.totalOrders, [{ unit: 'PCE', quantity: 16 }, { unit: 'KG', quantity: 10 }]);
});

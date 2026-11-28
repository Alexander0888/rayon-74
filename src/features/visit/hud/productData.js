import { isSunday, shiftDay } from '../../../app/calendar.js';

function quantities(rows) {
  const totals = new Map();
  for (const { unit, quantity } of rows) {
    totals.set(unit, (totals.get(unit) ?? 0) + Number(quantity));
  }
  return [...totals].map(([unit, quantity]) => ({ unit, quantity }));
}

function byDay(rows) {
  const days = new Map();
  for (const row of rows) {
    const entries = days.get(row.day) ?? [];
    entries.push(row);
    days.set(row.day, entries);
  }
  return days;
}

export function summarizeProduct(snapshot, period) {
  const { today, orders, waste, orderDays, wasteDays, wasteUnit } = snapshot;
  const start = shiftDay(today, 1 - period);
  const workingDays = Array.from({ length: period }, (_, index) => shiftDay(start, index))
    .filter((day) => !isSunday(day));
  const periodDays = new Set(workingDays);
  const ordersInPeriod = orders.filter(({ day }) => periodDays.has(day));
  const orderedInPeriod = ordersInPeriod.filter(({ kind }) => kind === 'ordered');
  const confirmedByDay = byDay(ordersInPeriod.filter(({ kind }) => kind === 'confirmed'));
  const todayDelivery = confirmedByDay.get(today) ?? orderedInPeriod.filter(({ day }) => day === today);
  const future = byDay(orders.filter(({ day, kind }) => day > today && kind === 'ordered' && !isSunday(day)));

  const zeroWaste = wasteUnit ? [{ unit: wasteUnit, quantity: 0 }] : [];
  const wasteInPeriod = waste.filter(({ day }) => periodDays.has(day));
  const wasteByDay = byDay(wasteInPeriod);
  const knownWasteDays = new Set(wasteDays);
  const commonDays = new Set(orderDays.filter((day) => periodDays.has(day) && knownWasteDays.has(day)));
  const comparableOrders = quantities(orderedInPeriod.filter(({ day }) => commonDays.has(day)));
  const comparableWaste = quantities(wasteInPeriod.filter(({ day }) => commonDays.has(day)));
  const denominator = comparableOrders[0];
  const numerator = comparableWaste[0]?.quantity ?? 0;
  const percentage = comparableOrders.length === 1 && denominator.quantity > 0 &&
    denominator.unit === wasteUnit && comparableWaste.length <= 1 &&
    (!comparableWaste.length || comparableWaste[0].unit === wasteUnit) && numerator >= 0
    ? numerator / denominator.quantity
    : null;

  const totalWaste = quantities(wasteInPeriod);
  return {
    start, today,
    orderRows: [
      ...[...confirmedByDay].filter(([day]) => day < today).sort(([a], [b]) => a.localeCompare(b))
        .map(([day, values]) => ({ day, phase: 'past', values: quantities(values) })),
      ...(periodDays.has(today) ? [{ day: today, phase: 'today', values: quantities(todayDelivery) }] : []),
      ...[...future].sort(([a], [b]) => a.localeCompare(b))
        .map(([day, values]) => ({ day, phase: 'future', values: quantities(values) })),
    ],
    wasteRows: workingDays.map((day) => ({
      day, phase: day === today ? 'today' : 'past',
      values: wasteByDay.has(day) ? quantities(wasteByDay.get(day)) : knownWasteDays.has(day) ? zeroWaste : [],
    })),
    totalWaste: totalWaste.length || !wasteDays.some((day) => periodDays.has(day)) ? totalWaste : zeroWaste,
    totalOrders: quantities(orderedInPeriod),
    percentage,
    comparedDays: commonDays.size,
    workingDays: workingDays.length,
  };
}

import { isSunday, shiftDay } from '../../../app/calendar.js';

const romaineKgPerPiece = 0.5;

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

export function weightInKg(values, kgPerPiece) {
  if (values.some(({ unit }) => unit !== 'PCE' && unit !== 'KG')) return null;
  return values.reduce((total, { unit, quantity }) => total + quantity * (unit === 'PCE' ? kgPerPiece : 1), 0);
}

export function summarizeProduct(snapshot, period, product) {
  const { today, orders, waste, orderDays, wasteDays, wasteUnit } = snapshot;
  const kgPerPiece = product === 'salad-romaine' ? romaineKgPerPiece : null;
  const start = shiftDay(today, 1 - period);
  const workingDays = Array.from({ length: period }, (_, index) => shiftDay(start, index))
    .filter((day) => !isSunday(day));
  const periodDays = new Set(workingDays);
  const ordersInPeriod = orders.filter(({ day }) => periodDays.has(day));
  const orderedInPeriod = ordersInPeriod.filter(({ kind }) => kind === 'ordered');
  const confirmedByDay = byDay(ordersInPeriod.filter(({ kind }) => kind === 'confirmed'));
  const pendingByDay = byDay(ordersInPeriod.filter(({ kind }) => kind === 'pending'));
  const todayDelivery = confirmedByDay.get(today) ?? orderedInPeriod.filter(({ day }) => day === today);
  const future = byDay(orders.filter(({ day, kind }) => day > today && kind === 'ordered' && !isSunday(day)));

  const zeroWaste = wasteUnit ? [{ unit: wasteUnit, quantity: 0 }] : [];
  const wasteInPeriod = waste.filter(({ day }) => periodDays.has(day));
  const wasteByDay = byDay(wasteInPeriod);
  const knownWasteDays = new Set(wasteDays);
  const commonDays = new Set(orderDays.filter((day) => periodDays.has(day) && knownWasteDays.has(day)));
  const comparableOrders = quantities(orderedInPeriod.filter(({ day }) => commonDays.has(day)));
  const comparableWaste = quantities(wasteInPeriod.filter(({ day }) => commonDays.has(day)));
  const estimateLoss = kgPerPiece !== null && wasteUnit === 'PCE' && comparableOrders.some(({ unit }) => unit === 'KG');
  const matchingUnit = comparableOrders.length === 1 && comparableOrders[0].unit === wasteUnit;
  const orderedQuantity = matchingUnit ? comparableOrders[0].quantity : null;
  const denominator = estimateLoss ? weightInKg(comparableOrders, kgPerPiece) : orderedQuantity;
  const wasteQuantity = comparableWaste[0]?.quantity ?? 0;
  const numerator = estimateLoss ? wasteQuantity * kgPerPiece : wasteQuantity;
  const percentage = denominator > 0 && comparableWaste.every(({ unit }) => unit === wasteUnit) && numerator >= 0
    ? numerator / denominator
    : null;

  const totalWaste = quantities(wasteInPeriod);
  return {
    start, today,
    orderRows: [
      ...workingDays.flatMap((day) => {
        const pending = pendingByDay.get(day);
        const delivery = day === today && !pending ? todayDelivery : confirmedByDay.get(day);
        const rows = [];
        if (delivery) rows.push({ day, phase: day === today ? 'today' : 'past', values: quantities(delivery) });
        if (pending) rows.push({ day, phase: 'pending', values: quantities(pending) });
        return rows;
      }),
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
    percentageEstimated: percentage !== null && estimateLoss,
    kgPerPiece,
    comparedDays: commonDays.size,
    workingDays: workingDays.length,
  };
}

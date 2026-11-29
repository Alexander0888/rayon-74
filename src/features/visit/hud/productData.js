import { shiftDay } from '../../../app/calendar.js';

const romaineKgPerPiece = 0.5;
const percentLabels = [1, 2, 3, 4].map((maximumFractionDigits) =>
  new Intl.NumberFormat('fr', { style: 'percent', maximumFractionDigits }));

export function lossTone(percentage, thresholds) {
  if (!Number.isFinite(percentage)) return 'unknown';
  const { low, high } = thresholds;
  if (percentage < low / 100) return 'low';
  return percentage > high / 100 ? 'high' : 'medium';
}

export function formatLossPercentage(percentage, estimated, thresholds) {
  if (!Number.isFinite(percentage)) return '—';
  const prefix = estimated ? '≈ ' : '';
  if (!thresholds) return prefix + percentLabels[0].format(percentage);
  const tone = lossTone(percentage, thresholds);
  for (const formatter of percentLabels) {
    const parts = formatter.formatToParts(percentage);
    const displayed = parts.filter(({ type }) => ['integer', 'decimal', 'fraction'].includes(type))
      .map(({ type, value }) => type === 'decimal' ? '.' : value).join('');
    if (lossTone(Number(displayed) / 100, thresholds) === tone) {
      return prefix + parts.map(({ value }) => value).join('');
    }
  }
  const limit = tone === 'low' ? thresholds.low : thresholds.high;
  return `${prefix}${tone === 'low' ? '<' : '>'} ${percentLabels[0].format(limit / 100)}`;
}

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

export function summarizeProduct(snapshot, period, product, end = snapshot.periodEnd) {
  const { today, orders, waste, wasteDays, wasteUnit } = snapshot;
  const kgPerPiece = product === 'salad-romaine' ? romaineKgPerPiece : null;
  const start = shiftDay(end, 1 - period);
  const days = Array.from({ length: period }, (_, index) => shiftDay(start, index));
  const inPeriod = ({ day }) => day >= start && day <= end;
  const pastOrders = orders.filter((row) => row.day <= today && inPeriod(row));
  const confirmed = pastOrders.filter(({ kind }) => kind === 'confirmed');
  const confirmedByDay = byDay(confirmed);
  const pendingByDay = byDay(pastOrders.filter(({ kind }) => kind === 'pending'));
  const future = byDay(orders.filter((row) => row.kind === 'ordered' && row.day > today && (end === today || inPeriod(row))));

  const zeroWaste = wasteUnit ? [{ unit: wasteUnit, quantity: 0 }] : [];
  const wasteInPeriod = waste.filter(inPeriod);
  const wasteByDay = byDay(wasteInPeriod);
  const knownWasteDays = new Set(wasteDays);
  const totalWaste = quantities(wasteInPeriod);
  if (!totalWaste.length && days.some((day) => knownWasteDays.has(day))) totalWaste.push(...zeroWaste);
  const totalReceived = quantities(confirmed);

  const nonzeroWaste = totalWaste.filter(({ quantity }) => quantity !== 0);
  const comparableWaste = nonzeroWaste.length ? nonzeroWaste : totalWaste;
  const comparableReceived = totalReceived.filter(({ quantity }) => quantity !== 0);
  const units = new Set([...comparableWaste, ...comparableReceived].map(({ unit }) => unit));
  const matchingUnit = units.size === 1 && (units.has('PCE') || units.has('KG'));
  const estimateLoss = kgPerPiece !== null && units.size === 2 && units.has('PCE') && units.has('KG');
  const received = estimateLoss ? weightInKg(comparableReceived, kgPerPiece) : comparableReceived[0]?.quantity;
  const discarded = estimateLoss ? weightInKg(comparableWaste, kgPerPiece) : comparableWaste[0]?.quantity;
  const percentage = comparableWaste.length && (matchingUnit || estimateLoss) && received > 0 && discarded >= 0
    ? discarded / received
    : null;

  return {
    start, end, today,
    orderRows: [
      ...days.flatMap((day) => {
        const delivery = confirmedByDay.get(day);
        const pending = pendingByDay.get(day);
        const rows = [];
        if (delivery) rows.push({ day, phase: day === today ? 'today' : 'past', values: quantities(delivery) });
        if (pending) rows.push({ day, phase: 'pending', values: quantities(pending) });
        return rows;
      }),
      ...[...future].sort(([a], [b]) => a.localeCompare(b))
        .map(([day, values]) => ({ day, phase: 'future', values: quantities(values) })),
    ],
    wasteRows: days.map((day) => ({
      day, phase: day === today ? 'today' : 'past',
      values: wasteByDay.has(day) ? quantities(wasteByDay.get(day)) : knownWasteDays.has(day) ? zeroWaste : [],
    })),
    totalWaste,
    totalReceived,
    percentage,
    percentageEstimated: percentage > 0 && estimateLoss,
    kgPerPiece,
  };
}

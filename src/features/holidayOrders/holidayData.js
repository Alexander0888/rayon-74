import { shiftDay } from '../../app/calendar.js';
import { holidayOrders as copy, locale, orders } from '../../content/fr.js';
import { categoryKeys, orderCategory, quantityLabel } from '../orders/ordersData.js';

export const decemberPeriods = ['2025-12', '2026-12'];
export const quantityUnits = [7, 6, 5];
const fold = (value) => value.normalize('NFD').replace(/\p{Mark}/gu, '').toLowerCase();

export function includeUpcoming(range, today, lastPlanned) {
  return range && range[0] <= today && today <= range[1] && lastPlanned > range[1]
    ? [range[0], lastPlanned] : range;
}
const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
export const formatNumber = (amount) => numbers.format(amount);

export function calendarDays([from, to]) {
  const days = [];
  for (let day = from; day <= to; day = shiftDay(day, 1)) {
    days.push(day);
    if (day === to) break;
  }
  return days;
}

export function matrixDates([from, to], covered) {
  const months = new Set([from.slice(0, 7), to.slice(0, 7)]);
  for (const day of covered) if (day >= from && day <= to) months.add(day.slice(0, 7));
  return [...months].sort().flatMap((month) => {
    const end = new Date(`${month}-01T00:00:00Z`);
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    const first = `${month}-01`;
    const last = end.toISOString().slice(0, 10);
    return calendarDays([first < from ? from : first, last > to ? to : last]);
  });
}

function productFamily(product) {
  const name = product.product_name.trim().replace(/^(?:(?:bnp|tp|mini|bio|lokal|local)\s+)+/i, '');
  const folded = name.normalize('NFD').replace(/\p{Mark}/gu, '').toLowerCase();
  if (/^(?:clementines?|mandarines?)\b/.test(folded)) return copy.clementines;
  if (/^oranges?\b/.test(folded)) return copy.oranges;
  if (/^tomates?\b/.test(folded)) return copy.tomatoes;
  if (product.product_group) return product.product_group;
  // Unmatched Klarys variants still share a family, including multi-word product names.
  const family = name.match(/^(?:pommes? de terre|fruits? de la passion|feuilles? de chêne|choux? de Bruxelles|patates? douces?|[\p{L}-]+)/iu);
  return family?.[0] || name;
}

function add(map, day, value) {
  map.set(day, (map.get(day) ?? 0) + value);
}

export function readHolidayReport({ days, products }) {
  const rows = new Map();
  for (const product of products) {
    const category = orderCategory(product);
    const key = JSON.stringify([category, product.reference, product.unit, product.per_box, product.package_quantity_unit_id]);
    if (!rows.has(key)) {
      const pack = product.per_box > 0 && [5, 6].includes(product.package_quantity_unit_id)
        ? quantityLabel(product.per_box, product.package_quantity_unit_id) : orders.unavailableValue;
      rows.set(key, {
        key, name: product.product_name, reference: product.reference, category, family: productFamily(product),
        pack, unit: product.unit, values: new Map(), pending: new Map(),
      });
    }
    const row = rows.get(key);
    for (const [day, quantity] of Object.entries(product.quantities)) add(row.values, day, Number(quantity));
    for (const [day, quantity] of Object.entries(product.pending_quantities ?? {})) {
      add(row.pending, day, Number(quantity));
      add(row.values, day, Number(quantity));
    }
  }
  return { covered: new Set(days), products: [...rows.values()] };
}

export function selectedProducts(report, selected) {
  return report?.products.filter((row) => selected.has(orders.groups[row.category])) ?? [];
}

export function dailyQuantities(products, [from, to], measure = 'count') {
  const deliveries = new Map();
  for (const product of products) {
    const included = measure === 'weight' ? product.unit === 5 : product.unit === 6 || product.unit === 7;
    for (const [day, value] of product.values) {
      if (value <= 0 || day < from || day > to) continue;
      if (!deliveries.has(day)) deliveries.set(day, { day, amount: null, boxes: 0, pieces: 0, pending: 0 });
      if (!included) continue;
      const point = deliveries.get(day);
      if (product.unit === 7) point.boxes += value;
      if (product.unit === 6) point.pieces += value;
      point.amount = (point.amount ?? 0) + value;
      point.pending += product.pending.get(day) ?? 0;
    }
  }
  return [...deliveries.values()].sort((a, b) => a.day.localeCompare(b.day));
}

// December overlays share calendar dates, even when delivery weekdays differ between years.
export function chartDates(series, comparison) {
  const dates = new Map();
  for (const line of series) {
    for (const value of line.values) {
      const day = comparison ? `2026-12-${value.day.slice(8)}` : value.day;
      if (!dates.has(day)) dates.set(day, { day, entries: {} });
      dates.get(day).entries[line.id] = value;
    }
  }
  return [...dates.values()].sort((a, b) => a.day.localeCompare(b.day));
}

function groupRow(key, name, kind, unit, children) {
  const values = new Map();
  const pending = new Map();
  for (const child of children) {
    for (const [day, count] of child.values) add(values, day, count);
    for (const [day, count] of child.pending) add(pending, day, count);
  }
  return { key, name, kind, unit, children, values, pending };
}

export function matrixRows(available, [from, to], unit, layout, sort, search = '') {
  const words = fold(search.trim()).split(/\s+/).filter(Boolean);
  const products = available.filter((row) => {
    if (unit && row.unit !== unit) return false;
    if (words.length && !words.every((word) => fold(`${row.name} ${row.reference}`).includes(word))) return false;
    return [...row.values.keys()].some((day) => day >= from && day <= to);
  });
  const byName = (a, b) => collator.compare(a.name, b.name) || collator.compare(a.key, b.key);
  const compare = sort.field === 'name'
    ? (a, b) => sort.direction * byName(a, b)
    : (a, b) => sort.direction * ((a.values.get(sort.field) ?? 0) - (b.values.get(sort.field) ?? 0)) || byName(a, b);
  products.sort(compare);
  if (layout === 'alphabetical') return products;
  const sections = [];
  for (const category of [...categoryKeys, 'unclassified']) {
    for (const sectionUnit of unit ? [unit] : quantityUnits) {
      let children = products.filter((row) => row.category === category && row.unit === sectionUnit);
      if (!children.length) continue;
      if (layout === 'family') {
        const families = new Map();
        for (const child of children) {
          if (!families.has(child.family)) families.set(child.family, []);
          families.get(child.family).push(child);
        }
        children = [...families].map(([name, items]) => groupRow(
          JSON.stringify([category, sectionUnit, name]), name, 'family', sectionUnit, items,
        )).sort(compare);
      }
      sections.push(groupRow(JSON.stringify([category, sectionUnit]), orders.groups[category], 'category', sectionUnit, children));
    }
  }
  return sections;
}

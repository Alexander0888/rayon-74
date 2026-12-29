import { bowlSize, stackHeight } from '../saladBowls/dimensions.js';
import { caseProfile, saladShelves, sideBaskets, trayRecess, wireRadius } from './shelves.js';
import { gaugeLayout } from './gauges.js';

// Only the sample positions replace 01's envelopes. Every editable cell
// reserves its whole footprint even when it is temporarily empty.
const [base, middle, rear, top] = saladShelves;
const checks = gaugeLayout();
const deck = checks.filter(g => g.level === base && g.kind === 'bowl');
const upper = checks.filter(g => g.level === top);
const stack = checks.find(g => g.level === middle);
export const sampleSlots = [];
export const samplePieces = [];
const used = new Set();
const sizes = { rampon: bowlSize, bianca: bowlSize };

function bowl(type, serial, variant, degrees) {
  return { id: 'takeaway-' + type + '-' + String(serial).padStart(3, '0'), type, variant, yaw: degrees * Math.PI / 180 };
}
const rampon = (...args) => bowl('rampon', ...args);
const bianca = (...args) => bowl('bianca', ...args);
function fill(name, seat, pieces) {
  used.add(seat);
  const slot = sampleSlots.length, capacity = seat.count ?? 1;
  const h = seat.kind === 'bowl' ? stackHeight(capacity) : seat.h;
  sampleSlots.push({ ...seat, id: 'ta-' + name, capacity, h });
  pieces.forEach((piece, layer) => samplePieces.push({ ...piece, slot, layer }));
}

// ID and recipe belong to the package. A change in rendering order,
// position, rotation or number of neighbours never re-rolls its contents.
// Bottom to top. The first three stacks also give two distinct swaps.
const rows = [
  [
    [rampon(1, 0, 4), rampon(2, 1, -5)],
    [bianca(1, 1, 8), bianca(2, 2, 5)],
    [rampon(3, 2, -11), rampon(4, 0, 12)],
    [bianca(3, 0, 3), bianca(4, 1, -7)],
    [bianca(5, 2, -6), bianca(6, 0, 6)],
    [rampon(5, 1, 14), rampon(6, 2, 4)],
  ], [
    [rampon(7, 1, -12), rampon(8, 0, 13)],
    [bianca(7, 0, 11), bianca(8, 1, -13)],
    [rampon(9, 0, 1), rampon(10, 2, 6)],
    [bianca(9, 1, -7), bianca(10, 2, 15)],
    [bianca(11, 2, 19), bianca(12, 1, -4)],
    [rampon(11, 2, -8), rampon(12, 1, 9)],
  ], [
    [rampon(13, 2, 7)], [bianca(13, 0, 6)], [rampon(14, 1, 28)],
    [bianca(14, 1, -15)], [bianca(15, 2, 18)], [rampon(15, 0, -4)],
  ],
];
rows.forEach((row, r) => row.forEach((pieces, c) => fill('deck-' + (c + 1) + '-' + (r + 1), deck[c * 4 + r], pieces)));
fill('middle-1', stack, [rampon(16, 2, -4), rampon(17, 1, 6), rampon(18, 0, 8)]);
fill('middle-2', { ...stack, count: 2, u: .875 }, [bianca(16, 2, -9)]);
fill('middle-3', { ...stack, count: 2, u: 1.075, depth: .624 }, []);
const pairs = checks.filter(g => g.level === rear && g.kind === 'bowl');
fill('rear-1', pairs[0], [bianca(17, 1, -5), bianca(18, 0, 6)]);
fill('rear-2', pairs[1], [bianca(19, 2, 10), bianca(20, 1, -9)]);
fill('top-2', upper[1], [bianca(21, 2, 9), bianca(22, 0, -3)]);
fill('top-3', upper[2], [rampon(19, 0, -8), rampon(20, 2, 14)]);

// These two temporary tray sizes are deliberately selectable to test
// rejections at the avocado strip and immediately in front of the niche.
for (const type of ['square', 'avocado']) {
  checks.filter(g => g.kind === type).forEach((seat, i) => {
    sizes[type] ??= { width: seat.w, depth: seat.d, height: seat.h };
    const key = type + '-' + (i + 1);
    fill(key, seat, [{ id: 'takeaway-gauge-' + key, type, variant: 0, yaw: 0 }]);
  });
}
export const fixedGauges = checks.filter(g => !used.has(g));
export function packageSize(piece) { return sizes[piece.type]; }

// Containment within pre-checked, disjoint cells is sufficient for any
// combination of neighbours. Check all four corners after tray rotation.
export function fitsCell(piece, { slot, layer, yaw }) {
  const seat = sampleSlots[slot], size = packageSize(piece);
  if (!seat || !size || !Number.isInteger(layer) || layer < 0 || layer >= seat.capacity || !Number.isFinite(yaw)) return false;
  if (seat.kind !== (size.diameter ? 'bowl' : piece.type)) return false;
  if (size.height + layer * (size.stackStep ?? 0) > seat.level.clearance) return false;
  if (size.diameter) return size.diameter <= Math.min(seat.w, seat.d);
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  for (const x of [-size.width / 2, size.width / 2]) for (const z of [-size.depth / 2, size.depth / 2]) {
    if (Math.abs(x * cos + z * sin) > seat.w / 2 + 1e-7 ||
        Math.abs(z * cos - x * sin) > seat.d / 2 + 1e-7) return false;
  }
  return true;
}

export function freeEnvelope(cell) {
  const { level, u, depth, w, d } = cell;
  const l = u - w / 2, r = u + w / 2, f = depth - d / 2, b = depth + d / 2;
  if (cell.h > level.clearance || l < level.left || r > level.right || f < level.front || b > level.back ||
      l < b * Math.tan(Math.PI / 8) || f < caseProfile.grille[1]) return false;
  if (b > caseProfile.liner && (level !== rear || l < trayRecess.left || r > trayRecess.right)) return false;
  const overlaps = (left, right, front, back) => l < right && left < r && f < back && front < b;
  for (const basket of sideBaskets(level)) {
    if (overlaps(basket.left - wireRadius, basket.right + wireRadius, basket.front - wireRadius, basket.end + wireRadius)) return false;
  }
  return ![...sampleSlots, ...fixedGauges].some(g => g !== cell && g.level === level &&
    overlaps(g.u - g.w / 2, g.u + g.w / 2, g.depth - g.d / 2, g.depth + g.d / 2));
}
if (!sampleSlots.every(freeEnvelope)) throw new Error('A Take Away cell overlaps a neighbour or the cabinet');

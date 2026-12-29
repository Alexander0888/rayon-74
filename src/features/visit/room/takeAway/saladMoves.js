import { fitsCell, packageSize, samplePieces, sampleSlots } from './saladSample.js';

const originals = new Map(samplePieces.map(p => [p.id, p]));
const slots = new Map(sampleSlots.map((cell, i) => [cell.id, i]));
const start = ({ slot, layer, yaw }) => ({ slot, layer, yaw });
export const initialPositions = () => samplePieces.map(start);

export function poseAt(piece, { slot, layer, yaw }) {
  const { level, u, depth } = sampleSlots[slot];
  return { x: u, y: level.y + layer * (packageSize(piece).stackStep ?? 0), z: -depth, yaw };
}

export function validPositions(pieces, positions) {
  if (positions.length !== pieces.length) return false;
  const occupied = new Map();
  for (const [i, location] of positions.entries()) {
    if (!fitsCell(pieces[i], location)) return false;
    const { slot, layer } = location;
    const mask = occupied.get(slot) ?? 0;
    if (mask & (1 << layer)) return false;
    occupied.set(slot, mask | (1 << layer));
  }
  // No gap in a stack, including a copy restored from JSON.
  for (const mask of occupied.values()) if ((mask & (mask + 1)) !== 0) return false;
  return true;
}

function settle(positions, removed) {
  return positions.map(p => p.slot === removed.slot && p.layer > removed.layer ? { ...p, layer: p.layer - 1 } : p);
}

// A direct drop exchanges the two exact layers. Stacking is a separate
// explicit action, never an accidental side effect of an occupied target.
export function moveOne(pieces, positions, index, { slot, other, stack = false }) {
  const from = positions[index];
  if (!from || !sampleSlots[slot] || index === other) return null;
  const target = positions[other];
  const count = positions.filter(p => p.slot === slot).length;
  if (target ? target.slot !== slot : count || stack) return null;
  let next;
  if (target && !stack) {
    next = positions.slice();
    next[index] = { ...target, yaw: from.yaw };
    next[other] = { ...from, yaw: target.yaw };
  } else {
    if (slot === from.slot || (stack && target.layer !== count - 1)) return null;
    next = settle(positions, from);
    next[index] = { slot, layer: count, yaw: from.yaw };
  }
  return validPositions(pieces, next) ? next : null;
}

export function encodePosition({ slot, layer, yaw }) {
  return { slot: sampleSlots[slot].id + ':' + (layer + 1), yaw };
}

export function sampleRecord(pieces, positions) {
  return Object.fromEntries(pieces.flatMap(({ id }, i) => {
    const p = positions[i], origin = originals.get(id);
    if (origin && p.slot === origin.slot && p.layer === origin.layer && p.yaw === origin.yaw) return [];
    return [[id, encodePosition(p)]];
  }));
}

export function withoutCopy(pieces, positions, index) {
  const rest = pieces.filter((_, i) => i !== index);
  return sampleRecord(rest, settle(positions, positions[index]).filter((_, i) => i !== index));
}

export function readSample(record = {}, copies = {}) {
  const pieces = samplePieces.slice();
  for (const [id, source] of Object.entries(copies)) {
    if (!originals.has(source)) {
      if (typeof source !== 'string' || source.startsWith('takeaway-')) return null;
      continue;
    }
    if (!id.startsWith('copy-') || !Object.hasOwn(record, id)) return null;
    pieces.push({ ...originals.get(source), id });
  }
  const ids = new Set(pieces.map(p => p.id));
  for (const [id, p] of Object.entries(record)) {
    if (!p || ((id.startsWith('takeaway-') || String(p.slot).startsWith('ta-')) && !ids.has(id))) return null;
  }
  const positions = [];
  for (const piece of pieces) {
    if (!Object.hasOwn(record, piece.id)) {
      positions.push(start(piece));
      continue;
    }
    const { slot, yaw = 0 } = record[piece.id];
    const match = typeof slot === 'string' && /^(ta-[\w-]+):([1-9])$/.exec(slot);
    if (!match) return null;
    positions.push({ slot: slots.get(match[1]), layer: Number(match[2]) - 1, yaw });
  }
  return validPositions(pieces, positions) ? { pieces, positions } : null;
}

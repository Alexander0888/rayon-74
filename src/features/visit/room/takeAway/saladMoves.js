import { formats, saladShelves } from './shelves.js';
import { cellAt, fitsCell, formerPieces, formerSlots, previousPieces, packageSize, samplePieces, slotId, stackLimit } from './saladSample.js';

const previous = new Map(previousPieces.map(p => [p.id,p]));
const originals = new Map(samplePieces.map(p => [p.id, p]));
const start = ({ slot, layer, yaw }) => ({ slot, layer, yaw });
export const initialPositions = () => samplePieces.map(start);

export function poseAt(piece, { slot, layer, yaw }) {
  const { level, u, depth } = cellAt(piece, slot);
  return { x: u, y: level.y + layer * packageSize(piece).stackStep, z: -depth, yaw };
}

// Derive all lanes from actual residents, including those in the back.
// The last removal releases the footprint, even if the front was empty.
export function lanesFor(pieces, positions) {
  const tiers = saladShelves.map(() => new Map());
  if (pieces.length !== positions.length) return null;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i], piece = pieces[i];
    if (!p || !piece || !fitsCell(piece, p)) return null;
    const { tier, level, format, left, right, row } = cellAt(piece, p.slot);
    const map = tiers[tier];
    if (!map.has(left)) {
      const rows = Array.from({ length: level.rows[format] }, () => []);
      map.set(left, { tier, left, right, format, rows });
    }
    const lane = map.get(left);
    if (lane.format !== format || lane.rows[row][p.layer] !== undefined) return null;
    lane.rows[row][p.layer] = i;
  }

  const result = tiers.map(map => [...map.values()].sort((a,b) => a.left - b.left));
  for (const lanes of result) {
    for (const [index, lane] of lanes.entries()) {
      if (index && lanes[index - 1].right > lane.left) return null;
      for (const stack of lane.rows) {
        if (!stack.length) continue;
        if (stack[0] === undefined) return null;
        const support = packageSize(pieces[stack[0]]).support;
        for (const item of stack) {
          if (item === undefined || packageSize(pieces[item]).support !== support) return null;
        }
      }
    }
  }
  return result;
}

export function validPositions(pieces, positions) {
  return !!lanesFor(pieces, positions);
}

// Fill gaps only with the requested footprint. A newly inserted small
// pot takes 124 mm, leaving the rest for the next independent lane.
export function openCells(pieces, positions, piece) {
  const format = packageSize(piece).format;
  const width = Math.round(formats[format].width * 1000);
  const cells = [];
  for (const [tier,lanes] of lanesFor(pieces, positions).entries()) {
    const level = saladShelves[tier];
    let from = 0;
    function gap(end) {
      for (; from + width <= end; from += width) {
        for (let row = 0; row < level.rows[format]; row++) cells.push(cellAt(piece,slotId(tier,from,row)));
      }
    }
    for (const lane of lanes) {
      gap(lane.left);
      if (lane.format === format) lane.rows.forEach((stack,row) => {
        if (!stack.length) cells.push(cellAt(piece,slotId(tier,lane.left,row)));
      });
      from = lane.right;
    }
    gap(Math.round(level.width*1000));
  }
  return cells;
}

function settle(positions, removed) {
  return positions.map(p => p.slot === removed.slot && p.layer > removed.layer ? { ...p, layer: p.layer - 1 } : p);
}

export function canStack(pieces, positions, index, other) {
  const from = positions[index], p = positions[other];
  if (!from || !p || p.slot === from.slot) return false;
  const size = packageSize(pieces[index]);
  if (size.support !== packageSize(pieces[other]).support) return false;
  if (positions.some(q => q.slot === p.slot && q.layer > p.layer)) return false;
  return p.layer + 1 < stackLimit(pieces[index], cellAt(pieces[other], p.slot).level);
}

// Commit the whole proposal or none. Each package keeps its own yaw.
// A simple drop exchanges one layer, Empiler appends on a compatible lid.
export function moveOne(pieces, positions, index, { slot, other, stack = false }) {
  const from = positions[index], target = positions[other];
  if (!from || index === other || !cellAt(pieces[index],slot)) return null;
  if (other !== undefined && (!target || target.slot !== slot)) return null;
  if (!target && positions.some(p => p.slot === slot)) return null;
  if (stack && !canStack(pieces,positions,index,other)) return null;
  let next;
  if (target && !stack) {
    next = positions.slice();
    next[index] = { ...target, yaw: from.yaw };
    next[other] = { ...from, yaw: target.yaw };
  } else {
    next = settle(positions, from);
    next[index] = { slot, layer: stack ? target.layer + 1 : 0, yaw: from.yaw };
  }
  return validPositions(pieces,next) ? next : null;
}

export function encodePosition({ slot, layer, yaw }) {
  // Grid addresses stay the same in the editor. Only the saved prefix
  // identifies the stock relative to which unchanged positions are omitted.
  return { slot: slot.replace(/^ta2-/, 'ta3-') + ':' + (layer + 1), yaw };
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

function decode(entry) {
  const match = typeof entry?.slot === 'string' && /^(ta[23]-[1-4]-\d+-[1-4]):([123])$/.exec(entry.slot);
  if (!match) return null;
  return { slot: match[1].replace(/^ta3-/, 'ta2-'), layer: Number(match[2])-1, yaw: entry.yaw ?? 0 };
}

const former = new Map(formerPieces.map(p => [p.id,p]));
export function isFormerSample(record) {
  return Object.values(record).some(p => typeof p?.slot === 'string' && /^ta2?-/.test(p.slot));
}

// d403716 exports were sparse. Restore all 49 original parcels and their
// copies first, then fit the added samples around them without overwriting.
function migrate(pieces, record, copies) {
  const retained = [], placed = [];
  for (const piece of pieces) {
    const old = former.get(copies[piece.id] ?? piece.id);
    const entry = record[piece.id];
    if (!old) {
      if (entry || copies[piece.id]) return null;
      continue;
    }
    let position = start(old);
    if (entry) {
      const match = typeof entry.slot === 'string' && /^(ta-[\w-]+):([123])$/.exec(entry.slot);
      if (!match || !formerSlots.has(match[1])) return null;
      const key = match[1];
      const required = key.startsWith('ta-square-') ? 'square' : key.startsWith('ta-avocado-') ? 'avocado' : 'bowl';
      if (required !== packageSize(piece).support && !(required === 'square' && piece.type === 'square')) return null;
      position = { slot: formerSlots.get(key), layer: Number(match[2])-1, yaw: entry.yaw ?? 0 };
    }
    retained.push(piece);
    placed.push(position);
  }
  if (!validPositions(retained,placed)) return null;
  for (const piece of pieces.filter(p => !former.has(copies[p.id] ?? p.id))) {
    const works = p => validPositions([...retained,piece],[...placed,p]);
    let position = start(previous.get(piece.id));
    if (!works(position)) {
      const options = placed.map(p => ({ slot:p.slot, layer:p.layer+1, yaw:piece.yaw }))
        .concat(openCells(retained,placed,piece).map(c => ({ slot:c.slot, layer:0, yaw:piece.yaw })));
      position = options.find(works);
      if (!position) return null;
    }
    retained.push(piece);
    placed.push(position);
  }
  const byId = new Map(retained.map((p,i) => [p.id,placed[i]]));
  return pieces.map(p => byId.get(p.id));
}

export function readSample(record = {}, copies = {}) {
  const pieces = samplePieces.slice();
  for (const [id, source] of Object.entries(copies)) {
    if (!originals.has(source)) {
      if (typeof source !== 'string' || source.startsWith('takeaway-')) return null;
      continue;
    }
    if (!id.startsWith('copy-') || !Object.hasOwn(record,id)) return null;
    pieces.push({ ...originals.get(source), id });
  }
  const ids = new Set(pieces.map(p => p.id));
  // Never mix two different sparse baselines in one import. A layout
  // with no Take Away addresses keeps all unrelated December changes.
  let generation;
  for (const [id,p] of Object.entries(record)) {
    if (!p) return null;
    const tag = typeof p.slot === 'string' && /^ta[23]?-/.exec(p.slot)?.[0];
    if (!ids.has(id)) {
      if (id.startsWith('takeaway-') || tag) return null;
      continue;
    }
    if (!tag || (generation && generation !== tag)) return null;
    generation = tag;
  }
  const baseline = generation === 'ta2-' ? previous : originals;
  const positions = generation === 'ta-' ? migrate(pieces,record,copies) :
    pieces.map(p => Object.hasOwn(record,p.id) ? decode(record[p.id]) : start(baseline.get(p.id)));
  return positions && validPositions(pieces,positions) ? { pieces, positions } : null;
}

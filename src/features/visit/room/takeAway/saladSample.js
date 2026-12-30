import { bowlSize } from '../saladBowls/dimensions.js';
import { formats, saladShelves } from './shelves.js';

// A lane describes the footprint only. The seat on the lid and the height
// limit are separate properties (in particular for the two carrot pots).
const bowl = { ...bowlSize, format: 'large', support: 'bowl' };
const cup = {
  format: 'small', support: 'pot', diameter: .120, width: .120, depth: .120,
  height: .071, stackStep: .068, supportRadius: .048,
};
const tray = { format: 'large', support: 'tray', width: .174, depth: .174, height: .042, stackStep: .042 };
const sizes = {
  rampon: bowl, bianca: bowl, terre: bowl, estivale: bowl, fermiere: bowl, maison: bowl,
  taboule: cup, grecque: cup, fantaisie: cup, carottes150: cup,
  carottes250: { ...cup, height: .131, stackStep: .131, support: 'tall' },
  square: tray,
  rolls: { ...tray, format: 'small', width: .105, depth: .118, height: .058, stackStep: .058, support: 'rolls' },
  avocado: { ...tray, width: .166, depth: .170, height: .054, stackStep: .054, support: 'avocado' },
};
export function packageSize(piece) { return sizes[piece.type]; }
export function stackLimit(piece, level) {
  const { format, support } = packageSize(piece);
  return format === 'large' ? level.maxLarge : support === 'tall' ? 1 : 2;
}

// Width is measured from the left edge of the usable part, in integer mm.
// No recipe, rendering index or permanent assignment of a lane to a format
// is encoded in a place. A cleared lane immediately frees its whole width.
export function slotId(tier, left, row) {
  return 'ta2-' + (tier + 1) + '-' + left + '-' + (row + 1);
}

export function cellAt(piece, slot) {
  const match = typeof slot === 'string' && /^ta2-([1-4])-(0|[1-9]\d{0,3})-([1-4])$/.exec(slot);
  const size = packageSize(piece);
  if (!match || !size) return null;
  const tier = Number(match[1])-1, left = Number(match[2]), row = Number(match[3])-1;
  const level = saladShelves[tier], format = size.format, { width, pitch } = formats[format];
  const right = left + Math.round(1000 * width);
  if (left % 4 || right > Math.round(level.width*1000) || row >= level.rows[format]) return null;
  const u = level.left + left/1000 + width/2;
  const depth = level.front + (row+.5)*pitch;
  return { slot, tier, level, format, left, right, row, u, depth, width, pitch };
}

export function fitsCell(piece, { slot, layer, yaw }) {
  const cell = cellAt(piece, slot);
  if (!cell || !Number.isFinite(yaw) || !Number.isInteger(layer) || layer < 0) return false;
  const { level, width, pitch, depth } = cell, size = packageSize(piece);
  if (layer >= stackLimit(piece, level) || layer * size.stackStep + size.height > level.clearance) return false;
  if (depth + pitch/2 > level.back + 1e-7) return false;
  if (size.diameter) return size.diameter <= Math.min(width, pitch);
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  for (const x of [-size.width/2, size.width/2]) for (const z of [-size.depth/2, size.depth/2]) {
    if (Math.abs(x*cos + z*sin) > width/2 + 1e-7 || Math.abs(z*cos - x*sin) > pitch/2 + 1e-7) return false;
  }
  return true;
}

// Preserve the identities and variants of every package in the first
// local sample, including the old tray IDs used by exported files.
const original = new Map();
export const formerSlots = new Map();
function remember(type, serial, variant, angle, name, layer, slot) {
  const id = type === 'avocado' || type === 'square' ? 'takeaway-gauge-' + type + '-' + serial :
    'takeaway-' + type + '-' + String(serial).padStart(3, '0');
  const piece = { id, type, variant, yaw: angle*Math.PI/180, slot, layer };
  original.set(id, piece);
  formerSlots.set('ta-' + name, slot);
}
const variants = {
  rampon: [[0,4],[1,-5],[2,-11],[0,12],[1,14],[2,4],[1,-12],[0,13],[0,1],[2,6],[2,-8],[1,9],
    [2,7],[1,28],[0,-4],[2,-4],[1,6],[0,8],[0,-8],[2,14]],
  bianca: [[1,8],[2,5],[0,3],[1,-7],[2,-6],[0,6],[0,11],[1,-13],[1,-7],[2,15],[2,19],[1,-4],
    [0,6],[1,-15],[2,18],[2,-9],[1,-5],[0,6],[2,10],[1,-9],[2,9],[0,-3]],
};
const serials = { rampon: 0, bianca: 0 };
function formerStack(name, type, count, slot) {
  for (let layer=0; layer<count; layer++) {
    const serial = ++serials[type];
    remember(type, serial, ...variants[type][serial-1], name, layer, slot);
  }
}
for (let row=0; row<3; row++) {
  ['rampon','bianca','rampon','bianca','bianca','rampon'].forEach((type,c) => {
    formerStack('deck-' + (c+1) + '-' + (row+1), type, row === 2 ? 1 : 2, slotId(0, c*192, row));
  });
}
formerStack('middle-1', 'rampon', 3, slotId(1,0,0));
formerStack('middle-2', 'bianca', 1, slotId(1,192,0));
formerSlots.set('ta-middle-3', slotId(1,384,0));
formerStack('rear-1', 'bianca', 2, slotId(2,880,1));
formerStack('rear-2', 'bianca', 2, slotId(2,1072,1));
formerStack('top-2', 'bianca', 2, slotId(3,192,0));
formerStack('top-3', 'rampon', 2, slotId(3,384,0));
for (let i=0; i<4; i++) remember('square',i+1,i,0,'square-'+(i+1),0,slotId(2,496+i*192,0));
for (let i=0; i<3; i++) remember('avocado',i+1,i%2,0,'avocado-'+(i+1),0,slotId(0,1152,i));
export const formerPieces = [...original.values()];

function bowlId(type, n) { return original.get('takeaway-'+type+'-'+String(n).padStart(3,'0')); }
const r = n => bowlId('rampon', n), b = n => bowlId('bianca', n);
function pack(type, n, variant = n % 3, angle = 0) {
  return original.get('takeaway-gauge-'+type+'-'+n) ??
    { id: 'takeaway-'+type+'-'+n, type, variant, yaw: angle*Math.PI/180 };
}

// Sparse ta2 exports refer to this exact cde3e07 order and arrangement.
export const previousPieces = [];
function fill(tier, left, row, ...items) {
  const slot = slotId(tier, left, row);
  items.forEach((piece,layer) => previousPieces.push({ ...piece, slot, layer }));
}

// Photo 1: five round lines and avocado trays. Leave the rightmost
// strip open for trying either format without clearing a whole lane.
// Only the first three rows of the deep deck may ever be used.
const a = n => pack('avocado',n,n%2);
[
  [[r(1),pack('terre',1,0,-10)],[b(1),pack('estivale',1,0,5)],[r(3),r(4)],
    [b(3),pack('fermiere',1,0,8)],[b(5),b(6)],[a(1),a(4)]],
  [[r(7),pack('terre',2,1,6)],[b(7),pack('estivale',2,1,-9)],[r(9),r(10)],
    [pack('fermiere',2,1,-7),b(9)],[b(11),b(12)],[a(3),a(6)]],
  [[r(13),r(2)],[b(13),b(2)],[r(14),r(5)],[b(14),b(4)],[b(15),b(8)],[a(2),a(5)]],
].forEach((row,j) => row.forEach((items,i) => fill(0,192*i,j,...items)));

// Keep the third place clear for trying either lane width next to
// the two standard lines. All front centres use the same depth formula.
fill(1,0,0,r(16),r(17),r(18));
fill(1,192,0,b(16));
fill(1,0,1,r(8),r(6));
fill(1,192,1,b(10));
['taboule','taboule','grecque','grecque','fantaisie'].forEach((type,i) => {
  const x = 576+i*124, n = i*6+1;
  fill(1,x,0,pack(type,n,0,-6+i*2),pack(type,n+1,1,8-i*4));
  fill(1,x,1,pack(type,n+2,2,5));
  if (i === 0 || i === 3) {
    fill(1,x,2,pack(type,n+3,0,-8));
    fill(1,x,3,pack(type,n+4,1,9));
  }
});

for (let i=0; i<4; i++) {
  const x = i*124;
  if (i<2) fill(2,x,0,pack('carottes150',i*2+1,0,-4),pack('carottes150',i*2+2,1,6));
  else fill(2,x,0,pack('carottes250',i-1,0,i===2?8:-12));
  fill(2,x,1,pack('carottes250',i+3,1,9));
  if (i!==1) fill(2,x,2,pack('carottes250',i+7,2,-7));
  fill(2,496+i*192,0,pack('square',i+1));
}
fill(2,496,1,pack('square',5,4));
fill(2,880,1,b(17),b(18));
fill(2,1072,1,b(19),b(20));

fill(3,0,0,r(11),pack('maison',1,0));
fill(3,192,0,b(21),b(22));
fill(3,384,0,r(19),r(20));
fill(3,576,0,r(15),pack('maison',2,1));
fill(3,768,0,r(12),pack('maison',3,2));
fill(3,960,0,pack('rolls',1,0));
fill(3,1084,0,pack('square',6,3),pack('square',7,4));

// Restock the front only for a fresh visit. Keep the full identity,
// variant, rotation and array order of each parcel. The row behind
// the second avocado line remains usable for a large parcel.
const placed = new Map();
function seat(tier,left,row,...items) {
  items.forEach(({id},layer)=>placed.set(id,{ slot:slotId(tier,left,row), layer }));
}
seat(0,1152,0,a(2),a(5));
seat(0,1152,1,a(6));
seat(0,960,2,r(8),r(6));
seat(1,0,1,b(16),b(10));

// From the triple Rampon stack, four lanes of semolina, three of Greek
// salad, then pasta. Alternate the visible batches along the counter.
const cups = [
  ['taboule',1,2], ['taboule',5,3], ['taboule',8,7], ['taboule',4,9],
  ['grecque',13,14,21], ['grecque',20,15], ['grecque',23,19,22], ['fantaisie',25,26,27],
];
cups.forEach(([type,first,second,rear],i) => {
  const x=192+i*124;
  seat(1,x,0,pack(type,first),pack(type,second));
  if(rear)seat(1,x,1,pack(type,rear));
});

// Four lanes, five recipes and the two original pairs behind. Display
// both right-hand boxes separately under the canopy.
seat(2,688,0,pack('square',2),pack('square',5));
seat(3,1276,0,pack('square',7));

export const samplePieces = previousPieces.map(piece=>({ ...piece,...placed.get(piece.id) }));

import { peelStart } from '../macro/surface.js';

// Unwrapped turn along the *cut*. Across a tear, s and s+1 name the
// same point on the resting fruit, but belong to different turns.
export const turns = 4.4, pitch = (peelStart.v - .05) / turns;
const { sin, cos, exp, PI, min, max, floor, ceil } = Math;
const tau = 2 * PI;
const smooth = t => (t = min(1, max(0, t))) * t * (3 - 2 * t);
export const wrap = x => x - floor(x);

// A low undulation changes the width. Smaller, non-periodic tears are
// measured in fractions of the ~20 mm pitch. Keep the terminal points.
export function seam(s) {
  const x = tau * s, fade = smooth(s * 7) * smooth((turns - s) * 7);
  return peelStart.v - pitch * s + fade * (
    .0038 * sin(2.79*x + .71) + .0022 * cos(5.23*x - .6) +
    .00138 * sin(13.6*x + 1.05*sin(7.2*x)) + .00092 * sin(28.4*x - .8*cos(11.7*x))
    + .00069 * sin(61.7*x + .72*sin(22*x)) + .00032 * cos(104.4*x - .5*sin(41.8*x))
  );
}

export function turnAt(u, v) {
  // Use the monotone list of boundary latitudes at this longitude. A
  // radial line can enter the end caps, but never cuts through a pole.
  const a = peelStart.u - u;
  let s = a + ceil((peelStart.v - v) / pitch - a);
  if (v < seam(s)) s++;
  else if (v > seam(s - 1)) s--;
  return s;
}

export function lipWidth(s) {
  // Distribute the small compression over a broader patch where the
  // white layer is yielding and no meniscus is nearby.
  return .049 + .061*smooth((s-2.89)*4) + .026*smooth((s-1)*6)*smooth((1.85-s)*6);
}

export function bandAt(s, q) {
  return { u: wrap(peelStart.u - s), v: seam(s - 1) * (1 - q) + seam(s) * q };
}

// One small buckle before the peel releases. Both margins compress.
// Only the free margin rises. The cap and peduncle share one rigid root.
export function crease(u, v, s) {
  const x = (u - peelStart.u - Math.round(u - peelStart.u)) * 51;
  const y = (v - peelStart.v) * 100;
  const d = y - .38 * x;
  const dent = exp(-((x + 1.3) ** 2 / 24 + (d + 1.16) ** 2 / 5));
  const lift = s > 0 && s < .52 ? smooth(s / .09)
    * exp(-((x + 3.7) ** 2 / 25 + d * d / 8.3)) : 0;
  return [lift, dent];
}

// Sample the same tear on both sides of every clipped source triangle.
// The attachment index is continuous across a UV wrap; position, normal
// and pore address remain the original material coordinates.
export function splitGrid(skin) {
  const { position, normal, uv, index } = skin;
  const nx = Math.round(1 / uv[2]), stride = nx + 1;
  const rows = position.length / (3 * stride);
  const vertexCount = stride * rows;
  const limit = vertexCount + 32 * stride;
  const rest = new Float32Array(limit * 3), normals = new Float32Array(limit * 3);
  const chart = new Float32Array(limit * 2), band = new Float32Array(limit * 4);
  rest.set(position); normals.set(normal); chart.set(uv);
  const indices = new Uint32Array(index.length + 160 * stride);
  const cuts = new Map(), edges = [];
  let end = vertexCount, n = 0;
  // A wrapped longitude is only an atlas address. The integer added to a
  // column below is always local to that side of the atlas meridian.
  const winding = new Int8Array(vertexCount);
  const values = new Float64Array(stride * 7);
  for (let i = 0; i < stride; i++) {
    const a = peelStart.u - i / nx;
    for (let j = -1; j <= 5; j++) values[(j + 1) * stride + i] = seam(a + j);
  }
  const sample = (id, boundary) => values[(boundary + 1) * stride + id % stride] - uv[2*id + 1];
  function mark(id, s) {
    band[4*id] = s;
    if (s>0 && s<turns) {
      const d = chart[2*id+1] - seam(s);
      band[4*id+3] = 1 - smooth(d/lipWidth(s));
    }
    if (chart[2*id + 1] < .801) return;
    const [lift, dent] = crease(chart[2*id], chart[2*id+1], s);
    band[4*id+1] = lift;
    band[4*id+2] = dent;
  }
  for (let id = 0; id < vertexCount; id++) {
    const a = peelStart.u - (id % stride) / nx;
    let j = ceil((peelStart.v - uv[id*2+1]) / pitch - a);
    if (sample(id, j) > 0) j++;
    else if (sample(id, j - 1) < 0) j--;
    // Only the actual cut separates vertices. At each end the last
    // triangle fan is part of the same surface as the end of the strip.
    winding[id] = j;
    mark(id, a + j);
  }
  function cut(a, b, boundary) {
    if (a > b) [a, b] = [b, a];
    const key = a * (stride + 2) + b - a;
    let id = cuts.get(key);
    if (id !== undefined) return id;
    const da = sample(a, boundary), t = da / (da - sample(b, boundary));
    id = end;
    end += 2;
    for (const [array, size] of [[rest, 3], [normals, 3], [chart, 2]]) {
      for (let k = 0; k < size; k++) {
        const x = array[size*a+k], y = array[size*b+k];
        array[size*id+k] = array[size*(id+1)+k] = x + (y-x)*t;
      }
    }
    const s = peelStart.u - chart[2*id] + boundary;
    mark(id, s);
    mark(id+1, s+1);
    cuts.set(key, id);
    return id;
  }
  function face(a,b,c) {
    indices[n++] = a; indices[n++] = b; indices[n++] = c;
  }
  for (let j = 0; j < index.length; j += 3) {
    let a = index[j], b = index[j+1], c = index[j+2];
    if (winding[a] === winding[b] && winding[b] === winding[c]) { face(a,b,c); continue; }
    // a is the lone corner, b and c on the other bank.
    if (winding[a] === winding[b]) [a,b,c] = [c,a,b];
    else if (winding[a] === winding[c]) [a,b,c] = [b,c,a];
    const boundary = min(winding[a], winding[b]);
    const s = peelStart.u - uv[2*a] + boundary;
    if (s < -.002 || s > turns + .002) { face(a,b,c); continue; }
    const ab = cut(a,b,boundary), ac = cut(a,c,boundary);
    const bank = winding[a] === boundary ? 0 : 1;
    face(a, ab+bank, ac+bank);
    face(b, c, ac+1-bank);
    face(b, ac+1-bank, ab+1-bank);
    edges.push(bank ? ac : ab, bank ? ab : ac);
  }
  if (end > limit || n > indices.length) throw new Error('Calabre strip topology exceeded its preallocation');
  return { position: rest.subarray(0, 3*end), normal: normals.subarray(0, 3*end),
    uv: chart.subarray(0, 2*end), band: band.subarray(0,4*end),
    index: indices.subarray(0, n), edges: new Uint32Array(edges), vertexCount };
}

// Variable white pith inside a denser, thinner flavedo. Radial shrink
// avoids folds in the inside of the small stem and blossom depressions.
export function thickness(x, y, z) {
  return 1.89 + .146 * sin(x * .31 + y * .26) * cos(z * .47 - .11 * x)
    + .106 * sin(.85 * y + .68 * z + sin(.94 * x))
    + .087 * cos(2.15 * x + .89 * y - 1.76 * z) + .056 * sin(3.61 * z - y * 3.02 + x * 2.3);
}

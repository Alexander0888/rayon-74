import { floor, side, end } from './mesh.js';

const { abs, ceil, cos, floor: roundDown, max, min, sin, sqrt } = Math;
const pitch = 0.0025,
  width = 144,
  depth = 224;

// Once a position has been chosen, measure contact on the same 1 mm
// lattice for both surfaces. Sampling separately along two oblique roots
// can miss a narrow contact or raise the tip several millimetres.
function contactField() {
  const scale = 1000,
    w = 360,
    h = 556;
  const tops = new Float32Array(w * h).fill(floor);
  const cells = new Int32Array(w * h),
    arch = new Float32Array(w * h);
  return (sections, pose) => {
    const { x, z, dx, dz, slope } = pose;
    const { left, right, back, front } = footprint(sections, Math.atan2(dx, dz));
    const x0 = Math.floor(w / 2 + (x - side - left) * scale),
      x1 = Math.ceil(w / 2 + (x + side - right) * scale);
    const z0 = Math.floor(h / 2 + (z - end - back) * scale),
      z1 = Math.ceil(h / 2 + (z + end - front) * scale);
    let level = -Infinity,
      count = 0;
    for (let j = z0; j < z1; j++) {
      const rz = (j + 0.5 - h / 2) / scale - z;
      let next = 1;
      for (let i = x0; i < x1; i++) {
        const rx = (i + 0.5 - w / 2) / scale - x;
        const d = rx * dx + rz * dz;
        if (d < sections[0].d || d > sections[sections.length - 1].d) continue;
        while (d > sections[next].d) next++;
        while (d < sections[next - 1].d) next--;
        const a = sections[next - 1],
          b = sections[next],
          t = (d - a.d) / (b.d - a.d);
        const lateral = rx * dz - rz * dx - a.offset - (b.offset - a.offset) * t;
        const r = a.r + (b.r - a.r) * t;
        if (abs(lateral) >= r) continue;
        const rise = a.rise + (b.rise - a.rise) * t + d * slope;
        const radius = sqrt(r * r - lateral * lateral);
        const k = j * w + i;
        level = max(level, tops[k] + radius - rise);
        cells[count] = k;
        arch[count++] = rise + radius;
      }
    }
    // A fine taproot can fall between samples. Its lowest point must
    // still clear the solid base, even if it misses every lattice point.
    for (const { d, r, rise } of sections) level = max(level, floor + r - rise - d * slope);
    pose.top += level - pose.y;
    pose.y = level;
    for (let i = 0; i < count; i++) tops[cells[i]] = level + arch[i];
  };
}

// Vertical sections of a bent root, sampled in its own horizontal frame.
// The same sections are used to build the visible surface and to fit it
// against the crate and the vegetables already in it.
export function footprint(sections, yaw) {
  const dx = sin(yaw),
    dz = cos(yaw);
  let left = Infinity,
    right = -Infinity,
    back = Infinity,
    front = -Infinity;
  for (const { d, offset, r } of sections) {
    const x = dx * d + dz * offset,
      z = dz * d - dx * offset;
    left = min(left, x - abs(dz) * r);
    right = max(right, x + abs(dz) * r);
    back = min(back, z - abs(dx) * r);
    front = max(front, z + abs(dx) * r);
  }
  return { dx, dz, left: -side - left, right: side - right, back: -end - back, front: end - front };
}

export function bed() {
  const settle = contactField();
  const heights = new Float32Array(width * depth).fill(floor);
  const support = new Float32Array(depth * 2);
  function place(sections, pose, limit = 0.4, commit = false) {
    const { x, z, dx, dz } = pose;
    let low = Infinity,
      high = -Infinity,
      empty = 0;
    // March along the centre line. Each column of the height field receives
    // the upper arc on commit, or tests the lower arc on a trial placement.
    let j = 1;
    const start = sections[0].d,
      last = sections.at(-1).d;
    const steps = ceil((last - start) / pitch);
    for (let i = 0; i <= steps; i++) {
      const d = start + ((last - start) * i) / steps;
      while (j < sections.length - 1 && d > sections[j].d) j++;
      const a = sections[j - 1],
        b = sections[j],
        t = (d - a.d) / (b.d - a.d);
      const r = a.r + t * (b.r - a.r),
        offset = a.offset + t * (b.offset - a.offset);
      const rise = a.rise + t * (b.rise - a.rise);
      const cx = x + d * dx + offset * dz,
        cz = z + d * dz - offset * dx;
      const count = ceil(r / pitch);
      let h = floor + r - rise;
      for (let k = -count; k <= count; k++) {
        const lateral = (k * r) / (count || 1);
        const idx =
          roundDown((cx + dz * lateral) / pitch + width / 2) +
          roundDown((cz - dx * lateral) / pitch + depth / 2) * width;
        const half = sqrt(max(0, r * r - lateral * lateral));
        if (commit) {
          const top = pose.y + pose.slope * d + rise + half;
          heights[idx] = max(heights[idx], top);
        } else {
          h = max(h, heights[idx] + half - rise);
          if (heights[idx] < 0.028) empty++;
        }
      }
      if (commit) continue;
      support[i * 2] = d;
      support[i * 2 + 1] = h;
      low = min(low, h);
      high = max(high, h);
    }
    if (commit) return;
    // Rock around the centre of mass until supports on the two sides
    // balance. A transverse carrot can bridge its neighbours at an angle.
    let lo = -limit,
      hi = limit,
      slope = 0,
      y = high;
    for (let pass = 0; pass < 8 && high - low > 0.0002; pass++) {
      slope = (lo + hi) * 0.5;
      let contact = 0;
      y = -Infinity;
      for (let k = 0; k <= steps * 2; k += 2) {
        const h = support[k + 1] - support[k] * slope;
        if (h > y) {
          y = h;
          contact = support[k];
        }
      }
      if (contact > 0) lo = slope;
      else hi = slope;
    }
    let top = 0;
    for (const { d, r, rise } of sections) {
      y = max(y, floor + r - rise - d * slope);
      top = max(top, d * slope + r + rise);
    }
    return { ...pose, slope, y, top: top + y, empty };
  }
  return {
    fit: place,
    add(sections, pose) {
      settle(sections, pose);
      place(sections, pose, 0, true);
    },
  };
}

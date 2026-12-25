// Metres in the crate's inclined coordinate system. Each grid describes
// the visible, fully stocked layer, not an estimate of sales or inventory.
export const traySizes = {
  blueberryPremium: { columns: 3, rows: 5, width: 0.107, depth: 0.107, height: 0.054, base: 0.087, cup: true },
  blueberry: { columns: 3, rows: 5, width: 0.107, depth: 0.107, height: 0.124, base: 0.0265, cup: true },
  strawberry: { columns: 2, rows: 5, width: 0.17, depth: 0.105, height: 0.061, base: 0.077 },
  raspberry: { columns: 4, rows: 4, width: 0.084, depth: 0.13, height: 0.052, base: 0.084 },
  blackberry: { columns: 3, rows: 2, width: 0.113, depth: 0.127, height: 0.055, base: 0.081 },
  currant: { columns: 3, rows: 2, width: 0.113, depth: 0.127, height: 0.04, base: 0.096 },
  redGrapes: { columns: 2, rows: 5, width: 0.171, depth: 0.105, height: 0.078, base: 0.064 },
  whiteGrapes: { columns: 2, rows: 5, width: 0.171, depth: 0.105, height: 0.078, base: 0.064 },
  duoGrapes: { columns: 2, rows: 5, width: 0.171, depth: 0.105, height: 0.078, base: 0.064 },
  kakiPack: { columns: 2, rows: 3, width: 0.172, depth: 0.178, height: 0.078, base: 0.068 },
};

export const support = { cherry: 0.064, aledo: 0.077, napoleon: 0.077, fig: 0.047 };
export const trayFloor = 0.003;

export function padHeight(type) {
  const tray = traySizes[type];
  return tray ? tray.base + (tray.cup ? 0 : trayFloor) : support[type];
}

export function trayLayout({ type, half }, random) {
  const { columns, rows, width, depth, cup, base } = traySizes[type];
  const dx = 0.354 / columns, dz = (half ? 0.267 : 0.549) / rows;
  return Array.from({ length: columns * rows }, (_, index) => {
    const yaw = cup ? random() * Math.PI * 2 :
      (random() - 0.5) * 1.42 * Math.min((dx - width) / depth, (dz - depth) / width);
    const w = cup ? width : width * Math.cos(yaw) + depth * Math.abs(Math.sin(yaw));
    const d = cup ? depth : depth * Math.cos(yaw) + width * Math.abs(Math.sin(yaw));
    return {
      x: (index % columns + 0.5 - columns / 2) * dx + (random() - 0.5) * (dx - w) * 0.82,
      z: (Math.floor(index / columns) + 0.5 - rows / 2) * dz + (random() - 0.5) * (dz - d) * 0.82,
      y: base, yaw, index,
    };
  });
}

// Drop onto the highest support under a candidate. Prefer the lower of
// several landings, with a hard ceiling rather than pushing a lid through
// the last berries. The local buckets bound the work for a full grape bin.
export function scatter(random, { width, depth, floor, cap, radius, count, round = false }) {
  const result = [];
  const step = radius * 2.37;
  const stride = 3 + Math.ceil(width / step);
  const cells = Array.from({ length: stride * (3 + Math.ceil(depth / step)) }, () => []);
  const nearby = [-stride - 1, -stride, -stride + 1, -1, 0, 1, stride - 1, stride, stride + 1];
  // After the first contact, roll off the support in diminishing steps.
  // This closes tall, empty channels without intersecting neighbours.
  let misses = 0;
  while (result.length < count && misses < 6) {
    const r = radius * (typeof cap === 'number' ? 0.9 + random() * 0.19 : 0.746 + random() ** 0.68 * 0.427);
    const xmax = width / 2 - r, zmax = depth / 2 - r;
    let best, cell, score = Infinity;
    for (let attempt = 0; attempt < 5; attempt++) {
      let x = (random() * 2 - 1) * xmax, z = (random() * 2 - 1) * zmax;
      for (let roll = 0; roll < 8; roll++) {
        if (round && x * x + z * z > xmax * xmax) {
          const scale = xmax / Math.hypot(x, z);
          x *= scale;
          z *= scale;
        }
        const key = stride * (1 + Math.floor((z + depth / 2) / step)) + 1 + Math.floor((x + width / 2) / step);
        let y = floor + r, support;
        for (const delta of nearby) {
          for (const b of cells[key + delta]) {
            const rise = (r + b.r) ** 2 - (x - b.x) ** 2 - (z - b.z) ** 2;
            if (rise <= 0) continue;
            const hit = b.y + Math.sqrt(rise);
            if (hit > y) {
              y = hit;
              support = b;
            }
          }
        }
        const ceiling = typeof cap === 'function' ? cap(x, z) : cap;
        const cost = y + r - ceiling;
        if (cost <= 0 && cost < score) {
          cell = key;
          best = { x, y, z, r };
          score = cost;
        }
        if (!support) break;
        const dx = x - support.x, dz = z - support.z;
        const shift = r * 0.82 / ((1 + roll) * Math.max(0.001, Math.sqrt(dx * dx + dz * dz)));
        x = Math.max(-xmax, Math.min(xmax, x + dx * shift));
        z = Math.max(-zmax, Math.min(zmax, z + dz * shift));
      }
      if (best?.y === floor + r && typeof cap === 'number') break;
    }
    if (!best) {
      misses++;
      continue;
    }
    misses = 0;
    cells[cell].push(best);
    result.push(best);
  }
  return result;
}

const packing = {
  blueberryPremium: [0.009, 57], blueberry: [0.00765, 82],
  raspberry: [0.0102, 38], blackberry: [0.0108, 38],
  currant: [0.00565, 168], redGrapes: [0.0111, 78],
  duoGrapes: [0.0113, 72], whiteGrapes: [0.0119, 67],
};

export function punnetFruit(type, random) {
  const { width, depth, height, cup } = traySizes[type];
  const [radius, count] = packing[type];
  const aperture = type === 'currant' ? 0.863 : 0.874;
  return scatter(random, {
    width: cup ? 0.09 : width * aperture, depth: cup ? 0.09 : depth * aperture,
    floor: cup ? height - 0.051 : trayFloor, cap: height - (cup ? 0.005 : 0.0035),
    radius, count, round: cup,
  });
}

export function looseBerries(type, random) {
  if (type === 'cherry') {
    return scatter(random, { width: 0.354, depth: 0.548, floor: support.cherry, radius: 0.0144, cap: 0.167, count: 760 });
  }
  // The high shoulders of individual bunches interrupt the edge of the pile.
  return scatter(random, {
    width: 0.354, depth: 0.548, floor: support[type], radius: 0.0115, count: 1550,
    cap: (x, z) => 0.175 + 0.012 * Math.cos(41 * x + Math.sin(z * 23)) + 0.012 * Math.cos(37 * z - x * 12),
  });
}

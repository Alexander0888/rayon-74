// A unique field on the unit sphere. Dart throwing in 3D keeps the
// nearest-neighbour distance physical across the seam and near the poles.
// One atlas packs east/north slopes, pigmentation and height in microns.
export function glands(variation, width = 3072) {
  const { PI, exp, sin, cos, asin, sqrt, min, max, floor } = Math;
  const height = width / 2, count = width * height;
  const data = new Uint8ClampedArray(count * 4);
  const tissue = new Float32Array(count), pigment = new Float32Array(count);
  let seed = 692218 + Math.round(variation * 10000);
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const scale = width / (64 * PI);
  const falloff = Float32Array.from({ length: 4096 }, (_, i) => exp(-i / 400));
  const fall = x => falloff[min(4095, max(0, x * 400 | 0))];
  // Each gland has an off-axis pit and an incomplete, slightly raised
  // shoulder. Superpose flattened swellings beneath the smaller pores.
  function imprint(u, v, latitude, radius, depth, stain, gland) {
    const cx = u * width - .5, cy = v * height - .5;
    const ax = latitude / (radius * scale), ay = (.84 + .39 * random()) / (radius * scale);
    const shear = (random() - .5) * .45;
    const skew = random() * .47 - .23, offset = random() - .5;
    const xlim = 1.9 / ax, ylim = 1.73 / ay;
    const right = floor(cx + xlim), bottom = min(height - 1, floor(cy + ylim));
    for (let j = max(0, floor(cy - ylim)); j <= bottom; j++) {
      const y = (j - cy) * ay, y2 = y * y;
      const start = j * width;
      for (let i = floor(cx - xlim); i <= right; i++) {
        const x = (i - cx) * ax + shear * y;
        const d = x * x + y2;
        if (d > 2.92) continue;
        const id = start + (i < 0 ? i + width : i >= width ? i - width : i);
        if (!gland) {
          const h = fall(1.77 * d);
          tissue[id] += h * depth;
          pigment[id] += h * stain;
          continue;
        }
        const r = d + .19 * (x * y + offset * (x * x - y2));
        const rim = fall(4.3 * (r - .94) ** 2) * (.265 + skew * x + .26 * y * offset);
        const pit = fall(2.28 * (d + .28 * skew * y + .19 * offset * x));
        tissue[id] += depth * (rim - pit);
        pigment[id] += stain * (rim * .39 - fall(1.13 * r));
      }
    }
  }

  // Shallow rolling tissue and sparse, larger variations in pigmentation.
  for (let i = 0; i < 5900; i++) {
    const y = random() * 1.985 - .9925, u = random();
    const a = i < 1100 ? 1.54 : .734;
    imprint(u, .5 + asin(y) / PI, sqrt(1 - y * y), a * (.49 + .76 * random()),
      (random() - .5) * (.076 + a * .057), (random() - .5) * .141, false);
  }
  const size = 62, cells = new Int32Array(size ** 3).fill(-1), points = [];
  let accepted = 0;
  for (let i = 0; i < 40500; i++) {
    const u = random(), y = 2 * random() - 1, a = u * 2 * PI;
    const r = sqrt(1 - y * y);
    if (r < .044) continue;
    const X = 32 * r * sin(a), Y = y * 32, Z = 32 * r * cos(a);
    const cluster = .44 * sin(.27 * X + .14 * Y) * cos(.19 * Z - .22 * Y)
      + .26 * sin(.37 * Z + .42 * X) + .18 * cos(Y * .38 - Z * .2) + .12 * cos(X * 1.2 + Z * .424);
    const gap = .668 + .121 * cluster + .259 * (random() - .5);
    const hash = floor(31 + X / 1.13) + size * (floor(31 + Y / 1.13) + size * floor(31 + Z / 1.13));
    let allowed = true;
    for (let j = -1; j <= 1 && allowed; j++) for (let l = -1; l <= 1 && allowed; l++) {
      const start = hash + size * (j + size * l);
      for (let k = start - 1; k <= start + 1; k++) {
        let id = cells[k];
        while (id >= 0) {
          if ((points[id] - X) ** 2 + (points[id + 1] - Y) ** 2 + (points[id + 2] - Z) ** 2 <
              .25 * (gap + points[id + 3]) ** 2) { allowed = false; break; }
          id = points[id + 4];
        }
      }
    }
    if (!allowed) continue;
    const at = points.length;
    points.push(X, Y, Z, gap, cells[hash]);
    cells[hash] = at;
    const v = .5 + asin(y) / PI;
    const radius = gap * (.31 + .38 * random()) * (.997 + .14 * cluster);
    const depth = radius * (.062 + .13 * random()) * min(1, 13 * r - .57);
    const colour = (.108 + .185 * random()) * (.97 + cluster * .4);
    imprint(u, v, r, radius, depth, colour, true);
    accepted++;
  }

  for (let y = 0; y < height; y++) {
    const c = sin(PI * (y + .5) / height);
    const dx = .5 * scale / max(.05, c), dy = .5 * scale;
    const fade = min(1, max(0, (c - .055) * 12));
    for (let x = 0; x < width; x++) {
      const k = y * width + x, off = 4 * k;
      const sx = (tissue[x === 0 ? k + width - 1 : k - 1] - tissue[x === width - 1 ? k + 1 - width : k + 1]) * dx;
      const sy = (tissue[y ? k - width : k] - tissue[y === height - 1 ? k : k + width]) * dy;
      data[off] = 128 + 301 * sx * fade;
      data[off + 1] = 128 + 301 * sy * fade;
      data[off + 2] = 178 + 299 * pigment[k] * fade;
      data[off + 3] = 128 + 1000 * tissue[k] * fade;
    }
  }
  return { width, height, data, accepted };
}

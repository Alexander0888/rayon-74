import { rind } from '../profile.js';

const { PI, sin, cos, exp, min, max } = Math;
const tau = PI * 2;
const sq = n => n * n;

// Surface chart fixed to the picked fruit. u wraps from +Z towards +X.
// v runs from the blossom (0) to the calyx (1). Keep u unwrapped when
// following a ribbon across the meridian. Geometry and water use metres.
export const peelStart = Object.freeze({ u: .805, v: .932 });

export function surface(u, v, radii) {
  const a = tau * u, b = (v - .5) * PI;
  const [x, y, z] = rind(a, b);
  const h = sin(b), r = cos(b);
  const cap = v > .5;
  const radial = r * 32;
  const ridges = sin(8 * a + 1.47 * h + .6 * sin(3 * a) + .12 * radial);
  const furrow = exp(-sq((ridges + .97) * 1.61));
  const neck = (1 - exp(-sq(radial / 4.95))) * exp(-sq((radial - 5.8) / 6.1));
  const fold = (cap ? .41 : .112) * neck * (.44 * ridges - furrow);
  // Uneven lobes extend down from the puckered shoulders. The slight
  // lateral drift of the blossom keeps opposite outlines independent.
  const lobe = .33 * sin(4 * a - 2.7 * h) + .21 * sin(2 * a + 3 * h)
    + .14 * cos(9 * a + .34 * sin(4 * a) - h) + .092 * cos(14 * a - 1.6 * h);
  const undulation = .18 * sin(x * 12 + y * 5.3) * sin(z * 9.5 - y * 6.3)
    + .11 * sin(y * 19.5 - z * 4) * sin(x * 17.4 + z * 7.6)
    + .052 * sin(36 * x + 27 * y - 9 * z) * cos(z * 25 - y * 18 + 2.5 * sin(9 * x));
  const radius = 1 + (.62 * h * r + r * lobe + undulation + fold) / 32;
  const centre = cap ? -.075 * exp(-sq(radial / 3.1)) : -.465 * exp(-sq(radial / 1.88))
    - .34 * exp(-sq((x-.129) * 6.9) - sq((z+.037) * 29))
    - .21 * exp(-sq((z-.118) * 8) - sq((x+.058) * 16));
  const shape = -.69 * sq(r) * h + (.21 * sin(4 * a + h) + .16 * sin(7 * a - h)) * r * r;
  const crease = (cap ? .93 : .41) * (1 - exp(-sq(radial / 5.1)));
  const bias = cap ? 0 : .39 * sq(h);
  return [
    x * radii[0] * radius + bias * .001,
    (y + (crease - 1) * .027 * r * (sin(9 * a + h) + .45 * sin(12 * a - 2 * h)) * h ** 7) * radii[1]
      + .001 * (h * (fold + centre + undulation) + shape),
    z * radii[2] * radius - bias * .00067,
  ];
}

// A welded silhouette with a duplicated UV meridian. Accumulate the
// smooth-volume normals before adding gland heights. Their full gradient
// is already present in the optical map, including at sub-triangle scale.
export function skinGrid(radii, atlas, nx = 912, ny = 448) {
  const stride = nx + 1, count = stride * (ny + 1);
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2), index = new Uint32Array(nx * (ny - 1) * 6);
  let k = 0;
  for (let j = 0; j <= ny; j++) {
    const v = j / ny - .041 * sin(tau * j / ny);
    for (let i = 0; i <= nx; i++) {
      const id = j * stride + i, u = i / nx;
      position.set(surface(j && j < ny && i < nx ? u : 0, v, radii), id * 3);
      uv[2 * id] = u;
      uv[2 * id + 1] = v;
      if (i < nx && j < ny) {
        if (j) { index[k++] = id; index[k++] = id + 1; index[k++] = id + stride; }
        if (j + 1 < ny) { index[k++] = id + stride; index[k++] = id + 1; index[k++] = id + stride + 1; }
      }
    }
  }
  for (let i = 0; i < count; i++) {
    const p = i * 3, s = i % stride;
    if (i < stride || i >= count - stride) {
      normal[p + 1] = i < stride ? -1 : 1;
      continue;
    }
    const a = p - 3 * (s ? 1 : 1 - nx), b = p + 3 * (s === nx ? 1 - nx : 1);
    const c = p - 3 * stride, d = p + 3 * stride;
    const ax = position[b] - position[a], ay = position[b + 1] - position[a + 1], az = position[b + 2] - position[a + 2];
    const bx = position[d] - position[c], by = position[d + 1] - position[c + 1], bz = position[d + 2] - position[c + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
    const scale = 1 / Math.sqrt(x * x + y * y + z * z);
    normal[p] = x * scale;
    normal[p + 1] = y * scale;
    normal[p + 2] = z * scale;
  }
  for (let i = 0; i < count; i++) {
    const u = uv[i * 2], v = uv[i * 2 + 1];
    const x = Math.round(u * atlas.width - .5) % atlas.width;
    const y = max(0, min(atlas.height - 1, Math.round(v * atlas.height - .5)));
    const value = atlas.data[(x + y * atlas.width) * 4 + 3] - 128;
    const h = value * .000001 * min(1, v * 38, (1 - v) * 38);
    for (let j = 0; j < 3; j++) position[i * 3 + j] += normal[i * 3 + j] * h;
  }
  return { position, normal, uv, index };
}

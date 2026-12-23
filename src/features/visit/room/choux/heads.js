import { tau } from '../../model.js';
import { bud, globe, patch, print, skin, twig, variation } from './surfaces.js';

const { sin, cos, sqrt, max, pow, abs } = Math;
const savoy = globe(33, 21, (x, y, z, a) => {
  const crinkle = 0.021 * sin(16 * x + 7 * y) * cos(z * 15) + 0.013 * sin(27 * z + a);
  const r = 1 + 0.035 * cos(6 * a - 3 * y) + crinkle;
  return [x * r, y * (1 + crinkle), z * r, 1 + 2.85 * crinkle];
});

// A crown is made of branching, unequal florets. Use two scales of convex
// lobes over a dome. Distance to the nearest bud also darkens the creases.
function crown(broccoli) {
  function field(count) {
    const buds = Array.from({ length: count }, (_, i) => {
      const y = 1 - (i + 0.5) * 2 / count, a = 2.399963 * i, r = sqrt(1 - y * y);
      return [r * sin(a), y, r * cos(a), 1 + 0.23 * sin(i * 31.7)];
    });
    return (x, y, z) => {
      let distance = 1;
      for (const [u, v, w, radius] of buds) distance = Math.min(distance, (1 - u * x - v * y - w * z) * radius);
      return sqrt(max(0, 1 - 0.356 * count * distance));
    };
  }
  const cluster = field(broccoli ? 21 : 42), flower = field(broccoli ? 144 : 234);
  return globe(64, 37, (x, y, z) => {
    const a = cluster(x, y, z), b = flower(x, y, z);
    const c = cos(x * 72 + y * 37) * sin(z * 51 + y * 28);
    const r = (broccoli ? 0.736 + a * 0.292 : 0.824 + a * 0.172) + 0.052 * b + 0.017 * c;
    const w = broccoli ? 1 - 0.22 * max(0, -y) : 1;
    const height = broccoli ? 0.194 + 0.842 * y * r : y * r;
    const bright = broccoli ? 0.31 + 0.59 * a + 0.24 * b : 0.409 + 0.464 * a + 0.241 * b;
    return [x * r * w, height, z * r * w, (bright + 0.057 * c) * (y < 0 ? 1 + y * 0.41 : 1)];
  });
}
const cauliflower = crown(false), floret = crown(true);

// The wrapper starts around the cut stem and folds over the head. The
// thicker midrib and the free edge stand clear of the floret surface.
function wrapper(height, spread, textureWidth) {
  return patch(10, 12, (u, v) => {
    const s = u * 2 - 1, edge = abs(s);
    const rib = Math.exp(-42 * s * s);
    const wave = sin(10 * s + 3.5 * v) * 0.046 + cos(19 * v + s) * 0.035;
    const a = spread * (s * (0.68 + 0.34 * sin(v * 3.2)) + 0.15 * v * v);
    const b = -1.03 + v * (height - 0.36 * pow(edge, 3) + wave);
    const r = 1.02 + 0.053 * rib + (wave + 0.09 * edge) * v + 0.093 * pow(v, 6);
    return [sin(a) * cos(b) * r, sin(b) * r, cos(a) * cos(b) * r,
      0.5 + s * textureWidth, v, (0.48 + 0.51 * v) * (1 + 0.125 * rib - 0.1 * edge)];
  });
}
const leaves = [wrapper(1.73, 0.71, 0.48), wrapper(2.31, 0.66, 0.46), wrapper(1.45, 0.48, 0.45)];
// A continuous sheet of film stretches over the crown and gathers
// around the cut stalk. Pleats converge at the narrow end of the pack.
const foil = patch(42, 26, (u, v) => {
  const a = u * tau, t = Math.min(1, v / 0.47);
  const pleat = sin(14 * a + 0.71 * sin(5.7 * v)) + 0.481 * cos(23 * a - 6.8 * v);
  const roll = cos(6 * a - 1.7 * v) * 0.026;
  const r = v < 0.47
    ? (0.307 + 0.765 * pow(t, 1.49)) * Math.min(1, 15 * t) + 0.083 * sin(6 * Math.PI * t) * (1 - t) * t
    : 1.072 * cos((v - 0.47) * 2.964);
  const dist = r * (1 + roll + (0.013 + 0.067 * pow(1 - v, 4)) * pleat);
  const y = v < 0.47 ? -1.407 + 1.54 * t : 0.133 + 0.979 * sin((v - 0.47) * 2.964);
  return [sin(a) * dist, y, cos(a) * dist, u, v];
});
const strap = patch(18, 1, (u, v) => {
  const a = 3.95 * (u - 0.5);
  return [1.051 * sin(a), 1.035 * cos(a), (0.5 - v) * 0.029];
});
const seal = patch(6, 5, (u, v) => {
  const x = u - 0.5, z = 0.5 - v;
  return [x, -0.22 * (x * x + z * z), z];
});

function leafyHead(root, paint, m, type, rand, index) {
  const organic = type === 'chouFleurBio', green = type === 'frise';
  const count = green ? 4 : organic ? 5 : 7;
  const tile = green ? skin.frise + index % 4 : skin.cauliflower + (index % 3 === 1 ? 1 : 0);
  const tint = variation(rand, green ? 0xf3ffcb : 0xfffaf0, 0.152, green ? 1 : 1.014);
  paint.skin(root, green ? savoy : cauliflower, tile, [0, 0, 0], undefined, undefined, tint);
  for (let i = 0; i < count; i++) {
    const a = i * tau / count + 0.28 * rand();
    const leaf = green ? 0 : organic ? i % 3 === 0 ? 0 : 2 : (i + index) % 3;
    const color = variation(rand, i % 2 ? 0xf6fecb : 0xd7f4ac, 0.21, 1.159);
    const face = green ? skin.frise + (i + index) % 3 : i % 3 ? skin.outer : skin.inner;
    const size = green ? 0.994 : organic ? 1.008 : 1.052;
    paint.skin(root, leaves[leaf], face, [0, green ? -0.024 : organic ? -0.12 : -0.062, 0],
      [size, organic ? 0.93 : 1, size], [rand() * 0.33 - 0.24, a, (rand() - 0.5) * 0.23, 'YXZ'], green ? tint : color);
  }
  if (organic) {
    root.put(strap, m.cream, [0, 0.013, 0]);
    paint.goods(root, seal, print.bio, [0.061, 1.058, 0.079], [0.366, 0.51, 0.404], [0.061, 0.16, -0.056]);
  }
}

function broccoli(root, paint, m, packed, rand, index) {
  root.put(twig, m.produce, [0, -0.821, 0], [0.288, 1.014, 0.278], [0.03, 0, 0.07], 0xacc84a);
  for (let i = 0; i < 4; i++) {
    const b = root.child([0, -0.86, 0], [0, i * 1.57, 0]);
    b.put(twig, m.produce, [0, 0.37, 0.334], [0.169, 0.924, 0.157], [0.721, 0, 0], 0x9dbf3c);
    if (!packed && (i === 1 || (i + index) % 3 === 0)) {
      paint.skin(b, leaves[2], skin.leaf, [0, -0.38, 0], [0.577, 0.725, 0.938], [-0.45, 0, 0.29], 0x789472);
    }
  }
  paint.skin(root, bud, skin.heel, [0.024, -1.312, -0.013], [0.284, 0.04, 0.285], undefined, 0x9ecc54);
  const tint = variation(rand, index % 2 ? 0xabc8ac : 0xcce6b8, 0.204, 0.931);
  paint.skin(root, floret, index % 3 ? skin.broccoli : skin.bud, [0, 0, 0], undefined, undefined, tint);
  if (packed) {
    root.put(foil, m.wrap, [0, 0, 0]);
    paint.goods(root, seal, print.organic, [0, 1.124, 0.006], [0.748, 1.016, 0.816]);
  }
}

export function brassicas(crate, paint, m, type, rand) {
  const loose = type === 'brocoli', packed = type === 'brocoliBio', broc = loose || packed;
  const green = type === 'frise';
  const organic = type === 'chouFleurBio';
  const cols = loose ? 3 : 2, rows = organic || loose ? 4 : 3;
  const width = 0.344 / cols, depth = 0.535 / rows;
  const radius = green ? 0.0915 : loose ? 0.068 : organic ? 0.0805 : 0.088;
  const tile = broc ? skin.broccoli : green ? skin.frise : skin.cauliflower;
  const stagger = rand() < 0.5 ? 1 : -1;
  function head(x, y, z, r, index, tilt) {
    const piece = crate.child([x, y, z], [tilt, tau * rand(), (rand() - 0.5) * 0.854, 'YXZ'],
      [r * (green ? 1 : 1.041), r * (broc ? 0.854 : 0.984), r * (green ? 1 : 0.969)]);
    if (broc) broccoli(piece, paint, m, packed, rand, index);
    else leafyHead(piece, paint, m, type, rand, index);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const index = i + j * cols;
    const x = (i + 0.5 - cols / 2 + 0.151 * (rand() - 0.5)) * width;
    const z = (j + 0.5 - rows / 2 + 0.16 * (rand() - 0.5) + 0.097 * (i % 2 - 0.5) * stagger) * depth;
    const r = (0.931 + rand() * 0.117) * radius;
    const y = (packed ? 0.161 : broc ? 0.151 : 0.144) + rand() * 0.024;
    // The lower heads show between the stems of the forward row.
    paint.skin(crate, bud, tile, [x, 0.089, z], [width * 0.695, 0.059, depth * 0.67], undefined, 0x989888);
    const angle = packed ? 1.679 : 1.303;
    const tilt = broc ? (index % 5 === 1 ? angle : (packed ? 1.31 : 0.912) * rand()) : (green ? 0.73 : 0.984) * rand();
    head(x, y, z, r, index, tilt);
  }
  const extra = loose ? 6 : 2;
  for (let k = 0; k < extra; k++) {
    const x = loose ? (k % 2 - 0.5) * width : rand() * 0.033 - 0.016;
    const z = loose ? (Math.floor(k / 2) - 1) * depth : (k - 0.5) * depth * (organic ? 1.778 : 1.076);
    const y = loose ? 0.226 : organic ? 0.226 : 0.235;
    head(x, y + rand() * 0.01, z, radius * (0.892 + rand() * 0.093), k + 1, packed && k === 0 ? 1.692 : rand() * 0.724);
  }
}

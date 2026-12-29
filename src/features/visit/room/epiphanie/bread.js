import { SphereGeometry, IcosahedronGeometry } from 'three';
import { plane, randomSource, tau } from '../../model.js';
import { covered, shape, withDetailLevels } from '../champignons/surface.js';
import { printUV } from './print.js';

const { sin, cos, PI, abs, max } = Math;

// The back of each bag is kraft. Folded gussets taper into two crimped
// seals. Film, paper edges and printed bands all follow the same envelope.
function bag(u, v, top) {
  const a = u * 2 - 1, b = v * 2 - 1;
  const gusset = Math.max(0, (1 - a ** 10) * (1 - b ** 10));
  const folds = .022 * sin(11 * b + 3 * a) * b ** 4;
  const pinch = .203 * b ** 6 + .026 * a ** 6 - folds;
  const crease = .017 * sin(17 * a + 25 * b) + .008 * sin(47 * a - 24 * b);
  const twist = .017 * sin(10 * a - 23 * b) * (b ** 6 + .5 * a ** 8);
  const edge = .306 + .055 * sin(9 * a + 4 * b) + crease + twist;
  const fold = .13 * Math.exp(-((abs(b) - .871) ** 2) / .003);
  const topY = .97 - .19 * (a ** 4 + b ** 4) + crease + twist - fold;
  const baseY = .005 * (1 + cos(7 * a + b));
  const y = edge + ((top ? topY : baseY) - edge) * gusset ** .58;
  return [.5 * a * (1 - pinch), y, .5 * b * (1 - .052 * a ** 6 + twist)];
}

function sheet(add, far, x, z, w, d, paper, top = true) {
  const n = far ? 10 : 34;
  add(null, Math.max(2, Math.round(w * n)), Math.max(2, Math.round(d * n)), (u, v) => {
    const [px, py, pz] = bag(x + w * u, z + d * v, top);
    const fold = .084 * sin(31 * px + 16 * pz) + .057 * cos(87 * pz - 12 * px);
    return [px, py, pz, u, v, paper ? .65 + .36 * py + fold : 1];
  }, top);
}
const kraft = shape('Sachet kraft', (add, far) => {
  sheet(add, far, 0, 0, 1, 1, true, false);
  sheet(add, far, 0, 0, .242, 1, true);
  sheet(add, far, .938, 0, .062, 1, true);
  for (const z of [0, .922]) sheet(add, far, .242, z, .696, .078, true);
});
const windowFilm = shape('Fenêtre du sachet', (add, far) => {
  sheet(add, far, .242, .078, .696, .844, false);
});

function graphic(tile, x, z, w, d, lift) {
  return shape('Bandeau du boulanger', (add, far) => {
    add(null, far ? 2 : 6, far ? 6 : 18, (u, v) => {
      const [px, py, pz] = bag(x + u * w, z + v * d, true);
      const [s, t] = tile === 7 ? printUV(tile, u, 1 - v) : printUV(tile, 1 - v, 1 - u);
      return [px, py + lift, pz, s, t];
    }, true);
  });
}
const ribbon = graphic(6, .103, .119, .091, .762, .012);
const organic = graphic(8, .087, .112, .12, .776, .012);
const stamp = graphic(7, .071, .207, .163, .148, .024);

// The joined buns have broad flat feet, pale sides under the crust and
// a darker dome. A ring of eight surrounds the larger centre portion.
const roll = shape('Brioche dorée', (add, far) => {
  add(null, far ? 9 : 22, far ? 6 : 13, (u, v) => {
    const a = u * tau, b = PI * (v - .5), c = cos(b) ** .72;
    const r = c * (.98 + .032 * sin(3 * a + v) + .019 * cos(7 * a - 2 * v));
    const x = r * sin(a), z = r * cos(a);
    const y = .36 + .635 * sin(b) * (.96 + .044 * c * cos(a * 4)) + .022 * x;
    return [x, max(0, y), z, .5 + x * .47, .5 + z * .47, .25 + .85 * Math.min(1, 2.25 * v) - .27 * v ** 4];
  }, false, true);
});
const granule = withDetailLevels(new SphereGeometry(1, 6, 4), new IcosahedronGeometry(1));
granule.name = 'Garniture';

function couronne(p, m, chocolate, rand) {
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 8 + .115;
    const r = i ? .279 : 0;
    const scale = i ? .119 + rand() * .008 : .181;
    const section = p.child([.028 + r * sin(a), .058, r * .92 * cos(a)], [0, a, 0],
      [scale, i ? .731 + .042 * rand() : .821, scale * .93]);
    section.put(roll, m.crust, [0, 0, 0], undefined, undefined, chocolate ? 0xeabf91 : 0xffedbb);
    for (let j = 0; j < (chocolate ? 5 : 9); j++) {
      const angle = tau * rand(), distance = (.17 + .59 * rand()) ** 1.1;
      const y = .36 + .635 * Math.sqrt(1 - distance ** (2 / .72));
      const size = chocolate ? .107 : .064;
      section.put(granule, chocolate ? m.chocolate : m.pearl, [distance * sin(angle), y, distance * cos(angle)],
        [size, .055, size * .75], [rand(), angle, rand()]);
    }
  }
}

// Diagonal scores open up on the flour-dusted crust. The pale ridges
// remain visible at a distance without a separate mesh for each cut.
function score(x, z) {
  const line = 24.5 * z + 1.417 * x + .119 * sin(12 * x + 4 * z);
  return max(0, cos(line)) ** 6 * max(0, 1 - 1.23 * x * x - 3.96 * z * z);
}

function loafPoint(u, v) {
  const a = u * tau, b = PI * (v - .5);
  const radial = max(0, cos(b)) ** .56;
  const x = radial * sin(a), z = .391 * sin(b);
  const groove = score(x, z) * max(0, cos(a)) ** .65;
  const y = .389 + .452 * radial * cos(a) - .147 * groove;
  const tint = .62 + .32 * cos(a) + .08 * sin(13 * a + 37 * v);
  return [.022 + x * .388, max(.061, y), z, .5 + .47 * x, v, tint];
}
const loaf = shape('Pain paysan', (add, far) => {
  add(null, far ? 12 : 38, far ? 24 : 74, loafPoint, true, true);
});

for (const geometry of [loaf, covered(loaf)]) {
  const { color, position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = (position.getX(i) - .022) / .388, z = position.getZ(i);
    const dust = .081 * (1 + sin(25 * x + 89 * z)) + .185 * sin(53 * x - 21 * z) ** 4;
    const crumb = position.getY(i) > .45 ? Math.sqrt(score(x, z)) + dust : 0;
    const value = color.getX(i);
    color.setXYZ(i, value + .52 * crumb, value + 2.73 * crumb, value + 14 * crumb);
  }
}

function paysan(p, m, seed, random) {
  p.put(loaf, m.crust, [0, 0, 0], undefined, undefined, seed ? 0xd1af98 : 0xffecc7);
  if (seed) for (let j = 0; j < 68; j++) {
    const u = .29 * (random() - .5), v = .17 + .66 * random();
    const [x, y, z] = loafPoint(u, v);
    p.put(granule, m.pearl, [x, y, z], [.013, .015, .016], [0, random() * PI, 0],
      j % 3 ? 0xac8056 : 0x724024);
  }
}

// The deep wicker bowls have a kraft liner. Its folded edge is just below
// the rim and supports the four packets laid around the centre.
const liner = shape('Garniture en papier kraft', (add, far) => {
  const n = far ? 36 : 112;
  add(null, n, 6, (u, v) => {
    const a = tau * u, pleat = .0031 * sin(37 * a + v) + .0024 * cos(21 * a);
    const r = .106 + .085 * v ** .81 + pleat * v;
    return [r * sin(a), .114 * v, r * cos(a), u, v, .56 + 39 * pleat];
  }, false, true);
  add(null, n, 3, (u, v) => {
    const a = tau * u;
    const r = (.191 + .0031 * sin(37 * a + 1) + .0024 * cos(21 * a)) * (1 - v);
    return [r * sin(a), .114, r * cos(a)];
  });
});

export function fillBread(baskets, m) {
  const random = randomSource(2818);
  let index = 0;
  function bagged(parent, x, y, z, turn, w, h, d, kind) {
    const p = parent.part('pain-' + ++index).child([x, y, z], [0, turn, 0], [w, h, d]);
    const small = kind === 'seeds' || kind === 'plain';
    p.put(kraft, m.sack, [0, 0, 0], undefined, undefined, index % 3 ? 0xd4a873 : 0xc69868);
    p.put(windowFilm, m.film, [0, 0, 0]);
    p.put(small ? organic : ribbon, m.ink, [0, 0, 0]);
    if (!small) p.put(stamp, m.ink, [0, 0, 0]);
    if (small) paysan(p, m, kind === 'seeds', random);
    else couronne(p, m, kind === 'chocolate', random);
  }

  for (const key of ['chocolate', 'nature']) {
    const bowl = baskets[key];
    bowl.put(liner, m.kraft, [0, 0, 0], undefined, undefined, 0xa57a55);
    bowl.put(plane, m.shadow, [0, .1146, 0], [.399, .399, 1], [-PI / 2, 0, 0]);
    for (const s of [-1, 1]) for (const row of [-1, 1]) {
      bagged(bowl, s * .091, .114, row * .0985, .021 * s + .012 * row, .178, .061, .193, key);
    }
    bagged(bowl, key === 'chocolate' ? -.015 : .021, .17442, -.024,
      key === 'chocolate' ? -.153 : .193, .215, .069, .229, key);
  }
  for (let row = 0; row < 3; row++) {
    const w = [.107, .127, .147][row];
    for (const s of [-1, 1]) {
      const z = s * (row === 2 ? .015 : .004);
      bagged(baskets.assorted, s * (w / 2 + .004), row * .06368, z, s * (row === 2 ? .045 : .013),
        w, .064, .202 + .033 * row, s * (row === 1 ? -1 : 1) < 0 ? 'seeds' : 'plain');
    }
  }
}

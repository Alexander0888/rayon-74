import * as THREE from 'three';
import { randomSource, tau } from '../model.js';

const { sin, cos, min, max, PI } = Math;
const goldenAngle = PI * (3 - Math.sqrt(5));
export const cupDepth = .094;

// Tile in herb-leaves.webp, height above the plate, number of shoots,
// length and width of a leaflet, colours in shade and on new growth.
export const foliage = {
  'persil-plat': { tile: 0, height: .137, shoots: 17, length: .034, width: .029, dark: 0x1b5c22, light: 0x77b339 },
  'persil-frise': { tile: 1, height: .118, shoots: 22, length: .024, width: .025, dark: 0x1e5c12, light: 0x8bbd31 },
  coriandre: { tile: 2, height: .136, shoots: 15, length: .031, width: .034, dark: 0x197531, light: 0x87bf46 },
  cerfeuil: { tile: 3, height: .132, shoots: 18, length: .022, width: .024, dark: 0x478721, light: 0x98c443 },
  basilic: { tile: 4, height: .156, shoots: 9, length: .055, width: .041, dark: 0x31771a, light: 0x91c533 },
  'basilic-thai': { tile: 5, height: .164, shoots: 9, length: .048, width: .026, dark: 0x27572e, light: 0x80aa35 },
  menthe: { tile: 6, height: .16, shoots: 11, length: .043, width: .03, dark: 0x155f32, light: 0x71b53b },
  sauge: { tile: 7, height: .136, shoots: 10, length: .048, width: .021, dark: 0x678a60, light: 0xb5c98e },
  laurier: { tile: 8, height: .192, shoots: 6, length: .076, width: .032, dark: 0x294929, light: 0x769742 },
  estragon: { tile: 9, height: .17, shoots: 14, length: .05, width: .008, dark: 0x487326, light: 0xa2c147 },
  origan: { tile: 10, height: .136, shoots: 15, length: .021, width: .016, dark: 0x3f6e34, light: 0x98b949 },
  thym: { tile: 11, height: .133, shoots: 24, length: .014, width: .0065, dark: 0x526932, light: 0xabbf6b },
  'thym-citron': { tile: 11, height: .13, shoots: 22, length: .014, width: .008, dark: 0x657921, light: 0xccda58 },
  romarin: { tile: 12, height: .168, shoots: 15, length: .028, width: .0039, dark: 0x305e35, light: 0x9db882 },
  aneth: { tile: 13, height: .184, shoots: 16, length: .062, width: .05, dark: 0x207441, light: 0x8ebf57 },
  ciboulette: { tile: 15, height: .203, shoots: 99, dark: 0x246944, light: 0x8ab557 },
  'mix-herbes-grill': { height: .168, shoots: 16, blend: ['romarin', 'sauge', 'thym'] },
};

// Keep the stems in the narrow foot of the sleeve. Let the tops fan out
// above its mouth without hard, cylindrical clipping of the leaf tips.
function spread(y) {
  return min(.063, .037 + y * .15);
}

// Estimate how far a vertex lies under neighbouring leaves. Bake this
// once per variety, at millimetre scale, independent of the shadow map.
function canopyShade(positions, colors) {
  const top = new Float32Array(32 * 32);
  const cell = (i) => 16 + Math.floor(positions[i] * 235) + 32 * (16 + Math.floor(positions[i + 2] * 235));
  for (let i = 0; i < positions.length; i += 3) {
    const j = cell(i);
    top[j] = max(positions[i + 1], top[j]);
  }
  for (let i = 0; i < positions.length; i += 3) {
    const j = cell(i);
    const ceiling = (2 * top[j] + top[j - 1] + top[j + 1] + top[j + 32] + top[j - 32]) / 6;
    const covered = THREE.MathUtils.smoothstep(ceiling - positions[i + 1], .001, .034);
    const light = 1 - .59 * covered;
    colors[i] *= light;
    colors[i + 1] *= light;
    colors[i + 2] *= light;
  }
}

// One indexed mesh per botanical variety. The coarse grids keep the same
// shafts, silhouettes and UVs, sharing the full-detail vertex buffers.
function plantMesh(height) {
  const positions = [], colors = [], uvs = [];
  const full = [], medium = [], distant = [];
  function patch(cols, rows, tile, color, sample) {
    const base = positions.length / 3, stride = cols + 1;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const u = i / cols, v = j / rows;
        const [x, y, z, shade] = sample(u, v);
        const r = Math.hypot(x, z), limit = spread(y);
        const s = r < .67 * limit ? 1 : limit * (.67 + .33 * Math.tanh((r / limit - .67) / .33)) / r;
        positions.push(x * s, y, z * s);
        const light = shade * (.23 + .83 * THREE.MathUtils.smoothstep(y + r * .56, -.053, height * .84));
        colors.push(color.r * light, color.g * light, color.b * light);
        const pad = tile === 15 ? .42 : .013;
        uvs.push((tile % 4 + pad + u * (1 - 2 * pad)) / 4,
          (3 - Math.floor(tile / 4) + pad + v * (1 - 2 * pad)) / 4);
      }
    }
    function grid(list, across, along) {
      for (let j = 0; j < rows; j += along) {
        for (let i = 0; i < cols; i += across) {
          const a = base + j * stride + i, b = a + across, c = a + stride * along;
          list.push(a, c, b, b, c, c + across);
        }
      }
    }
    grid(full, 1, 1);
    grid(medium, cols === 6 ? 2 : max(1, cols / 2), 2);
    grid(distant, cols === 6 ? 2 : cols, rows / 2);
  }

  function finish() {
    canopyShade(positions, colors);
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    mesh.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    mesh.setIndex(full);
    mesh.userData.medium = new Uint16Array(medium);
    mesh.userData.distant = new Uint16Array(distant);
    mesh.computeVertexNormals();
    mesh.name = 'Feuillage';
    return mesh;
  }
  return { patch, finish };
}

// Bend each leaf from its petiole, with independent cupping, roll and a
// slightly drooping tip. Parsley leaflets share the same branching point.
function leaflet(mesh, spec, random, origin, angle, pitch, size, color, inner) {
  const { tile } = spec, curly = tile === 1, fine = tile >= 9;
  const length = size * spec.length, width = size * spec.width;
  const turn = random() - .5, roll = (random() - .5) * (tile >= 13 ? 2.7 : 1.48);
  const curl = (.15 + random() * .21) * (tile < 9 ? 1 : .47);
  const ca = cos(angle), sa = sin(angle), cp = cos(pitch), sp = sin(pitch);
  const twist = random() * tau;
  // The lower pairs mostly form a dark core, even at close range.
  const cols = fine || inner ? 2 : 4, rows = fine || inner ? 4 : 8;
  mesh.patch(cols, rows, tile === 13 && random() < .5 ? 14 : tile, color, (u, v) => {
    const edge = u * 2 - 1, wave = sin(PI * v), bend = roll + turn * v;
    const wrinkle = sin(v * (curly ? 19 : 13) + edge * (curly ? 4 : 1) + twist + sin(6 * v + twist));
    const cross = width * edge * .5;
    const pleat = width * (curly ? .126 : tile === 6 ? .06 : .039) * wrinkle * wave;
    const cup = (tile === 4 ? -.155 : .127) * width * Math.abs(edge) * wave + pleat;
    const side = cross * cos(bend) - cup * sin(bend) + length * turn * v * v * .23;
    const depth = cross * sin(bend) + cup * cos(bend) + length * curl * v * (1 - v * 1.25);
    const reach = length * v * cp - depth * sp;
    const y = origin[1] + length * v * sp + depth * cp;
    const light = .67 + .37 * v + .084 * edge + .115 * wrinkle * wave;
    return [origin[0] + ca * side + sa * reach, y, origin[2] - sa * side + ca * reach, light];
  });
}

export function makeFoliage(spec, seed) {
  const random = randomSource(seed), mesh = plantMesh(spec.height);
  for (let i = 0; i < spec.shoots; i++) {
    const shoot = spec.blend ? foliage[spec.blend[i % spec.blend.length]] : spec;
    const { tile, height, length, dark, light } = shoot;
    const chive = tile === 15, dill = tile === 13, woody = tile === 11 || tile === 12;
    const divided = tile <= 3;
    const phase = goldenAngle * i + random() * (chive ? .046 : .28);
    const outer = Math.sqrt((i + .45) / spec.shoots);
    const foot = (chive ? .02 : .012) * outer;
    const radius = (chive ? .067 : woody ? .056 : dill ? .045 : .057) * outer;
    const tilt = (random() - .5) * (chive ? .5 : 1.37);
    const tip = (chive ? height : height - .91 * length) * (.77 + random() * .23 - outer ** 2 * .125);
    const green = new THREE.Color(dark), young = new THREE.Color(light);
    const stem = chive ? green.clone().lerp(young, random() * .89) :
      new THREE.Color(tile === 5 ? 0x873956 : woody ? 0x988443 : 0x96bc56);
    const gauge = (chive ? .00157 : woody ? .00095 : divided ? .00149 : .00176) * (.8 + .22 * random());
    function point(t) {
      const a = phase + tilt * t * t;
      const r = foot + (radius - foot) * t ** (chive ? 3.5 : 2.5);
      return [sin(a) * r, t * (tip + cupDepth) - cupDepth, cos(a) * r];
    }
    const levels = woody ? 16 : 8;
    mesh.patch(6, chive ? 6 : levels, 15, stem, (u, v) => {
      const [x, y, z] = point(v);
      const r = gauge * (chive ? 1 - .72 * v ** 11 : 1 - v * .54);
      return [x - sin(tau * u) * r, y, z + cos(tau * u) * r, .75 + .24 * v + .09 * cos(tau * u)];
    });
    if (chive) continue;
    const first = divided ? 5 : woody ? 7 : 4;
    const count = divided || woody ? 3 : tile === 8 ? 1 : 2;
    for (let node = first; node <= levels; node++) {
      const v = node / levels, origin = point(v);
      const angle = phase + (divided ? node * goldenAngle : (node - first) * PI / 2);
      const base = (.78 + .22 * random()) * (v === 1 && !divided ? .83 : 1);
      for (let k = 0; k < count; k++) {
        const a = angle + (divided ? (k - 1) * 1.19 : k * tau / count) + (random() - .5) * .52;
        const pitch = (woody || dill || tile === 9 ? .69 : .09) + .68 * random() + (v === 1 ? .21 : 0);
        const size = base * (divided && k !== 1 ? .81 : 1);
        const color = green.clone().lerp(young, .08 + .58 * random() + .28 * (v - .45));
        leaflet(mesh, shoot, random, origin, a, pitch, size, color, node <= 6);
      }
    }
  }
  return mesh.finish();
}

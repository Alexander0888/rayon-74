import * as THREE from 'three';
import { randomSource, tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { crateShadows } from '../choux/shelter.js';
import { carrotPrint } from './carrotPrint.js';

const { sin, cos, PI, max } = Math;
const floor = .0265;
// Washed carrots are shorter and blunter than those sold loose. The texture
// already includes the cut crown at the top of the skin.
const outline = [
  [0, 0], [.023, .39], [.08, .56], [.23, .69], [.49, .85], [.73, .96],
  [.88, 1], [.95, .93], [.99, .72], [1, .44], [.995, 0],
];

function rootShape() {
  return shape('Carotte lavée', (add, far) => {
    // Drop just the two side vertices at a distance. Retain the same
    // upper and lower arcs where the carrots touch.
    const angles = [0, 1, 2, 4, 5, 6, 7, 8, 10, 11, 12];
    add(null, far ? 10 : 12, outline.length - 1, (u, v) => {
      if (far) u = angles[Math.round(u * 10)] / 12;
      const [t, radius] = outline[Math.round(v * (outline.length - 1))];
      const a = tau * u, r = radius * (1 + .024 * sin(3 * a + 17 * t) + .017 * cos(5 * a - 5 * t));
      return [sin(a) * r + .12 * sin(PI * t), cos(a) * radius, t - .5,
        u, t * .969 + .031 * (1 - radius), .66 + .25 * cos(a)];
    }, true, true);
  });
}

// Cross the layers. Precomputed centre heights in mm keep the roots resting
// against the layer below without a collision solve each time the room opens.
const layers = [
  [
    [463, [37.64, 43.43, 44.81, 42.45, 43.07, 71.32, 73.08, 70.24, 72.06, 68.99]],
    [466, [43.74, 45.71, 42.31, 42.74, 43.25, 71.74, 71.78, 70.47, 74.84, 72.79]],
    [468, [42.85, 44.51, 42.39, 41.48, 40.93, 68.05, 69.5, 69.01, 73.64, 68.55]],
  ],
  [
    [463, [35.72, 43.56, 45.08, 42.47, 42.57, 70.02, 72.83, 70.69, 71.76, 65.61]],
    [467, [37.25, 45.05, 42.47, 42.96, 36.42, 66.22, 70.15, 70.92, 72.92, 70.94]],
    [470, [42.93, 43.96, 44.73, 45.24, 39.96, 71.72, 72.49, 72.64, 73, 72.75]],
  ],
];

function carrotLayers(organic, [seed, heights]) {
  const random = randomSource(seed);
  const roots = [];
  for (let layer = 0; layer < 3; layer++) {
    const across = (layer === 1) === organic;
    const skew = (random() - .5) * .162;
    for (let i = 0; i < 5; i++) {
      const radius = .0142 + random() * .0018;
      const length = (organic ? .098 : .119) + random() * (organic ? .044 : .023);
      const angle = (across ? PI / 2 : 0) + skew + (random() - .5) * .085 + ((i + layer) % 2) * PI;
      const side = (i - 2) * .0308;
      const along = (random() - .5) * (.147 - length);
      const x = across ? along : side, z = across ? side : along;
      const y = layer ? heights[roots.length - 5] * .001 : radius;
      roots.push({ x, y, z, radius, length, angle, tint: new THREE.Color().setRGB(1.18, .49 + .3 * random(), .13 + .22 * random()) });
    }
  }
  return roots;
}

// Two sides of one heat-sealed sheet. Extra vertices at the edges let the
// film turn under the contents, with short pinched seams at the two ends.
function wrapper(organic, roots, phase) {
  const ridges = roots.slice(-5);
  return shape('Sachet de carottes', (add, far) => {
    function panel(u, v, top) {
      const a = -cos(PI * u), b = cos(PI * v), edge = (a * b) ** 4;
      const ripple = sin(32 * a + 8 * b + phase) * sin(18 * b - 5 * a);
      const x = .083 * a * (1 - .035 * edge) + .00083 * sin(13 * b + phase) * a;
      const z = .083 * b * (1 - .026 * edge) + .0009 * sin(15 * a + phase) * b;
      const seam = .041 + .0032 * ripple + .002 * sin(a * 17 + phase);
      const puff = ((1 - a ** 20) * (1 - b ** 20)) ** .27;
      const s = .5 + .5 * a, t = .5 - .5 * b;
      // Zero ink on the reverse, but keep UVs for the weld and folds.
      if (!top) return [x, seam * (1 - puff) ** 2, z, s, t, 0];
      let peak = 0;
      for (const r of ridges) {
        const d = organic ? x - r.x : z - r.z;
        peak = max(peak, r.y + r.radius - 6 * d * d);
      }
      const wrinkle = .0011 * ripple + .00085 * sin(36 * a + 29 * b + phase) + .0013 * sin(13 * b - 11 * a);
      const y = seam + puff * (peak + .0037 + wrinkle - seam);
      return [x, y, z, s + .009 * sin(8 * b + phase), t + .012 * sin(9 * a + 4 * b + phase)];
    }
    const n = far ? 16 : 30;
    add(null, n, n, (u, v) => panel(u, v, true));
    add(null, n, n, (u, v) => panel(u, v, false), true);
    for (const end of [0, 1]) {
      add(null, n, 2, (u, v) => {
        const [x, y, z] = panel(u, end, true);
        return [x * (1 + .035 * v), y + v * .003 * sin(48 * u + phase), z + (1 - 2 * end) * v * .005,
          u, .04 * v, 0];
      }, end === 0);
    }
  });
}

function printedFilm(m, organic) {
  const map = carrotPrint(organic);
  map.anisotropy = 4;
  m.textures[organic ? 'emballage-bio' : 'emballage-suisse'] = map;
  // Ink and reflected light share a single surface. This avoids competing
  // transparent layers when an entire crate is drawn in a single batch.
  const film = m.material({ map, vertexColors: true, roughness: .37, transparent: true, depthWrite: false, toneMapped: false });
  film.customProgramCacheKey = () => 'carrot-film';
  film.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 eye = normalize(vViewPosition);
      vec2 uvFilm = vMapUv;
      vec2 edge = abs(2. * uvFilm - 1.);
      float fold = sin(dot(uvFilm,vec2(163.,-58.)) + 5.*sin(uvFilm.y*19.) + 3.*sin(uvFilm.x*32.));
      vec3 n = normalize(normal + vec3(fold, sin(fold + uvFilm.y*94.), 0.)*(.012 + .047*edge.x*edge.y));
      vec3 r = reflect(-eye, n) * mat3(viewMatrix);
      float strip = 1.-smoothstep(.003,.083,abs(r.x + .24*r.z - .122));
      float rim = pow(1. - clamp(dot(eye,n),0.,1.),3.);
      float spot = smoothstep(.991,1.,dot(r,normalize(vec3(-.38,.88,-.27))));
      float crimp = 1.-smoothstep(.001,.011,abs(edge.y-.961));
      float shine = clamp((.21*strip + .49*spot)*smoothstep(.0,.66,r.y) + .21*rim
        + .105*crimp + .043*smoothstep(.86,1.,fold)*edge.x,0.,.82);
      float reverse = 1. - vColor.r;
      float weld = reverse * (1.-smoothstep(.003,.009,abs(edge.x-.048+.004*fold)));
      float side = smoothstep(.86,1.,max(edge.x,edge.y));
      float glint = .011 + shine + reverse*(.055 + .23*weld + .12*strip);
      float ink = diffuseColor.a * vColor.r;
      diffuseColor.a = mix(ink,1.,min(.94, glint + .16*side));
      outgoingLight = mix(.69*diffuseColor.rgb + .228*reflectedLight.directDiffuse,
        vec3(.98,.985,1.), min(1.,glint/diffuseColor.a));
      #include <opaque_fragment>
    `);
  };
  return film;
}

export function createCarrotPacks(m, textures) {
  const map = textures['loose-carrot-color'], bumpMap = textures['loose-carrot-relief'];
  const flesh = m.material({ map, bumpMap, bumpScale: .00043, vertexColors: true, roughness: .53, toneMapped: false });
  const shade = crateShadows(m, flesh, {
    textureName: 'carrot-pack-contact', columns: 2, rows: 2, density: 290, width: 128, depth: 176, height: .143,
  });
  return {
    bag: packCarrots(flesh, printedFilm(m, false), false),
    organic: packCarrots(flesh, printedFilm(m, true), true),
    flesh, shade,
  };
}

export function packCarrots(flesh, film, organic) {
  const root = rootShape();
  const packs = layers[organic ? 1 : 0].map((recipe, i) => {
    const roots = carrotLayers(organic, recipe);
    return { roots, sheet: wrapper(organic, roots, i * 2.1) };
  });
  return (model, index) => {
    const random = randomSource(589 + index * 769);
    for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) {
      const yaw = (random() - .5) * .067 + ((row + col) % 3 === 0 ? PI : 0);
      const pack = model.child([(col - .5) * .175, floor, (row - 1) * .182], [0, yaw, 0]);
      const { roots, sheet } = packs[(row + col + Math.floor(index / 6)) % 3];
      for (const { x, y, z, angle, radius, length, tint } of roots) {
        pack.put(root, flesh, [x, y, z], [radius, radius, length], [0, angle, 0], tint);
      }
      pack.put(sheet, film, [0, 0, 0]);
    }
  };
}

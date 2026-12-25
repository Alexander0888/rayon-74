import { randomSource, tau } from '../../model.js';
import { clearFilm, shape } from '../champignons/surface.js';
import { beanPrint, beanUV } from './beansPrint.js';

const { sin, cos, PI } = Math;

// The tray is drawn long edge towards the viewer, like 085018. The
// four little folds at the ends form flat facets rather than a round rim.
const rim = 0.044;
function corners(x, z, cut) {
  return [
    [cut - x, z], [x - cut, z], [x, z - cut], [x, cut - z],
    [x - cut, -z], [cut - x, -z], [-x, cut - z], [-x, z - cut],
  ];
}

const top = corners(0.128, 0.076, 0.013);
const base = corners(0.118, 0.066, 0.009);
const inner = corners(0.127, 0.075, 0.013);
const bottom = corners(0.117, 0.065, 0.009);

function edge(section, i, u) {
  const [x, z] = section[i], [dx, dz] = section[(i + 1) % 8];
  return [x + (dx - x) * u, z + (dz - z) * u];
}

function panel(a, b, i, u, v) {
  const [x, z] = edge(a, i, u), [dx, dz] = edge(b, i, u);
  return [x + (dx - x) * v, z + (dz - z) * v];
}

const board = shape('Accademia Verde · carton', (add) => {
  for (let i = 0; i < 8; i++) {
    add(null, 1, 1, (u, v) => {
      const [x, z] = panel(base, top, i, u, v);
      const tile = i % 2 ? 'kraft' : i % 4 ? 'end' : 'long';
      return [x, v * rim, z, ...beanUV(tile, u, 1 - v, 0.62 + 0.38 * v)];
    });
    add(null, 1, 1, (u, v) => {
      const [x, z] = panel(bottom, inner, i, u, v);
      return [x, 0.001 + (rim - 0.001) * v, z, ...beanUV('kraft', u, v, 0.22 + 0.57 * v)];
    }, true);
    add(null, 1, 1, (u, v) => {
      const [x, z] = panel(top, inner, i, u, v);
      return [x, rim, z, ...beanUV('kraft', u, v)];
    });
    for (const outside of [true, false]) {
      add(null, 1, 1, (u, v) => {
        const [x, z] = edge(outside ? base : bottom, i, u);
        return [x * (1 - v), outside ? 0 : 0.001, z * (1 - v), ...beanUV('kraft', u, v, 0.43 - 0.31 * v)];
      }, outside);
    }
  }
});

// The adhesive label and the film share one gently crowned centre. The
// transparent sheet gathers as it descends from the pile to the eight edges.
const arch = (x, z) => 0.0504 + 0.0008 * (1 - (x / 0.112) ** 2) * (1 - (z / 0.055) ** 2);
const film = shape('Fagiolini · film étirable', (add, far) => {
  const shoulder = corners(0.112, 0.055, 0);
  const nx = far ? 6 : 20, nz = far ? 4 : 12;
  function sheet(x, y, z) {
    // Gather the high-frequency tension folds next to the cut corners.
    return [x, y, z, 0.5 + 0.49 * (x / 0.128) ** 5, 0.5 + z / 0.152];
  }
  add(null, nx, nz, (u, v) => {
    const x = 0.224 * (u - 0.5), z = 0.11 * (v - 0.5);
    return sheet(x, arch(x, z), z);
  }, true);
  for (let i = 0; i < 8; i++) {
    const width = i % 2 ? 3 : i % 4 ? nz : nx;
    add(null, width, far ? 1 : 4, (u, v) => {
      const [x, z] = panel(top, shoulder, i, u, v);
      const ripple = sin(u * 43 + i + v * 8) * sin(PI * v) * sin(PI * u);
      return sheet(x, (rim + 0.00024) * (1 - v) + v * arch(x, z) + 0.00076 * ripple, z);
    });
    add(null, far ? 1 : width, 2, (u, v) => {
      const [x, z] = panel(base, top, i, u, v);
      const tension = 1 + (v === 1 ? 0 : 0.003);
      return [x * tension, v * (rim + 0.00024), z * tension, 0.36 + 0.28 * v, u];
    });
  }
});

const label = shape('Fagiolini Extra · 500 g', (add, far) => {
  add(null, far ? 2 : 6, far ? 2 : 8, (u, v) => {
    const corner = ((2 * u - 1) * (2 * v - 1)) ** 12;
    const x = (u - 0.5) * (0.057 - 0.0009 * corner);
    const z = (v - 0.5) * (0.077 - 0.001 * corner);
    return [x, arch(x - 0.037, z + 0.005) + 0.00046, z, ...beanUV('label', u, v)];
  }, true);
});

// The longitudinal profile starts at a dry cut stalk, widens into the
// fleshy part, then narrows to the thread at the opposite end.
const profile = [
  [0, 0], [0.009, 0.24], [0.056, 0.13], [0.093, 0.14], [0.103, 0.37], [0.13, 0.88],
  [0.23, 1], [0.36, 0.93], [0.49, 1], [0.62, 0.95], [0.76, 1],
  [0.88, 0.83], [0.936, 0.49], [0.965, 0.14], [1, 0],
];
const simple = [0, 5, 6, 8, 10, 12, 14].map((i) => profile[i]);

function bundle(seed) {
  return shape('Haricots verts', (add, far) => {
    const random = randomSource(seed);
    // Adjacent pods bend together. Each higher layer has fewer beans,
    // leaving room for the long diagonal curves across the top of the box.
    for (const [layer, count] of [12, 12, 11, 9, 7].entries()) {
      const bend = [0.002, 0.004, 0.008, 0.019, 0.021][layer];
      const phase = layer < 3 ? random() * tau :
        (seed % 2 ? -0.53 : 2.81) + (layer === 3 ? 1.69 : 0);
      const y = 0.0058 + layer * 0.0096;
      for (let i = 0; i < count; i++) {
        const lane = (i + 0.5 - count / 2) * 0.0106;
        const split = 0.032 * (random() - 0.5);
        const end = Math.abs(lane) > 0.048 ? 0.106 : 0.114;
        const left = -end + 0.021 * random(), right = end - 0.018 * random();
        const reach = 0.024 + 0.067 * random();
        const spans = random() < 0.25 ? [[left, split], [split + 0.0007, right]] :
          (i + layer) % 2 ? [[left, reach]] : [[-reach, right]];
        for (const [a, b] of spans) {
          const reverse = random() < 0.5;
          const color = Math.floor(4 * random()), twist = random() * tau;
          const light = (0.16 + layer * 0.19) * (0.79 + random() * 0.37);
          const radius = 0.0041 + 0.00063 * random();
          const stem = 0.21 + 0.79 * random();
          const detail = far || layer < 2 ? simple : profile;
          add(null, far ? 4 : layer < 2 ? 6 : 8, detail.length - 1, (u, v) => {
            const [t, r] = detail[Math.round(v * (detail.length - 1))];
            const along = t + Math.max(0, 0.103 - t) * (1 - stem);
            const x = a + (b - a) * (reverse ? 1 - along : along);
            const z = lane + bend * sin(x * 21 + phase) + 0.00068 * sin(t * 7 + twist);
            const angle = tau * u;
            const tip = Math.max(0, 1 - t / 0.102);
            const thread = Math.max(0, (t - 0.91) / 0.09);
            const hook = (0.0039 * stem * tip ** 2 - 0.0028 * thread) * sin(twist);
            const shade = (0.53 + 0.47 * cos(angle)) * light;
            return [
              x, y + 0.0048 * r * cos(angle) + 0.0034 * cos(twist) * tip ** 2,
              z + radius * r * sin(angle) + hook,
              0.005 + 0.99 * t, 1 - (777 + 63 * color + 53 * u) / 1024, shade,
            ];
          }, reverse, true);
        }
      }
    }
  });
}

export function createBeanPacks(m) {
  const map = m.textures['bean-print'] ??= beanPrint();
  map.anisotropy = 4;
  const paper = m.material({ map, roughness: 0.84, vertexColors: true, toneMapped: false });
  paper.customProgramCacheKey = () => 'bean-carton';
  paper.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = .46 * diffuseColor.rgb + .31 * outgoingLight;
      #include <opaque_fragment>
    `);
  };
  const pods = m.material({ map, roughness: 0.44, vertexColors: true, toneMapped: false, bumpMap: map, bumpScale: 0.22 });
  pods.customProgramCacheKey = () => 'bean-skin';
  pods.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = .156 * diffuseColor.rgb + .693 * reflectedLight.directDiffuse
        + .514 * reflectedLight.indirectDiffuse + .46 * totalSpecular;
      #include <opaque_fragment>
    `);
  };
  const wrap = clearFilm(m);
  const fills = [bundle(85008), bundle(85019)];
  return (model, index) => {
    const random = randomSource(84958 + index);
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? 0.0855 : -0.0855, z = i < 2 ? -0.1335 : 0.1335;
      const yaw = (i === index % 4 ? -1 : 1) * PI / 2 + (random() - 0.5) * 0.093;
      const pack = model.child([x, 0.0265, z], [0, yaw, 0]);
      pack.put(board, paper, [0, 0, 0]);
      pack.put(fills[(i + index) % 2], pods, [0, 0, 0], undefined, [0, i < 2 ? 0 : PI, 0]);
      pack.put(film, wrap, [0, 0, 0]);
      pack.put(label, paper, [-0.042 + 0.014 * random(), 0, random() * 0.009],
        undefined, [0, (random() - 0.5) * 0.38, 0]);
    }
  };
}

import * as THREE from 'three';
import { randomSource } from '../../model.js';
import { patches } from '../fourM/surface.js';

// UVs address a small patch of laminated crust on the same sheet as the
// packaging. Vertex colour brings out the rolled seams and the browned foot.
function dough(name, nx, ny, sample) {
  const surface = patches();
  surface.add(nx, ny, (u, v) => {
    const [x, y, z, shade] = sample(u, v);
    const s = .49 + .38 * Math.cos(5.73 * u + .9 * v);
    const t = .28 + .221 * Math.sin(v * Math.PI * 2 + .5);
    return [x, y, z, (7 + s) / 8, 1 - (6 + t) / 8, shade];
  }, true);
  const geo = surface.finish();
  geo.name = name;
  geo.userData.grid = { cols: nx, rows: ny, reverse: true };
  geo.computeBoundingBox();
  geo.translate(0, -geo.boundingBox.min.y, 0);
  geo.computeBoundingBox();
  return geo;
}

const tau = Math.PI * 2;
const croissant = dough('Croissant feuilleté', 60, 18, (u, v) => {
  const t = 2 * u - 1, a = v * tau, c = Math.cos(a), s = Math.sin(a);
  const turn = Math.abs(t + .027) * 4.42 + .057 * Math.sin(a) + .213;
  const ridge = turn - Math.floor(turn);
  const edge = Math.sin(Math.PI * ridge) ** .48;
  const r = Math.sin(u * Math.PI) ** .28 * (1 - .385 * Math.abs(t)) *
    (.738 + .281 * edge + .024 * Math.sin(17 * turn)) * (1 + .03 * Math.cos(7 * a + t));
  const y = Math.max(.001, .032 * r * (1 + c) + .004 * Math.sin(t * t));
  return [t * .078, y, .041 * r * s + .032 * t * t - .009,
    (.51 + .73 * edge) * (.78 + .26 * c) * (1 + .151 * Math.sin(turn * 26))];
});

function bun(name, dimple) {
  return dough(name, 20, 12, (u, v) => {
    const a = u * tau, b = v * Math.PI;
    const r = Math.sin(b) ** .76 * (1 + .026 * Math.cos(a * 5 + b));
    const crown = 1 - Math.cos(b);
    const cut = dimple && v > .65 ? Math.exp(-r * r * 5.7) : 0;
    const y = .029 * crown - .012 * cut + .0014 * Math.sin(a * 5) * r;
    return [r * .044 * Math.cos(a), y, r * .043 * Math.sin(a),
      (.56 + .33 * crown) * (1.08 - .41 * cut + .073 * Math.cos(a * 7.5) * r)];
  });
}

const buns = [bun('Petit pain', false), bun('Boule', true)];
const raisin = new THREE.DodecahedronGeometry(1, 0);
const swirl = dough('Escargot aux raisins', 41, 9, (u, v) => {
  const a = u * Math.PI * 5.4, b = tau * v;
  const band = .012 * (1 - .58 * u ** 5);
  const r = .002 + .045 * u + Math.sin(b) * band;
  return [r * Math.cos(a), .018 + .016 * Math.cos(b) - .003 * u, r * Math.sin(a),
    .89 + .316 * Math.cos(b) - .242 * Math.sin(b)];
});

export function pastryFinish(m) {
  const map = m.atlas;
  const crust = m.material({ map, vertexColors: true, roughness: .52, side: THREE.DoubleSide,
    bumpMap: map, bumpScale: .002, toneMapped: false });
  crust.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      float grain = texture2D(map, vMapUv).r;
      float light = .5 + .67 * sqrt(grain);
      diffuseColor.rgb *= vec3(.739,.266,.047)*light*light;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 glint = reflect(-normalize(vViewPosition),normal) * mat3(viewMatrix);
      float pin = pow(max(dot(glint,vec3(.391,.809,.436)), 0.), 18.);
      vec3 butter = pow(diffuseColor.rgb, vec3(.812,.826,.914));
      outgoingLight = butter * .521 + .535*reflectedLight.directDiffuse +
        .541*reflectedLight.indirectDiffuse + .56*totalSpecular + pin*vec3(.12,.084,.037);
      #include <opaque_fragment>
    `);
  };
  const occlusion = m.print(64, 64, (ctx) => {
    const field = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    field.addColorStop(0, '#341b09f0');
    field.addColorStop(.61, '#3012029f');
    field.addColorStop(1, '#2a130000');
    ctx.fillStyle = field;
    ctx.fillRect(0, 0, 64, 64);
  });
  return { crust, occlusion };
}

const shadow = new THREE.PlaneGeometry();
export function fillTray(model, m, variety, w, depth, seed) {
  const rand = randomSource(seed);
  const long = variety === 'croissant', spiral = variety === 'escargot';
  const cols = Math.floor(w / (spiral ? .121 : .094));
  const rows = Math.floor(depth / (long ? .155 : spiral ? .118 : .094));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = w * ((i + .5) / cols - .5);
    const z = depth * ((j + .5) / rows - .5);
    const yaw = (rand() - .5) * (long ? .19 : .57);
    const size = .947 + rand() * .077;
    const p = model.child([x, 0, z], [0, yaw, 0], [size, .94 + rand() * .19, size]);
    p.put(shadow, m.occlusion, [0, .0007, 0], [w / cols * 1.12, depth / rows * 1.12, 1], [-Math.PI / 2, 0, 0]);
    if (long) {
      p.put(croissant, m.crust, [0, 0, 0], undefined, [0, (i % 2 ? -1 : 1) * Math.PI / 2, 0], j % 3 ? 0xfff1d7 : 0xffdcab);
    } else if (spiral) {
      p.put(swirl, m.crust, [0, 0, 0]);
    } else {
      p.put(buns[Number(variety === 'boule')], m.crust, [0, 0, 0], undefined, undefined,
        variety === 'sucre' ? 0xfffaff : variety === 'chocolat' ? 0xf0ae89 : 0xffe4c3);
    }
    if (spiral || variety === 'chocolat' || variety === 'sucre') {
      const sugar = variety === 'sucre';
      for (let n = 0; n < (sugar ? 23 : 7); n++) {
        const a = rand() * tau, r = Math.sqrt(rand()) * .034;
        const h = spiral ? .031 : .058 - .015 * (r / .034) ** 2;
        const radius = sugar ? .0027 : .0047;
        p.put(raisin, sugar ? m.cream : m.dark, [r * Math.cos(a), h, r * Math.sin(a)],
          [radius, radius * .72, radius]);
      }
    }
  }
}

import * as THREE from 'three';
import { tau } from '../../model.js';
import { paintedTexture } from '../../texture.js';
import { floor, patchwork, putHarvest } from './mesh.js';
import { bend, confine, veinUV } from './lettuce.js';

const { cos, sin, abs, PI, sqrt, max } = Math;
const { smoothstep } = THREE.MathUtils;

export function sleeveMaterial(stock) {
  const print = paintedTexture(768, 256, (ctx) => {
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = ctx.fillStyle = '#fff';
    ctx.font = '600 22px sans-serif';
    ctx.textAlign = 'center';
    for (let x = 96; x < 768; x += 192) {
      ctx.beginPath();
      ctx.arc(x, 81, 26, 0, tau);
      ctx.stroke();
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x, 101);
        ctx.quadraticCurveTo(x - sign * 5, 74, x + sign * 17, 69);
        ctx.quadraticCurveTo(x + sign * 16, 88, x, 90);
        ctx.stroke();
      }
      ctx.fillText('TRIO', x, 136);
    }
  });
  stock.textures['primeurs-trio'] = print;
  const film = stock.material({
    map: print,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    roughness: 0.29,
    toneMapped: false,
  });
  film.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye,normal) * mat3(viewMatrix);
      float strip = smoothstep(.924,.999,cos(ray.x*7. + ray.z*4.)) * smoothstep(.12,.8,ray.y);
      float rim = pow(1. - abs(dot(normal,eye)),3.);
      float lip = smoothstep(.981, .995, vMapUv.y);
      float seam = 1.-smoothstep(.0003,.003,abs(vMapUv.x-.379));
      float light = .67 * strip + .519*rim + .337*lip + .227*seam + .067;
      outgoingLight = vec3(.92,.97,1.)*(.68 + .42*diffuseColor.a + .35*strip);
      diffuseColor.a = min(.91,light + diffuseColor.a * (gl_FrontFacing ? .86 : .15));
      #include <opaque_fragment>
    `,
    );
  };
  return film;
}

const shades = [
  [0x579118, 0x9ed23e],
  [0x426e1f, 0x521a2c],
  [0x5e9022, 0x769636],
].map((pair) => pair.map((c) => new THREE.Color(c)));

function crown(mesh, plant, heading, variety, random) {
  const [rib, edge] = shades[variety];
  const c = new THREE.Color();
  const size = 0.937 + 0.124 * random(),
    tilt = random() - 0.5;
  const spin = tau * random();
  for (let i = 0; i < 18; i++) {
    const angle = spin + i * 2.39996;
    const dx = sin(angle),
      dz = cos(angle),
      phase = random() * tau;
    const inner = i / 18;
    const height = (0.113 + 0.021 * inner + 0.027 * random()) * size;
    const reach = (0.057 - inner * 0.039) * (0.91 + 0.22 * random());
    const width = 0.037 + random() * 0.009 - 0.014 * inner;
    const shade = 0.831 + random() * 0.47;
    const lobes = variety === 2 ? 5 : 8;
    mesh.grid(
      i < 10 ? 16 : 10,
      i < 10 ? 19 : 12,
      (u, v) => {
        const q = u * 2 - 1,
          t = v * 2 - 1;
        const s = q * sqrt(1 - t * t * 0.5),
          a = t * sqrt(1 - q * q * 0.5),
          along = (a + 1) * 0.5;
        const margin = smoothstep(s * s + a * a, 0.279, 1) * smoothstep(along, 0.16, 0.654);
        const wave = lobes * Math.atan2(s, a) + phase + sin(s * 4 + a * 6);
        const ruffle = margin * (0.71 * sin(wave) + 0.29 * cos(2.37 * wave));
        const out = reach * along ** 1.28 + ruffle * 0.006 + margin * 0.004 * cos(wave);
        const w = width * s * (0.27 + along) * (1 + 0.226 * ruffle);
        const px = dx * out + dz * w,
          pz = dz * out - dx * w;
        const sd = sin(heading),
          cd = cos(heading);
        const cross = px * cd - pz * sd;
        const d = 0.053 * along + 0.005 + px * sd + pz * cd;
        // The three growing points share one root ball. Fans part at
        // the centre of the sleeve instead of crossing the adjacent plant.
        const radial = -bend(-d, 0.004 - abs(cross) * 0.48, 0.014);
        const x = cross * cd + radial * sd;
        const z = radial * cd - cross * sd;
        const y = 0.023 + height * sin(1.751 * along) + 0.006 * ruffle + tilt * w + 0.003 * cos(wave * 0.534) * margin;
        c.copy(rib)
          .lerp(edge, smoothstep(along + 0.13 * ruffle, 0.217, 0.798))
          .multiplyScalar(shade * (0.639 + 0.36 * along + 0.077 * ruffle));
        return plant(x, y, z, c, ...veinUV(variety % 2, u, v), true);
      },
      { step: 2 },
    );
  }
}

export function trioCrate(model, m, random) {
  const plants = patchwork('Trio Living · trois variétés');
  const film = patchwork('Trio Living · cornets ouverts');
  const roots = patchwork('Trio Living · mottes');
  const color = new THREE.Color();
  for (let row = 0; row < 3; row++)
    for (const sign of [-1, 1]) {
      const x = 0.088 * sign + 0.006 * (random() - 0.5),
        z = 0.177 * (row - 1) + 0.006 * (random() - 0.5);
      const phase = random() * tau,
        turn = random() * tau;
      const lean = (random() - 0.5) * 0.021;
      const size = 0.976 + 0.071 * random();
      function plant(a, b, c, colour, u, v, leaves = false) {
        const radius = Math.hypot(a, c);
        const corner = radius > 0 ? ((a / radius) ** 4 + (c / radius) ** 4) ** -0.25 : 1;
        const limit = (0.013 + b * 0.391) * corner + 0.014 * smoothstep(b, 0.166, 0.188);
        const tight = leaves && radius > limit ? limit / radius : 1;
        const tilt = b / 0.146;
        const dx = a * tight + lean * (tilt - 0.57),
          dz = c * tight + 0.019 * (tilt - 0.76);
        const w = bend(-bend(-dx, 0.098), 0.098),
          d = bend(-bend(-dz, 0.098), 0.098);
        return [...confine(x + w, floor + b * size, z + d), colour, u, v];
      }
      for (let i = 0; i < 3; i++) crown(plants, plant, turn + (i * tau) / 3, i, random);
      roots.grid(
        14,
        6,
        (u, v) => {
          const a = tau * u,
            r = 0.017 + 0.011 * v + 0.0014 * sin(a * 3 + v * 7);
          color.setHex(0x61412b).multiplyScalar(0.88 + 0.33 * sin(11 * a + v * 9));
          return plant(sin(a) * r, 0.046 * v, cos(a) * r, color, u, v);
        },
        { closed: true },
      );
      film.grid(
        56,
        18,
        (u, v) => {
          const a = tau * u;
          const crease = sin(11 * a + v * 4 + phase) + 0.55 * cos(23 * a - v * 6) + 0.29 * sin(17 * a + v * 9);
          const w = abs(cos(a)) ** 3.7 + abs(sin(a)) ** 3.7;
          const r = (0.021 + 0.069 * v) * w ** -0.24 + 0.0035 * crease;
          const h = v * (0.172 + v ** 3 * (0.014 * sin(3 * a + phase) - 0.011 * cos(a))) + 0.0016;
          return plant(sin(a) * r, h, cos(a) * r, color, u, v);
        },
        { closed: true, step: 3 },
      );
    }
  putHarvest(model, [plants, m.leaf], [roots, m.stem]);
  model.put(film.finish(), m.sleeve, [0, 0, 0]);
}

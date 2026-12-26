import { atlasUV } from '../../model.js';
import { shape } from '../champignons/surface.js';

const { abs, max, sin } = Math;

// All profiles meet at the same side seam. The gussets on the bags of
// peppers narrow near the seal and the label follows the crown of the film.
function surface(kind, x, z) {
  const a = abs(2 * x), b = abs(2 * z);
  const edge = max(a, b);
  const folds = sin(69 * x - 34 * z) + 0.54 * sin(39 * x + 13 * z);
  if (kind === 'tray') {
    const corner = (a * b) ** 6;
    const height = 1 - 0.029 * (a * a + b * b) - 0.32 * edge ** 20 + 0.014 * folds * corner;
    return [x * (1 - 0.062 * corner), height, z * (1 - 0.062 * corner)];
  }
  const neck = kind === 'duo' ? 0.124 * Math.exp(-96 * z * z) : 0;
  const tuck = 0.014 * folds * (a + b + 3 * b ** 6);
  const height = 1 - 0.381 * a ** 7 - 0.435 * b ** 11 + 0.293 * (a * b) ** 7;
  return [x * (1 - 0.42 * neck + 0.29 * tuck), height - neck + tuck, z];
}

const sheets = new Map();
function sheet(kind) {
  if (!sheets.has(kind)) sheets.set(kind, shape('Film tendu', (add, far) => {
    const n = far ? 10 : 22;
    add(null, n, n, (u, v) => [...surface(kind, u - 0.5, v - 0.5), u, v], true);
    for (const s of [-1, 1]) {
      function skirt(x, z, v) {
        const [px, py, pz] = surface(kind, x, z);
        const taper = kind === 'tray' ? 0.935 + 0.065 * v : 0.973 + 0.027 * v;
        return [px * taper, py * v, pz * taper, x + 0.5, z + 0.5];
      }
      add(null, n, 2, (u, v) => skirt(s * (u - 0.5), s * 0.5, v));
      add(null, n, 2, (u, v) => skirt(-s * 0.5, s * (u - 0.5), v));
    }
  }));
  return sheets.get(kind);
}

const prints = new Map();
export function sticker(tile, x, z, w, d, kind = 'tray', angle = 0) {
  if (!prints.has(tile)) {
    const geo = shape('Étiquette sur film', (add) => {
      add(null, 10, 8, (u, v) => {
        const a = (u - 0.5) * w, b = (v - 0.5) * d;
        const [px, y, pz] = surface(kind,
          x + a * Math.cos(angle) - b * Math.sin(angle), z + b * Math.cos(angle) + a * Math.sin(angle));
        return [px, y + 0.004, pz, u, 1 - v];
      }, true);
    });
    prints.set(tile, atlasUV(geo, tile, 6, 7, 0.009, 0.012));
  }
  return prints.get(tile);
}

export function wrap(p, m, w, d, h, tag, kind = 'tray') {
  const size = [w, h, d];
  p.put(sheet(kind), m.film, [0, 0, 0], size);
  p.put(tag, m.paper, [0, 0, 0], size);
}

// Stretch marks converge at the folded corners. Keep only a few sharp
// glints in the centre so the contents remain readable from the aisle.
export function wrappingFilm(stock) {
  const film = stock.material({ transparent: true, depthWrite: false, toneMapped: false, roughness: 0.16 });
  const coords = 'varying vec2 sheet; varying float phase;\n';
  film.customProgramCacheKey = () => 'soleil-film';
  film.onBeforeCompile = (shader) => {
    shader.vertexShader = coords + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      sheet = uv;
      phase = dot(instanceMatrix[3].xyz,vec3(91.,127.,79.));
    `);
    shader.fragmentShader = coords + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 end = abs(2.*sheet - 1.);
      float tip = smoothstep(.22,1.,end.x * end.y);
      float edge = max(end.x,end.y);
      float slant = .47 + .28*sin(phase);
      float fold = sheet.x + slant*sheet.y + .024*sin(phase+8.*sheet.y);
      float ridge = sin(85.*fold + phase + .82*sin(18.*sheet.y));
      float thread = sin(393.*fold + 1.75*ridge + phase);
      float crumple = sin(dot(sheet, vec2(41.,54.)) + phase + ridge);
      vec3 eye = normalize(vViewPosition);
      vec3 n = normalize(normal + vec3(ridge,crumple,0.)*(.012+.167*tip));
      vec3 ray = reflect(-eye,n)*mat3(viewMatrix);
      float rim = pow(1.-max(0.,dot(n,eye)),3.);
      float spot = max(dot(ray,normalize(vec3(-.38,.91,.19))),dot(ray,normalize(vec3(.43,.82,-.38))));
      float sky = smoothstep(.09,.82,ray.y);
      float glint = .83*smoothstep(.993,.9999,spot)
        + .38*sky*(1.-smoothstep(.005,.049,abs(ray.x+.187*ray.z-.24)));
      float strands = smoothstep(.804,1.,thread)*smoothstep(.14,.89,ridge + .18*crumple);
      float band = smoothstep(.66,1.,abs(ridge))*smoothstep(.41,.99,crumple);
      float crease = 1. - smoothstep(.002,.023,abs(end.y-.49*end.x-.35-.195*sin(phase)-.017*ridge));
      outgoingLight = mix(vec3(.38,.457,.55),vec3(1.18,1.19,1.15),sky);
      diffuseColor.a = min(.93,.019 + .42*rim + glint + .51*crease*tip
        + (.145+.41*tip)*strands + .071*tip + band*(.044+.45*tip)
        + .097*smoothstep(.93,.99,edge));
      #include <opaque_fragment>
    `);
  };
  return film;
}

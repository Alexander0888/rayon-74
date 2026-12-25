import * as THREE from 'three';
import { patches } from '../room/fourM/surface.js';

const { sin, cos, PI } = Math;

// The two leading strips emerge through the clearances either side of the
// tabs. They are still part of one open bag when the sheet has been pulled.
export function bagFilm(style, radius, far = false) {
  const mesh = patches();
  const long = style === 'long';
  function mouth(t) {
    const sag = Math.max(0, 1 - (t / 0.5) ** 2);
    return [t * 0.119, -0.011 - 0.043 * sag + 0.0025 * sin(12 * t), 0.081 + 0.003 * sin(17 * t)];
  }
  for (const side of [-1, 1]) {
    mesh.add(far ? 5 : 15, far ? 3 : 8, (u, v) => {
      const [x, y, z] = mouth(side * (0.44 + 0.56 * u));
      const pinch = 0.009 * sin(PI * v) * sin(u * 5 + side);
      return [
        x + 0.003 * side * sin(PI * v),
        y * v * v + pinch,
        radius - 0.001 + v * (z - radius + 0.001),
        u,
        v - 1,
      ];
    });
    if (long) continue;
    const reach = style === 'short' ? (side > 0 ? 0.034 : 0.045) : side > 0 ? 0.086 : 0.151;
    mesh.add(far ? 7 : 21, far ? 9 : 22, (u, v) => {
      const [x, y, z] = mouth(side * (0.44 + 0.56 * u));
      const turn = side * (v * (side > 0 ? 2.63 : 1.26) + 0.51 * sin(PI * v));
      const belly = sin(PI * v);
      const half = (0.0328 - 0.013 * sin(v * PI * 0.8)) * (2 * u - 1);
      const wave = 0.0044 * sin(12 * u + 7 * v) + 0.0023 * sin(28 * u - 6 * v) + 0.0012 * sin(45 * u + v);
      const tip = side > 0 ? 0.016 * v ** 3 : -0.004 * v;
      const draw = (1 - Math.abs(2 * u - 1)) * belly;
      return [
        x + side * (-0.014 * draw - (side > 0 ? 0.059 : 0.026) * v * v + half * (cos(turn) - 1)) + wave * v,
        y - reach * v + tip + 0.009 * v * sin(4 * u + side) + 0.006 * belly * sin(9 * u + v),
        z + 0.027 * sin(2.61 * v) + wave * v + half * sin(turn) + 0.024 * v + 0.009 * draw,
        u,
        v,
      ];
    });
  }
  if (long) {
    mesh.add(far ? 18 : 48, far ? 14 : 42, (u, v) => {
      const t = 2 * u - 1;
      const [x, y, z] = mouth(t);
      const fold = sin(PI * v * 0.86);
      const cut = Math.min(1, Math.max(0, (Math.abs(t) - 0.45) / 0.31));
      const pleat = 0.005 * sin(12 * t + 6.4 * v) + 0.003 * sin(23 * t - 11 * v + 0.7 * sin(v * 11));
      const wisp = 0.0015 * sin(58 * t + 7 * v) + 0.002 * sin(29 * t + 17 * v);
      const pull = 0.087 * cut * cut * (3 - 2 * cut);
      const diagonal = 0.014 * Math.exp(-Math.abs(t + 0.42 * v - 0.36) * 22);
      return [
        x * (1 - 0.247 * v - 0.073 * fold) + v * (0.028 * sin(4 * v + 0.3) + pleat + 0.018 * t * t),
        y * (1 - v) -
          0.266 * v -
          pull * v ** 4 +
          0.007 * fold * sin(5 * t + 2 * v) +
          0.009 * v * sin(13 * t + 4 * v),
        z +
          0.026 * fold +
          0.032 * v +
          (diagonal + pleat + wisp) * fold +
          0.023 * v * sin(4 * t - 4 * v) +
          0.027 * t * v * v,
        u,
        v,
      ];
    });
  }
  const sheet = mesh.finish();
  sheet.name = 'Sachet · ' + style;
  return sheet;
}

export function filmMaterial(stock) {
  const material = stock.material({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    roughness: 0.22,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  material.onBeforeCompile = (shader) => {
    const field = 'varying vec2 sheetUv;\n';
    shader.vertexShader =
      field + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n sheetUv = uv;');
    shader.fragmentShader =
      field +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 p = sheetUv;
      vec2 px = fwidth(p);
      float detail = 1. - smoothstep(.006,.041,max(px.x,px.y));
      float rim = 1. - smoothstep(.0,.016,min(min(p.x,1.-p.x),1.-p.y));
      float hem = 1. - smoothstep(.0,.009,abs(p.y-.966));
      float gusset = smoothstep(.25,.33,abs(p.x-.5));
      float pleat = sin(29.*p.x-10.*p.y+.47*sin(19.*p.y));
      float crease = sin(dot(p,vec2(63.,-14.)) + 1.7*pleat);
      float grain = fract(sin(dot(floor(p*239.),vec2(12.9898,78.233)))*4141.45)-.5;
      vec3 n = normalize(normal+vec3(pleat,crease,grain*detail)*.118);
      vec3 eye = normalize(vViewPosition);
      float fresnel = pow(1.-min(1.,abs(dot(eye,n))),2.6);
      vec3 ray = reflect(-eye,n) * mat3(viewMatrix);
      float strip = 1. - smoothstep(.003,.054,abs(ray.x+.29*ray.z-.23));
      float shine = smoothstep(.28,.94,ray.y) * (.24+.75*strip);
      // Stress lines fan out from the two shoulders. The dotted seam
      // disappears before the dots become smaller than a pixel.
      float pleatA = p.x - .16 - .79*p.y + .011*crease;
      float pleatB = p.x - .84 + .46*p.y + .009*pleat;
      float line = exp(-211.*min(abs(pleatA),abs(pleatB)))*detail;
      float dots = step(.55,sin(713.*p.x)*sin(544.*p.y))*detail*gusset;
      float gloss = shine+.55*fresnel+.32*line+.19*dots;
      outgoingLight = vec3(.59,.58,.56)+vec3(.37,.39,.45)*(gloss+.05*grain);
      diffuseColor.a = min(.88, .268+.131*gusset+.176*rim+.195*hem+.413*gloss
        + .045*crease*pleat+.082*detail*grain);
      #include <opaque_fragment>
    `,
      );
  };
  return material;
}

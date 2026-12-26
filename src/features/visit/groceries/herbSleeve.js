import * as THREE from 'three';
import { surface } from '../christmas/geometry.js';
import { tau } from '../model.js';

// Open florist-style sleeve. The two ends of the flattened sheet spring
// out above the leaves, while the foot fits inside the perforated cup.
export function herbSleeve(phase) {
  const mesh = surface(8, 56, (u, v) => {
    const a = tau * u, fold = a + .17 * Math.sin(3 * v + phase);
    const ears = Math.abs(Math.cos(fold)) ** 5;
    const pinch = Math.sin(5 * a + phase - v * 4) * .0021 + Math.cos(9 * a + 2 * v) * .0018;
    const crease = Math.sin(16 * a + v * 9 + phase) * .00091 + Math.sin(21 * a - 11 * v) * .00056;
    const r = .029 + .034 * v + (pinch + crease) * (.41 + .59 * v) + .002 * ears * v;
    const edge = .042 * ears + .005 * Math.sin(a * 3 + phase) + .006 * Math.sin(a * 5) - .022;
    return [Math.sin(a) * r, v * .19 + v ** 3 * edge, Math.cos(a) * r];
  });
  mesh.name = 'Fourreau transparent';
  return mesh;
}

export function cellophane(m) {
  const film = m.material({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true,
    roughness: .18, toneMapped: false,
  });
  film.userData.stockOrder = 1;
  film.onBeforeCompile = (shader) => {
    const fields = 'varying vec2 wrapUV;\n';
    shader.vertexShader = fields + shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nwrapUV = uv;');
    shader.fragmentShader = fields + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 uvFilm = wrapUV;
      vec2 px = max(fwidth(uvFilm), vec2(.00001));
      float detail = 1. - smoothstep(.004, .035, max(px.x, px.y));
      float a = 6.2831853 * uvFilm.x;
      float v = uvFilm.y;
      float ripple = sin(43. * a - 16. * v + .7 * sin(11. * a + 12. * v));
      float wrinkle = sin(28. * a + 23. * v + .8 * sin(14. * a - 8. * v));
      vec3 facet = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
      vec3 surfaceN = mix(normal, facet, .135);
      vec3 n = normalize(surfaceN * mat3(viewMatrix) +
        vec3(ripple, wrinkle, ripple * wrinkle) * (.004 + .013 * detail));
      vec3 dir = normalize(vViewPosition) * mat3(viewMatrix);
      vec3 ray = reflect(-dir, n);
      float grazing = pow(1. - min(1., abs(dot(dir, n))), 3.4);
      // Warm ceiling strips and the cooler refrigerated wall move in
      // reflection. Most of the sheet transmits the colour of the leaves.
      float track = abs(ray.x + .21 * ray.z - .23);
      float bar = abs(ray.z - .29 * ray.x + .32);
      float sky = smoothstep(-.72, .72, ray.y);
      float lamp = (1. - smoothstep(.012, .078, min(track, bar))) * sky;
      // Looking down into a sleeve, the light strip reflected on the
      // steel plate is stronger than the one reflected directly.
      float silver = abs(ray.x + .17 * ray.y + .14 * ray.z + .48);
      float streak = abs(ray.z - .28 * ray.x + .49);
      float plate = (1. - smoothstep(.001, .039, min(silver, streak))) * (1. - sky);
      float broad = 1. - smoothstep(.006, .165, min(silver, streak));
      float fridge = (1. - smoothstep(.006, .045, abs(ray.y - .07))) * smoothstep(.1, .9, -ray.z);
      float glint = smoothstep(.91, .998, dot(ray, vec3(-.445,.884,.143)));
      float lip = 1. - smoothstep(.001, .005 + px.y, 1. - v);
      float seal = 1. - smoothstep(.0006, .0024 + px.x, min(uvFilm.x, 1. - uvFilm.x));
      float stress = exp(-23. * abs(sin(5. * a + 6. * v + .06 * wrinkle))) * detail;
      // Sparse beads near the foot, fading before they become sub-pixel.
      vec2 grid = uvFilm * vec2(53., 32.);
      vec3 seed = fract(floor(grid).xyx * vec3(.1031, .1030, .0973));
      seed += dot(seed, seed.yzx + 33.33);
      vec3 drop = fract((seed.xxy + seed.yzz) * seed.zyx);
      vec2 q = fract(grid) - (.17 + .66 * drop.xy);
      float bead = (1. - smoothstep(.05, .125, length(q))) * step(.91, drop.z)
        * (1. - smoothstep(.58, .92, v)) * detail;
      float shine = .52 * lamp + .3 * fridge + .62 * glint + .36 * grazing + .54 * plate + .092 * broad;
      vec3 sheen = mix(vec3(.77, .92, 1.), vec3(1., .87, .66), .5 + .5 * ray.x);
      outgoingLight = mix(vec3(.044, .06, .051), sheen,
        min(1., .1 + .74 * sky + 1.78 * shine + .54 * lip + .34 * seal + .61 * stress));
      outgoingLight += vec3(.31, .45, .65) * fridge;
      outgoingLight = mix(outgoingLight, vec3(smoothstep(-.04, .05, q.y - .3 * q.x)), bead);
      diffuseColor.a = min(.89, .014 + .019 * sky + shine + .38 * lip + .15 * seal + .16 * stress + .46 * bead);
      #include <opaque_fragment>
    `);
  };
  return film;
}

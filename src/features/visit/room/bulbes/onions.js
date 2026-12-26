import * as THREE from 'three';
import { tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { crateShadows } from '../choux/shelter.js';

const { sin, cos, PI, max, min, abs } = Math;
const cache = new Map();

// Radius and height from the root plate to the folded neck. The same
// form (including the detached edges of the tunic) is used by the packer.
const profile = [
  [0, -0.831], [0.212, -0.865], [0.41, -0.858], [0.619, -0.78], [0.787, -0.642],
  [0.933, -0.431], [1, -0.174], [0.988, 0.093], [0.919, 0.345], [0.799, 0.564],
  [0.602, 0.744], [0.389, 0.865], [0.221, 0.92], [0.122, 0.967], [0.083, 1.043], [0, 1.06],
];

function build(add, far, red, variant) {
  const phase = variant * 1.851 + (red ? 0.42 : 2.34);
  const flat = [0.915, 1.05, 0.978, 0.932][variant];
  const neck = [0.014, 0.188, 0.072, 0.124][variant];
  const skin = (v) => (red ? 0.512 : 0.012) + 0.475 * v;
  function point(u, v, lift = 0) {
    const a = tau * u;
    const t = min(v * 15, 14.999999), i = Math.floor(t), mix = t - i;
    const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
    const r = r0 + (r1 - r0) * mix, h = y0 + (y1 - y0) * mix;
    const edge = max(0, h - 0.7);
    const crease = 0.032 * sin(3 * a + 1.4 * h + phase) + 0.018 * cos(5 * a - 0.98 * h)
      + 0.011 * sin(9 * a - 0.82 * h + phase) + 0.007 * sin(14 * a + phase);
    const width = r * (1 + crease - (variant - 1.5) * 0.044 * h + 0.31 * edge * cos(5 * a)) + lift;
    const y = (h + 0.51 * r * crease + 0.055 * r * h * sin(2 * a + phase)) * flat + neck * edge * edge * 4;
    const x = width * sin(a) + 0.078 * h * h * sin(phase) + edge * edge * 0.41;
    const z = width * cos(a) + 0.055 * h * cos(phase);
    return [x, y, z, u, skin(v), 1 + crease - 0.24 * abs(h) ** 6];
  }

  const levels = far ? [0, 2, 4, 6, 7, 9, 11, 13, 15] : profile.map((_, i) => i);
  add(null, far ? 14 : 36, levels.length - 1, (u, v) =>
    point(u, levels[Math.round(v * (levels.length - 1))] / 15), false, true);

  // The outer leaf lifts by a millimetre or two along an uneven split.
  // One edge is bedded into the bulb, the other has a thin sunlit lip.
  if (!far) for (let i = 0; i < 2 + variant % 2; i++) {
    const start = (i * 0.377 + 0.183 * variant) % 1;
    const bottom = 0.17 + 0.21 * (0.5 + 0.5 * cos(phase + i * 4));
    add(null, 4, 12, (u, v) => {
      const along = bottom + v * (0.731 - 0.061 * sin(phase + i) - bottom) + 0.018 * sin(i * 4.6 + 13 * u);
      const across = start + 0.009 * sin(4 * v + phase) + u * (0.044 + 0.008 * sin(v * 26 + i));
      const lift = (0.015 + 0.026 * u * u) * sin(PI * v) + 0.006 * cos(v * 23 + i) - 0.018 * (1 - u);
      const [x, y, z] = point(across, along, lift);
      return [x, y, z, across + 0.24, skin(along), 0.92 + 0.48 * u ** 7];
    });
  }

  // UVs beyond 2 mark straw fibres, coloured independently of the bulb.
  const tip = 0.914 * flat + 0.12 * neck;
  for (let i = 0; i < (far ? 2 : 7); i++) {
    const angle = phase + i * 2.4;
    const length = neck + 0.138 + 0.071 * sin(3.4 * i + phase);
    add(null, far ? 1 : 3, far ? 2 : 5, (u, v) => {
      const t = v * (1 - 0.17 * sin(i + 11 * u) ** 2);
      const a = angle + (1.17 - 0.82 * t) * (u - 0.5) + 0.54 * t;
      const r = 0.109 + 0.012 * sin(8 * u + i) - 0.135 * t + (0.156 + 0.12 * cos(i + phase)) * t ** 3;
      return [sin(a) * r + 0.07 * sin(phase) + t * 0.126, tip + length * t + 0.058 * sin(t * PI),
        cos(a) * r + 0.055 * cos(phase) + 0.107 * sin(phase) * t ** 2,
        2.2 + 0.046 * u, 0.172 + 0.249 * v, 0.32 + 0.53 * v + 0.12 * cos(i * 7.1)];
    });
  }

  const heel = -0.862 * flat, x0 = 0.057 * sin(phase), z0 = -0.047 * cos(phase);
  add(null, far ? 8 : 18, 3, (u, v) => {
    const a = tau * u, r = v * (0.182 + 0.015 * sin(6 * a + phase));
    return [x0 + r * sin(a), heel - 0.056 + 0.078 * v ** 4, z0 + r * cos(a),
      2.4 + 0.084 * r * sin(a), 0.19 + 0.121 * r * cos(a), 0.25 + 0.34 * v];
  }, false, true);
  if (far) return;
  for (let i = 0; i < 25; i++) {
    const a = 2.4 * i + phase, span = 0.114 + 0.089 * cos(1.6 * i + phase);
    add(null, 1, 4, (u, v) => {
      const r = 0.103 + 0.046 * sin(i * 1.72) + v * span;
      const bend = 0.079 * v * sin(i + 2.9 * v) + (u - 0.5) * (0.037 - 0.029 * v);
      return [x0 + r * sin(a) + bend * cos(a), heel - 0.015 - (0.133 + 0.047 * sin(i)) * v + 0.088 * v ** 3,
        z0 + r * cos(a) - bend * sin(a), 2.04 + 0.18 * u, 0.17 + 0.24 * v, 0.76 + 0.37 * cos(i) + 0.45 * v];
    });
  }
}

export function isLooseOnion(type) {
  return type === 'oignonRouge' || type === 'oignonJaune';
}

export function onion(type, index) {
  const variant = index % 4;
  const key = type + variant, red = type === 'oignonRouge';
  if (!cache.has(key)) {
    cache.set(key, shape(red ? 'Oignon rouge' : 'Oignon jaune',
      (add, far) => build(add, far, red, variant)));
  }
  return cache.get(key);
}

const redHues = [[0.32, 0.53, 0.77], [0.65, 0.65, 1.45], [1.04, 0.99, 1.7],
  [1.22, 1.44, 1.12], [0.76, 0.76, 1.62], [0.68, 1.05, 0.81]];
const goldHues = [[0.9, 0.69, 0.58], [1.04, 1.04, 0.89], [1.19, 1.5, 1.31], [0.74, 0.71, 0.82]];
export function onionTint(red, random) {
  const hues = red ? redHues : goldHues;
  return new THREE.Color(...hues[Math.floor(random() * hues.length)]).multiplyScalar(0.85 + 0.37 * random());
}

// Only the loose onions use this two-band texture. A separate program keeps
// the glossy netted produce and the garlic unchanged.
export function onionMaterials(stock, map) {
  map.wrapS = THREE.RepeatWrapping;
  const flesh = stock.material({
    map, bumpMap: map, bumpScale: 0.64, roughness: 0.87, vertexColors: true,
    side: THREE.DoubleSide, toneMapped: false,
  });
  flesh.customProgramCacheKey = () => 'bulbes-onion-tunic';
  flesh.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      float shift = fract(dot(instanceMatrix[3].xz,vec2(51.27,23.13)));
      vMapUv.x += shift;
      vBumpMapUv.x += shift;
    `).replace('#include <color_vertex>', `
      #include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        if (uv.x > 1.9) vColor.rgb = vColor.rgb * vec3(1.,1.14,1.47) / instanceColor;
      #endif
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      // Soften the join at the back of the cylindrical unwrap with
      // fibres from the middle of the same colour band.
      vec3 outer = texture2D(map, vMapUv).rgb;
      vec3 inner = texture2D(map, vMapUv + vec2(.5,0.)).rgb;
      float seam = smoothstep(.408,.499,abs(fract(vMapUv.x)-.5));
      vec3 albedo = mix(outer, inner, seam);
      if (vMapUv.y < .5) albedo = mix(albedo, vec3(.586,.281,.071), .19);
      diffuseColor.rgb *= albedo;
    `).replace('#include <opaque_fragment>', `
      // Broad, weak sheen grazing the dry tunic. Small differences in
      // the pulled fibres break up the reflection instead of a point glint.
      float glancing = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
      float light = clamp(vColor.r, .0, 1.);
      outgoingLight = .084 * diffuseColor.rgb + .89 * reflectedLight.directDiffuse
        + .672 * reflectedLight.indirectDiffuse + .32 * totalSpecular
        + vec3(1.,.814,.661) * (.023 * glancing * glancing) * light;
      #include <opaque_fragment>
    `);
  };
  return { flesh, shade: crateShadows(stock, flesh, {
    textureName: 'bulbes-onions-contact', columns: 3, rows: 1, width: 112, depth: 160, density: 235,
  }) };
}

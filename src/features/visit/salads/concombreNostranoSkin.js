import * as THREE from 'three';
import { randomSource, tau } from '../model.js';

export const fruitLength = 0.20;
export const fruitRadius = 0.024;
export const rindV = (t) => 0.04 + 0.96 * t;

const width = 512, height = 512;
const circumference = tau * fruitRadius;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

export function rindFeatures() {
  const random = randomSource(61376);
  const features = [];
  while (features.length < 32) {
    const u = random(), t = 0.103 + 0.791 * random();
    if (features.some((bump) => {
      const around = Math.abs(bump.u - u);
      return Math.hypot(Math.min(around, 1 - around) * circumference, (bump.t - t) * fruitLength) < 0.0075;
    })) continue;
    features.push({ u, t, radius: 0.0012 + 0.00098 * random(), height: 0.00043 + 0.00065 * random(),
      spine: random() < 0.43 ? 0.00030 + 0.00042 * random() : 0, slant: random() - 0.5 });
  }
  return features;
}

// Periodic across the circumference so the colours and relief join at the UV seam.
function noiseField(columns, rows, random) {
  const values = Float32Array.from({ length: columns * (rows + 1) }, random);
  return (u, t) => {
    const x = u * columns, y = t * rows;
    const col = Math.floor(x), row = Math.min(rows - 1, Math.floor(y));
    const next = (col + 1) % columns;
    const alongU = smoothstep(x - col, 0, 1), alongV = smoothstep(y - row, 0, 1);
    const start = row * columns;
    return lerp(lerp(values[start + col], values[start + next], alongU),
      lerp(values[start + columns + col], values[start + columns + next], alongU), alongV);
  };
}

function texture(data, colorSpace = THREE.NoColorSpace) {
  const map = new THREE.DataTexture(data, width, height);
  map.colorSpace = colorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

function colourTubercles(colours, features) {
  const tipColour = [137, 149, 108];
  for (const bump of features) {
    const x = bump.u * width, y = rindV(bump.t) * height;
    const rx = 1.32 * bump.radius * width / circumference;
    const ry = 1.32 * bump.radius * height * (rindV(1) - rindV(0)) / fruitLength;
    for (let j = Math.floor(y - ry); j <= Math.ceil(y + ry); j++) {
      for (let i = Math.floor(x - rx); i <= Math.ceil(x + rx); i++) {
        const distance = Math.hypot((i + 0.5 - x) / rx, (j + 0.5 - y) / ry);
        if (distance > 1) continue;
        const edge = 1 - 0.14 * Math.exp(-((distance - 0.62) ** 2) / 0.028) * (1 - distance);
        const top = (bump.spine ? 0.57 : 0.28) * Math.exp(-(distance ** 2) / 0.10);
        const pixel = (j * width + (i + width) % width) * 4;
        for (let c = 0; c < 3; c++) colours[pixel + c] = lerp(colours[pixel + c] * edge, tipColour[c], top);
      }
    }
  }
}

export function makeRindMaps(features) {
  const random = randomSource(79034);
  const mottling = noiseField(8, 8, random);
  const bloom = noiseField(11, 10, random);
  const cells = noiseField(32, 43, random);
  const pores = noiseField(117, 163, random);
  const colours = new Uint8ClampedArray(width * height * 4);
  const heights = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const t = clamp((v - rindV(0)) / (1 - rindV(0)), 0, 1);
    const collar = (1 - smoothstep(t, 0.001, 0.21)) + 0.12 * smoothstep(t, 0.80, 0.997);
    const middle = Math.sin(Math.PI * t) ** 0.45;
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width, p = y * width + x;
      const broad = mottling(u, t), patches = bloom(u, t), cell = cells(u, t), pore = pores(u, t);
      const grain = random() - 0.5;
      const waviness = Math.sin(tau * u + 5 * t) + 0.82 * Math.sin(3 * tau * u - 11 * t);
      const flute = Math.max(0, Math.cos(tau * 6 * u + waviness + 2.8 * patches)) ** 3;
      const streak = flute * collar * (0.27 + 0.60 * broad + 0.24 * cell);
      const wax = middle * (0.10 + 0.53 * smoothstep(0.66 * patches + 0.34 * broad, 0.38, 0.76));
      const tone = clamp(0.42 + 0.82 * (broad - 0.5) + 0.31 * (cell - 0.5), 0.04, 0.91);
      const speck = 12 * (pore - 0.5) + 4 * grain;
      let red = lerp(lerp(31, 75, tone), 100, wax) + 41 * streak + speck;
      let green = lerp(lerp(48, 97, tone), 119, wax) + 36 * streak + speck;
      let blue = lerp(lerp(27, 58, tone), 101, wax) + 9 * streak + speck;
      if (v < rindV(0)) {
        const dry = 1 - smoothstep(v, 0.011, 0.036);
        red = lerp(red, 128 + 12 * cell, dry);
        green = lerp(green, 123 + 12 * cell, dry);
        blue = lerp(blue, 81 + 9 * cell, dry);
      }
      const blossom = smoothstep(t + 0.0018 * (broad - 0.5), 0.994, 0.9995) * (0.53 + 0.47 * pore);
      const pixel = p * 4;
      colours[pixel] = lerp(red, 147 + speck, blossom);
      colours[pixel + 1] = lerp(green, 140 + speck, blossom);
      colours[pixel + 2] = lerp(blue, 91 + speck, blossom);
      colours[pixel + 3] = 255;
      heights[p] = 0.00037 * patches + 0.00017 * cell + 0.00011 * pore + 0.000035 * grain + 0.00017 * streak;
    }
  }
  colourTubercles(colours, features);

  const normals = new Uint8Array(colours.length);
  const across = width / (2 * circumference), along = height * (1 - rindV(0)) / (2 * fruitLength);
  for (let y = 0; y < height; y++) {
    const before = Math.max(0, y - 1) * width, after = Math.min(height - 1, y + 1) * width;
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const dx = (heights[row + (x + width - 1) % width] - heights[row + (x + 1) % width]) * across;
      const dy = (heights[before + x] - heights[after + x]) * along;
      const scale = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      const pixel = (row + x) * 4;
      normals[pixel] = 128 + dx * scale;
      normals[pixel + 1] = 128 + dy * scale;
      normals[pixel + 2] = 128 + scale;
      normals[pixel + 3] = 255;
    }
  }
  return { map: texture(new Uint8Array(colours.buffer), THREE.SRGBColorSpace), normalMap: texture(normals) };
}

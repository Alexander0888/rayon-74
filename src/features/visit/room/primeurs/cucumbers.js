import * as THREE from 'three';
import { tau } from '../../model.js';
import { makeRindMaps, rindFeatures } from '../../salads/concombreNostranoSkin.js';
import { bed, footprint } from './bed.js';
import { patchwork, putHarvest } from './mesh.js';

const { clamp, lerp } = THREE.MathUtils;
const { sin, cos, PI } = Math;
const rings = [
  [0, 0],
  [0.007, 0.37],
  [0.019, 0.584],
  [0.043, 0.791],
  [0.078, 0.939],
  [0.14, 0.99],
  [0.201, 1],
  [0.295, 1],
  [0.405, 1],
  [0.526, 1],
  [0.624, 1],
  [0.736, 1],
  [0.84, 0.998],
  [0.92, 0.981],
  [0.956, 0.894],
  [0.983, 0.69],
  [0.995, 0.406],
  [1, 0],
];

const cases = {
  'swiss-cucumber': { name: 'Concombres Nostrano', cols: 6, rows: 2, radius: 0.0247, length: 0.243, angle: 0.421 },
  'bio-cucumber': { name: 'Concombres BIO', cols: 6, rows: 2, radius: 0.0236, length: 0.258, angle: 0.247 },
  cucumber: { name: 'Concombres', cols: 1, rows: 10, radius: 0.0241, length: 0.314, angle: 0.092 },
};

function sectioned(random, spec) {
  const radius = spec.radius * (0.918 + random() * 0.126);
  const length = spec.length * (0.922 + random() * 0.101);
  const bend = (random() - 0.5) * 0.022,
    taper = random() * 0.158,
    phase = random() * tau;
  const sections = rings.map(([t, r]) => ({
    t,
    d: length * (t - 0.5),
    offset: bend * sin(t * PI),
    rise: 0.0021 * sin(phase + t * tau),
    r: r * radius * (1 + 0.026 * cos(13 * t + phase) - taper * t),
  }));
  return { sections, phase, length };
}

export function cucumberPile(random, type) {
  const spec = cases[type],
    tray = bed(),
    items = [],
    crosswise = type === 'cucumber';
  const { rows, cols } = spec;
  for (let level = 0; level < 3; level++) {
    const nx = cols - Number(level === 1 && !crosswise);
    const nz = rows - Number(level === 1 && crosswise);
    for (let i = 0; i < nz; i++)
      for (let j = 0; j < nx; j++) {
        const fruit = sectioned(random, spec);
        let best;
        for (let k = 0; k < 9; k++) {
          const angle = (crosswise ? PI / 2 : 0) + (random() < 0.5 ? PI : 0) + (random() - 0.5) * spec.angle;
          const { dx, dz, left, right, back, front } = footprint(fruit.sections, angle);
          const spacing = level ? 0.053 : 0.014;
          const x = clamp((j + 0.5 - nx / 2) * 0.058 + spacing * (random() - 0.5), left, right);
          const z = clamp((i + 0.5 - nz / 2) * (crosswise ? 0.054 : 0.252) + spacing * (random() - 0.5), back, front);
          const pose = tray.fit(fruit.sections, { x, z, dx, dz }, 0.16);
          if (pose.top > 0.178 || (z - back < 0.038 && (x < 0.036 || crosswise) && pose.top > 0.129)) continue;
          const score = pose.y + 0.14 * pose.top + random() * 0.012;
          if (!best || score < best.score) best = { ...pose, score };
        }
        if (!best) continue;
        tray.add(fruit.sections, best);
        items.push({ ...fruit, ...best, level });
      }
  }
  return items;
}

function rind(stock, swiss) {
  if (swiss) {
    const { map, normalMap } = makeRindMaps(rindFeatures());
    Object.assign(stock.textures, { concombreNostrano: map, concombreNostranoNormal: normalMap });
    return stock.material({ map, normalMap, vertexColors: true, roughness: 0.581 });
  }
  const map = stock.textures['salad-cucumber-skin'],
    detail = stock.textures['salad-cucumber-relief'];
  map.wrapS = detail.wrapS = THREE.RepeatWrapping;
  detail.colorSpace = THREE.NoColorSpace;
  return stock.material(
    {
      map,
      vertexColors: true,
      bumpMap: detail,
      bumpScale: 0.0012,
      roughnessMap: detail,
      roughness: 0.48,
      clearcoat: 0.18,
      clearcoatRoughness: 0.38,
    },
    true,
  );
}

export function cucumberCrate(model, stock, random, type, assets) {
  const skin = patchwork(cases[type].name);
  const swiss = type === 'swiss-cucumber',
    organic = type === 'bio-cucumber';
  const labels = organic && patchwork('Bandelettes BIO');
  const color = new THREE.Color(),
    ivory = new THREE.Color(0xffffff);
  const label = assets.stickers.get('bio-cucumber').attributes.uv;
  for (const fruit of cucumberPile(random, type)) {
    const { x, y, z, dx, dz, sections, slope, phase, level } = fruit;
    const light = 0.78 + 0.48 * random();
    const tone = new THREE.Color(swiss ? 0xe3fae8 : organic ? 0xfff5be : 0xd5e1b0);
    function sample(a, d, offset, rise, r) {
      const rib = cos(7 * a + phase + d * 8) * 0.017 + 0.015 * sin(3 * a + phase - d * 11);
      const lateral = offset + r * (1 + rib) * cos(a);
      return [x + d * dx + lateral * dz, y + d * slope + rise + r * (1 + rib) * sin(a), z + d * dz - lateral * dx];
    }
    skin.grid(
      18,
      sections.length - 1,
      (u, v, i, j) => {
        const { t, d, offset, rise, r } = sections[j],
          a = tau * u;
        const ridge = cos(7 * a + phase + d * 8);
        color.copy(tone).multiplyScalar(light * (0.939 + 0.166 * ridge + 0.114 * sin(a)));
        if (organic) color.r *= 1.32 + 0.21 * ridge;
        if (!j || j === sections.length - 1) color.setRGB(2.42, 1.36, 0.75);
        return [...sample(a, d, offset, rise, r), color, u + phase / tau, t];
      },
      { closed: true, step: 3 },
    );
    if (!organic || !level || random() < 0.372) continue;
    // Sample the same curved surface as the skin to keep the band attached.
    const roll = (random() - 0.5) * 1.376,
      start = random() < 0.5 ? 6 : 9;
    labels.grid(12, 4, (u, v) => {
      const a = PI * 0.5 + roll + (u - 0.5) * 1.83;
      const lo = sections[start],
        hi = sections[start + 1];
      const at = (key) => lerp(lo[key], hi[key], v);
      return [
        ...sample(a, at('d'), at('offset'), at('rise'), at('r') + 0.00055),
        ivory,
        lerp(label.getX(0), label.getX(1), u),
        lerp(label.getY(2), label.getY(0), v),
      ];
    });
  }
  putHarvest(model, [skin, rind(stock, swiss)]);
  if (labels) model.put(labels.finish(), assets.print, [0, 0, 0]);
}

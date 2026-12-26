import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { crateSize } from '../carrot/layout.js';
import { tau } from '../model.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const shapes = [
  { bend: 0.42, lift: 0.09, stem: 0.18, flower: 0.29, taper: 0.18, phase: 0.8 },
  { bend: -0.23, lift: 0.12, stem: 0.22, flower: 0.26, taper: 0.08, phase: 2.9 },
  { bend: 0.09, lift: -0.16, stem: 0.15, flower: 0.32, taper: 0.21, phase: 5.2 },
];
const greens = [0x2b5118, 0x3b6a1f, 0x4d7821, 0x618622, 0x73962d].map((hex) => new THREE.Color(hex));

function centerline(shape, t) {
  const curve = Math.sin(Math.PI * t);
  return [shape.bend * curve * (0.77 + 0.46 * t), shape.lift * curve * Math.sin(2.8 * t + 0.71), t - 0.5];
}

function profile(shape, t) {
  const stem = Math.min(1, t / shape.stem);
  const flower = Math.min(1, (1 - t) / shape.flower);
  const shoulders = Math.sqrt(stem * (2 - stem) * flower * (2 - flower));
  return shoulders * (1.025 - shape.taper * t + 0.045 * Math.sin(Math.PI * t));
}

const rings = 18, sides = 20;
function cucumber(shape) {
  const lengthUV = (v) => (1 - Math.cos(Math.PI * v)) / 2;
  const geometry = surface(rings, sides, (u, v) => {
    const t = lengthUV(v), angle = tau * u, a = angle + shape.phase;
    const [x, y, z] = centerline(shape, t);
    const scallop = 0.028 * Math.cos(7 * a + 1.4 * Math.sin(t * 4.6)) + 0.019 * Math.sin(3 * a - 2.1 * t);
    const undulation = 0.017 * Math.sin(tau * t + 2 * a) + 0.010 * Math.cos(18 * t + 5 * a);
    const r = profile(shape, t) * (1 + scallop + undulation);
    return [x + Math.cos(angle) * r, y + Math.sin(angle) * r * 0.973, z];
  });

  const { normal, uv } = geometry.attributes;
  const colors = new Float32Array(uv.count * 3);
  const seam = new THREE.Vector3(), other = new THREE.Vector3();
  for (let i = 0; i < uv.count; i++) {
    const t = lengthUV(uv.getY(i));
    const angle = uv.getX(i) * tau;
    const gold = smoothstep(t + 0.035 * Math.sin(5 * angle + shape.phase), 0.54, 1);
    const scar = 1 - smoothstep(t, 0.002, 0.032);
    const stripe = 0.032 * Math.cos(4 * angle + shape.phase + t * 2) * Math.sin(Math.PI * t);
    colors.set([0.92 + 0.41 * gold + 0.29 * scar + stripe,
      0.98 + 0.16 * gold - 0.24 * scar + stripe, 0.89 - 0.21 * gold + 0.18 * scar + stripe], i * 3);
    uv.setY(i, t);
  }
  for (let ring = 0; ring <= rings; ring++) {
    const first = ring * (sides + 1), last = first + sides;
    if (ring === 0 || ring === rings) {
      for (let i = first; i <= last; i++) normal.setXYZ(i, 0, 0, ring === 0 ? -1 : 1);
    } else {
      seam.fromBufferAttribute(normal, first).add(other.fromBufferAttribute(normal, last)).normalize();
      normal.setXYZ(first, seam.x, seam.y, seam.z);
      normal.setXYZ(last, seam.x, seam.y, seam.z);
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.name = 'Mini-concombre · peau';
  return geometry;
}

function grainField(random, columns, rows) {
  const values = Float32Array.from({ length: columns * (rows + 1) }, () => random() - 0.5);
  const fade = (t) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = (u - Math.floor(u)) * columns;
    const y = v * rows;
    const col = Math.floor(x), row = Math.floor(y);
    const next = (col + 1) % columns;
    const s = fade(x - col), t = fade(y - row);
    return lerp(lerp(values[row * columns + col], values[row * columns + next], s),
      lerp(values[(row + 1) * columns + col], values[(row + 1) * columns + next], s), t);
  };
}

function skinMaps(anisotropy) {
  const random = randomFrom(745418);
  const warp = grainField(random, 12, 9);
  const stripes = grainField(random, 17, 7);
  const tissue = grainField(random, 38, 27);
  const fibers = grainField(random, 126, 16);
  const striae = grainField(random, 91, 38);
  const speckles = grainField(random, 143, 181);
  const size = 256;
  const color = new Uint8ClampedArray(size * size * 4);
  const surface = new Uint8ClampedArray(color.length);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / size, v = (y + 0.5) / size;
    const w = u + 0.024 * warp(u, v);
    const stripe = stripes(w, v), mottle = tissue(w, v), ridge = striae(w, v), fiber = fibers(w, v);
    const fleck = smoothstep(speckles(u, v), 0.25, 0.48);
    const grain = random() - 0.5;
    const shade = 55 * stripe + 29 * mottle + 24 * ridge + 25 * fiber + 9 * grain + 25 * fleck;
    const i = (y * size + x) * 4;
    color.set([221 + shade + 20 * mottle, 237 + shade, 216 + shade - 16 * stripe, 255], i);
    // Bump and roughness read the red and green channels of the same linear texture.
    surface.set([128 + 49 * stripe + 42 * mottle + 68 * ridge + 76 * fiber + 34 * fleck + 11 * grain,
      224 - 25 * stripe - 62 * mottle + 16 * ridge - 33 * fiber + 11 * fleck, 0, 255], i);
  }
  return [color, surface].map((pixels, i) => {
    const texture = new THREE.DataTexture(new Uint8Array(pixels.buffer), size, size);
    texture.colorSpace = i === 0 ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = anisotropy;
    texture.needsUpdate = true;
    return texture;
  });
}

function driedFlower() {
  const random = randomFrom(8609);
  const base = new THREE.Color(0xa47734), edge = new THREE.Color(0xe6cc98), tint = new THREE.Color();
  const petals = Array.from({ length: 5 }, (_, index) => {
    const angle = index * tau / 5 + (random() - 0.5) * 0.94;
    const spread = 0.0039 + random() * 0.0062;
    const reach = 0.0042 + random() * 0.0050;
    const curl = (random() - 0.5) * 2.8;
    return surface(8, 3, (u, v) => {
      const side = 2 * u - 1;
      const a = angle + curl * v * v;
      const width = (0.00041 + 0.00160 * Math.sin(Math.PI * v)) * (1 - 0.92 * v);
      const radial = 0.00078 + spread * v ** 1.37;
      const ripple = Math.sin(41 * v + 3 * side) * 0.00027 * v;
      return [radial * Math.cos(a) - Math.sin(a) * side * width,
        radial * Math.sin(a) + Math.cos(a) * side * width,
        reach * Math.sin(2.14 * v) - 0.0024 * v ** 3 + 0.00082 * side ** 2 * v + ripple];
    });
  });
  const throat = surface(4, 9, (u, v) => {
    const a = tau * u, radius = (0.0012 + 0.0012 * Math.sin(Math.PI * v)) * (1 + 0.15 * Math.cos(5 * a));
    return [radius * Math.cos(a), radius * Math.sin(a), 0.0039 * v];
  });
  const parts = [throat, ...petals];
  for (const geometry of parts) {
    const { uv } = geometry.attributes;
    const colors = new Float32Array(uv.count * 3);
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      tint.copy(base).lerp(edge, clamp(0.22 + 0.67 * v + 0.19 * Math.cos(u * tau), 0, 1));
      tint.toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  geometry.name = 'Mini-concombre · fleur sèche';
  return geometry;
}

const stations = [0.145, 0.26, 0.38, 0.50, 0.62, 0.74, 0.855];
const floor = 0.027;
const halfWidth = crateSize.width / 2 - 0.023;
const halfDepth = crateSize.depth / 2 - 0.024;

function collisionSpheres(shape, radius, length) {
  return stations.map((t) => {
    const center = new THREE.Vector3(...centerline(shape, t)).multiply(new THREE.Vector3(radius, radius, length));
    return { center, r: Math.min(radius * profile(shape, t) * 0.98, length * Math.min(t, 1 - t)) };
  });
}

function dropHeight(spheres, bounds, x, z, pile) {
  let y = floor - bounds.min.y;
  for (const below of pile) {
    if (below.y + below.bounds.max.y < y + bounds.min.y ||
      x + bounds.min.x > below.x + below.bounds.max.x || x + bounds.max.x < below.x + below.bounds.min.x ||
      z + bounds.min.z > below.z + below.bounds.max.z || z + bounds.max.z < below.z + below.bounds.min.z) continue;
    for (const a of spheres) for (const b of below.spheres) {
      const dx = x + a.center.x - below.x - b.center.x;
      const dz = z + a.center.z - below.z - b.center.z;
      const vertical = (a.r + b.r) ** 2 - dx * dx - dz * dz;
      if (vertical > 0) y = Math.max(y, below.y + b.center.y - a.center.y + Math.sqrt(vertical));
    }
  }
  return y;
}

function settlePile(random, lengthwise) {
  const pile = [];
  const extent = new THREE.Vector3();
  // Drop each fruit into a low pocket on the floor or the previously placed fruit.
  for (let i = 0; i < 106; i++) {
    const variant = Math.floor(random() * shapes.length);
    const size = 0.87 + 0.26 * random();
    const length = (0.100 + 0.023 * random()) * size;
    const radius = (0.0151 + 0.0035 * random()) * size;
    const body = collisionSpheres(shapes[variant], radius, length);
    let best;
    for (let attempt = 0; attempt < 48; attempt++) {
      const pitch = (random() - 0.5) * (i < 27 ? 0.37 : 1.02);
      const yaw = lengthwise ? (i % 2) * Math.PI + (random() - .5) * 1.16 : random() * tau;
      const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
        pitch, yaw, random() * tau, 'YXZ',
      ));
      const bounds = new THREE.Box3();
      const spheres = body.map(({ center, r }) => {
        const rotated = center.clone().applyQuaternion(rotation);
        bounds.expandByPoint(extent.copy(rotated).addScalar(r));
        bounds.expandByPoint(extent.copy(rotated).addScalar(-r));
        return { center: rotated, r };
      });
      const x = lerp(-halfWidth - bounds.min.x, halfWidth - bounds.max.x, random());
      const z = lerp(-halfDepth - bounds.min.z, halfDepth - bounds.max.z, random());
      const y = dropHeight(spheres, bounds, x, z, pile) + (lengthwise ? .00062 : 0);
      const top = y + bounds.max.y;
      const mound = Math.max(0, 1 - 0.82 * (x / halfWidth) ** 2 - 0.68 * (z / halfDepth) ** 2);
      const score = top - 0.025 * mound + 0.017 * random();
      if (top <= crateSize.height + 0.016 + 0.025 * mound && (!best || score < best.score)) {
        best = { radius, length, variant, x, y, z, spheres, bounds, rotation, score };
      }
    }
    if (best) pile.push(best);
  }
  return pile;
}

// Bake a small shadow at the nearest contact on each end of a fruit.
function contacts(fruit, pile) {
  const reach = 0.006;
  const gaps = [reach, reach];
  const ends = [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)];
  const inverse = fruit.rotation.clone().invert();
  const direction = new THREE.Vector3(), local = new THREE.Vector3();
  const scale = new THREE.Vector3(fruit.radius, fruit.radius, fruit.length);
  for (const other of pile) {
    if (fruit === other) continue;
    const dx = other.x - fruit.x, dy = other.y - fruit.y, dz = other.z - fruit.z;
    if (Math.abs(dx) > 0.145 || Math.abs(dy) > 0.100 || Math.abs(dz) > 0.145) continue;
    for (const a of fruit.spheres) for (const b of other.spheres) {
      direction.subVectors(b.center, a.center).add(local.set(dx, dy, dz));
      const distance = direction.length();
      const gap = distance - a.r - b.r;
      if (gap >= reach || distance === 0) continue;
      local.copy(a.center).addScaledVector(direction, a.r / distance).applyQuaternion(inverse).divide(scale);
      const end = Number(local.z > 0);
      if (gap < gaps[end]) {
        gaps[end] = gap;
        ends[end].set(local.x, local.y, local.z, 0.53 * (1 - smoothstep(gap, 0, reach)));
      }
    }
  }
  return ends;
}

function addContactShade(shader) {
  shader.vertexShader = `
    attribute vec4 contactA;
    attribute vec4 contactB;

    float contactShade(vec4 contact) {
      vec3 offset = (position - contact.xyz) * vec3(1.0, 1.0, 6.6);
      return contact.w * (1.0 - smoothstep(0.02, 0.92, dot(offset, offset)));
    }
  ` + shader.vertexShader.replace('#include <color_vertex>', `
    #include <color_vertex>
    vColor.rgb *= 1.0 - max(contactShade(contactA), contactShade(contactB));
  `);
}

export function fillMiniCucumberCrate(model, m, random, { lengthwise = false, reduce } = {}) {
  const [map, detail] = skinMaps(m.textures['salad-produce-skins'].anisotropy);
  m.textures['mini-cucumber-color'] = map;
  m.textures['mini-cucumber-detail'] = detail;
  const skin = m.material({ map, vertexColors: true, bumpMap: detail, bumpScale: 0.00048,
    roughnessMap: detail, roughness: 0.45, clearcoat: 0.19, clearcoatRoughness: 0.37 }, true);
  skin.onBeforeCompile = addContactShade;
  const flower = m.material({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.84 });
  const meshes = shapes.map(cucumber), petals = driedFlower();
  const patches = shapes.map(() => [[], []]);
  const pile = settlePile(random, lengthwise);
  const tint = new THREE.Color();

  for (const fruit of pile) {
    const { radius, length, variant, x, y, z, rotation } = fruit;
    const item = model.child([x, y, z], rotation);
    const hue = random() ** 1.12 * (greens.length - 1), low = Math.floor(hue);
    const shade = lerp(0.43, 1, smoothstep(y, 0.043, 0.115));
    tint.copy(greens[low]).lerp(greens[low + 1], hue - low).multiplyScalar(shade);
    const [a, b] = contacts(fruit, pile);
    patches[variant][0].push(...a.toArray());
    patches[variant][1].push(...b.toArray());
    item.put(meshes[variant], skin, [0, 0, 0], [radius, radius, length], [0, 0, 0], tint.getHex());
    if (random() < 0.57) {
      const size = 0.56 + 0.58 * random();
      item.put(petals, flower, [0, 0, length / 2 - 0.0017], [size, size, size], [0, 0, random() * tau],
        tint.setScalar(lerp(0.65, 1, shade)).getHex());
    }
  }
  meshes.forEach((mesh, index) => {
    const [a, b] = patches[index];
    mesh.setAttribute('contactA', new THREE.InstancedBufferAttribute(new Float32Array(a), 4));
    mesh.setAttribute('contactB', new THREE.InstancedBufferAttribute(new Float32Array(b), 4));
    reduce?.(mesh, [[sides, rings]]);
  });
}

import * as THREE from 'three';
import { surface } from '../christmas/geometry.js';
import { tau } from '../model.js';

const bodyLength = 0.331;
const stemLength = 0.013;
const floorY = 0.0265;
const contactSections = [0.21, 0.33, 0.45, 0.57, 0.69, 0.81];
const skinTints = [0xf5f6e9, 0xe9f4e5, 0xf8f6ef, 0xedf1e8, 0xf3f3df];
const { lerp, smoothstep } = THREE.MathUtils;

function spine(t, { bow, phase }) {
  const arc = Math.sin(Math.PI * t);
  return [bodyLength * (t - 0.5), 0.0032 * arc * Math.sin(phase + t * 1.4),
    bow * arc + 0.0021 * Math.sin(t * tau) * Math.cos(phase)];
}

function roundEnd(t, depth) {
  return Math.sqrt(1 - Math.max(0, 1 - t / depth) ** 2);
}

function skinRadius(t, { phase }) {
  // The blossom end is fuller, and the shoulders narrow slowly toward the stem.
  const bulk = 0.90 + 0.15 * Math.sin(Math.PI * t) - 0.11 * t
    + 0.023 * Math.sin(t * 13 + phase);
  return 0.0325 * bulk * roundEnd(t, 0.155) * roundEnd(1 - t, 0.205);
}

function smoothNormals(geometry, rows, sides, caps) {
  const normals = geometry.attributes.normal;
  const sum = new THREE.Vector3(), next = new THREE.Vector3();
  for (let row = 0; row <= rows; row++) {
    const first = row * (sides + 1);
    const last = first + sides;
    if (caps.includes(row)) {
      sum.set(0, 0, 0);
      for (let i = first; i <= last; i++) sum.add(next.fromBufferAttribute(normals, i));
      sum.normalize();
      for (let i = first; i <= last; i++) normals.setXYZ(i, sum.x, sum.y, sum.z);
    } else {
      sum.fromBufferAttribute(normals, first).add(next.fromBufferAttribute(normals, last)).normalize();
      normals.setXYZ(first, sum.x, sum.y, sum.z);
      normals.setXYZ(last, sum.x, sum.y, sum.z);
    }
  }
}

function makeSkin(form) {
  const rows = 36, sides = 28;
  // Put extra rings around the rounded ends while keeping the texture linear along the fruit.
  const progress = (v) => (1 - Math.cos(v * Math.PI)) / 2;
  const geometry = surface(rows, sides, (u, v) => {
    const t = progress(v), angle = tau * (u - 0.5);
    const [x, y, z] = spine(t, form);
    const twist = angle + 0.048 * Math.sin(t * 8 + form.phase) + 0.024 * Math.sin(t * 19 + angle * 2);
    const ribs = (0.028 + 0.010 * Math.sin(t * 12 - angle * 2)) * Math.cos(twist * 7 + form.phase)
      + 0.017 * Math.sin(angle * 11 - t * 11 + form.phase)
      + 0.021 * Math.cos(angle * 3 + t * 5);
    const width = skinRadius(t, form) * (1 + ribs);
    return [x, y + width * Math.cos(angle), z + 0.975 * width * Math.sin(angle)];
  });
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, progress(uv.getY(i)));
  smoothNormals(geometry, rows, sides, [0, rows]);
  geometry.name = 'Concombre · peau';
  return geometry;
}

function makeStem() {
  const rows = 8, sides = 10;
  const stem = surface(rows, sides, (u, v) => {
    const angle = tau * u;
    const radius = (lerp(0.0031, 0.0015, v) + 0.00035 * Math.cos(angle * 5 + v))
      * roundEnd(1 - v, 0.12);
    return [bodyLength / 2 - 0.0017 + stemLength * v + 0.0006 * Math.sin(angle) * v * radius / 0.0031,
      0.0053 * v ** 1.4 + radius * Math.cos(angle),
      0.0027 * Math.sin(v * 2.2) + radius * Math.sin(angle)];
  });
  smoothNormals(stem, rows, sides, [rows]);
  const { uv } = stem.attributes, colors = [];
  const green = new THREE.Color(0x647a35), pale = new THREE.Color(0xa0a361), color = new THREE.Color();
  for (let i = 0; i < uv.count; i++) {
    const v = uv.getY(i);
    const fibres = Math.cos(tau * uv.getX(i) * 5 + v) * 0.13;
    colors.push(...color.copy(green).lerp(pale, smoothstep(v, 0.70, 1))
      .multiplyScalar(0.79 + 0.21 * v + fibres).toArray());
  }
  stem.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  stem.name = 'Concombre · pédoncule';
  return stem;
}

function cucumberPlacement(form, stem, random, upper = false) {
  const reversed = random() < 0.5;
  const yaw = (reversed ? Math.PI : 0) + (random() - 0.5) * (upper ? 0.13 : 0.076);
  const rotation = [random() * tau, yaw, (random() - 0.5) * (upper ? 0.034 : 0.020), 'YZX'];
  const scale = [0.965 + random() * 0.064, 0.905 + random() * 0.135, 0.90 + random() * 0.145];
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(...scale));
  const bounds = new THREE.Box3(), point = new THREE.Vector3();
  for (const geometry of [form.geometry, stem]) {
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      bounds.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(matrix));
    }
  }
  const sections = contactSections.map((progress) => {
    const t = reversed ? 1 - progress : progress;
    const { y, z } = point.set(...spine(t, form)).applyMatrix4(matrix);
    return { y, z, radius: skinRadius(t, form) * Math.sqrt(scale[1] * scale[2]) };
  });
  const x = -(bounds.min.x + bounds.max.x) / 2 + (random() - 0.5) * 0.006;
  const tint = skinTints[Math.floor(random() * skinTints.length)];
  return { form, x, bounds, rotation, scale, sections, tint };
}

function supportedHeight(cucumber, neighbours) {
  // Match the cross-sections along both fruit, including the bow and the stagger between rows.
  return Math.max(...neighbours.flatMap((lower) => lower.sections.map((section, i) => {
    const upper = cucumber.sections[i];
    const distance = cucumber.z + upper.z - lower.z - section.z;
    const radii = upper.radius + section.radius;
    return lower.y + section.y - upper.y + Math.sqrt(Math.max(0, radii ** 2 - distance ** 2));
  })));
}

export function fillCucumberCrate(model, m, random) {
  const map = m.textures['salad-cucumber-skin'];
  const relief = m.textures['salad-cucumber-relief'];
  map.wrapS = relief.wrapS = THREE.RepeatWrapping;
  relief.colorSpace = THREE.NoColorSpace;
  // The colour map uses the reference skin. The relief stores height in red and roughness in green.
  const skin = m.material({ map, bumpMap: relief, bumpScale: 0.0017, roughnessMap: relief,
    roughness: 0.63, ior: 1.44, clearcoat: 0.22, clearcoatRoughness: 0.36 }, true);
  const stalk = m.material({ vertexColors: true, roughness: 0.66 });
  const forms = [{ bow: 0.0058, phase: 0.4 }, { bow: -0.0043, phase: 2.4 }, { bow: 0.0090, phase: 4.6 }];
  for (const form of forms) form.geometry = makeSkin(form);
  const stem = makeStem();

  function put({ form, x, y, z, rotation, scale, tint }) {
    const fruit = model.child([x, y, z], rotation, scale);
    fruit.put(form.geometry, skin, [0, 0, 0], undefined, undefined, tint);
    fruit.put(stem, stalk, [0, 0, 0]);
  }

  let depth = 0;
  const bottom = Array.from({ length: 8 }, (_, i) => {
    const fruit = cucumberPlacement(forms[i % forms.length], stem, random);
    fruit.y = floorY - fruit.bounds.min.y;
    fruit.z = depth - fruit.bounds.min.z;
    depth = fruit.z + fruit.bounds.max.z + 0.0015 + random() * 0.003;
    return fruit;
  });
  const last = bottom.at(-1);
  const centerZ = (last.z + last.bounds.max.z) / 2;
  for (const fruit of bottom) {
    fruit.z -= centerZ;
    put(fruit);
  }

  let front = -Infinity;
  for (const gap of [0, 1, 2, 4, 5, 6]) {
    const neighbours = bottom.slice(gap, gap + 2);
    const fruit = cucumberPlacement(forms[(gap + 1) % forms.length], stem, random, true);
    const midpoint = lerp(neighbours[0].z, neighbours[1].z, 0.45 + random() * 0.10);
    fruit.z = Math.max(midpoint, front - fruit.bounds.min.z);
    fruit.y = supportedHeight(fruit, neighbours) - 0.001;
    front = fruit.z + fruit.bounds.max.z + 0.0015;
    put(fruit);
  }
}

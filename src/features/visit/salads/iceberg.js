import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface } from '../christmas/geometry.js';
import { crateSize } from '../carrot/layout.js';
import { atlasUV, tau } from '../model.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const floor = 0.0265;
const halfWidth = crateSize.width / 2 - 0.010;
const halfDepth = crateSize.depth / 2 - 0.010;

const layers = [
  { rows: 17, columns: 16, start: 0.27, end: 2.43, width: 0.98, shell: 0.977, rise: 0.029, tiles: [0, 1, 0, 0] },
  { rows: 13, columns: 13, start: 0.83, end: 2.83, width: 0.72, shell: 0.859, rise: 0.028, tiles: [1, 1, 0, 1] },
  { rows: 10, columns: 12, start: 1.56, end: 3.22, width: 0.47, shell: 0.775, rise: 0.028, tiles: [2, 2, 2] },
];

// All leaves follow the same slightly flattened head, with a compressed stalk end.
function headPoint(x, y, z, radius, form) {
  const angle = Math.atan2(z, x);
  const fullness = 1 + (1 - y * y) * (0.045 * Math.cos(3 * angle + form.phase + 1.8 * y) +
    0.025 * Math.sin(5 * angle - 2.8 * y + form.phase) + 0.012 * Math.sin(9 * angle + y * 8));
  const base = y + 0.12 * smoothstep(-y, 0.71, 1);
  return [
    form.radius * (x * radius * fullness + 0.045 * y * y * Math.cos(form.phase)),
    form.radius * form.height * (base * radius + 0.033 * x - 0.025 * z),
    form.radius * form.depth * (z * radius * fullness + 0.035 * y * y * Math.sin(form.phase)),
  ];
}

function pigment(geometry, sample, tile) {
  const { uv } = geometry.attributes;
  const values = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) values.set(sample(uv.getX(i), uv.getY(i)), i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(values, 3));
  return atlasUV(geometry, tile, 2, 2, 0.032, 0.028);
}

function foldedLeaf(form, layer, index, yaw, random) {
  const phase = random() * tau;
  const width = layer.width * (0.86 + random() * 0.24);
  const start = layer.start + (random() - 0.5) * 0.35;
  const tip = layer.end + (random() - 0.43) * 0.45 + form.opening;
  // Radial offsets keep the overlapping wrappers on distinct shells.
  const radius = layer.shell + index * layer.rise;
  const flare = index === layer.tiles.length - 1 ? 0.043 + random() * 0.035 : 0.009 + random() * 0.011;
  const sweep = (random() - 0.5) * 0.52;
  const dent = (random() - 0.5) * 1.44;
  const tint = 0.92 + random() * 0.16;

  function folds(side, v) {
    const wave = side * 5.1 + v * 3.7 + 1.4 * Math.sin(v * 4.9 + side * 3.4) + phase;
    return 0.61 * Math.sin(wave) + 0.28 * Math.sin(wave * 2.3 - side) + 0.11 * Math.cos(wave * 4.3 + v * 17);
  }

  const leaf = surface(layer.rows, layer.columns, (u, v) => {
    const side = 2 * u - 1;
    const margin = Math.abs(side);
    const lip = smoothstep(v, 0.73, 1);
    const envelope = 0.087 + 0.913 * Math.sin(Math.PI * v * 0.82) ** 0.79;
    const asymmetry = 1 + 0.11 * side * Math.sin(phase + v * 5);
    const wrinkle = folds(side, v);
    const scallop = 0.055 * Math.sin(side * 13.9 + phase) + 0.029 * Math.cos(side * 30 - 0.6 * phase);
    const notch = 0.091 * Math.exp(-((side - dent) ** 2) / 0.023);
    const theta = lerp(start, tip, v) + v ** 3 * (-0.44 * margin ** 1.8 + sweep * side)
      + lip ** 2 * (scallop - notch);
    // Measure the width across the meridian so the leaf can wrap over the crown.
    const cross = width * envelope * asymmetry * side + v ** 1.6 * sweep * 0.47
      + 0.052 * margin ** 5 * Math.sin(v * 55 + side * 3 + phase) * Math.sin(Math.PI * v);
    const rib = 0.008 * Math.exp(-margin * (8 + 14 * v)) * Math.sin(Math.PI * v);
    const curl = lip ** 2 * (flare * (0.53 + 0.40 * Math.sin(5 * side + phase)) + 0.007 * wrinkle);
    const ripple = wrinkle * (0.007 + 0.005 * margin ** 2) * smoothstep(v, 0.02, 0.54);
    const r = radius + curl + ripple + rib;
    const along = Math.sin(theta) * Math.cos(cross);
    const across = -Math.sin(cross);
    const angle = yaw + sweep * v * v;
    return headPoint(along * Math.cos(angle) - across * Math.sin(angle),
      -Math.cos(theta) * Math.cos(cross), along * Math.sin(angle) + across * Math.cos(angle), r, form);
  });

  return pigment(leaf, (u, v) => {
    const side = 2 * u - 1;
    const fold = folds(side, v);
    const baseShade = lerp(0.79, 1, smoothstep(v, 0.07, 0.69));
    const shade = (baseShade + 0.055 * fold) * tint;
    const edge = smoothstep(v, 0.90, 1) * (0.5 + 0.5 * Math.sin(side * 9 + phase));
    return [shade * (1 + 0.10 * edge), shade, shade * (1 + 0.11 * edge)];
  }, layer.tiles[index]);
}

function core(form) {
  const columns = 22, rows = 12;
  const body = surface(rows, columns, (u, v) => {
    const angle = u * tau, theta = v * Math.PI;
    const crease = Math.cos(angle * 9 + theta * 7 + form.phase) * 0.006 * Math.sin(theta);
    return headPoint(Math.cos(angle) * Math.sin(theta), -Math.cos(theta),
      -Math.sin(angle) * Math.sin(theta), 0.750 + crease, form);
  });
  const { normal } = body.attributes;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let row = 0; row <= rows; row++) {
    const left = row * (columns + 1), right = left + columns;
    a.fromBufferAttribute(normal, left).add(b.fromBufferAttribute(normal, right)).normalize();
    normal.setXYZ(left, a.x, a.y, a.z);
    normal.setXYZ(right, a.x, a.y, a.z);
  }
  const { uv } = body.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 0.15 + 0.70 * Math.abs(Math.sin(uv.getX(i) * tau)));
  return pigment(body, (u, v) => {
    const shade = 0.76 + 0.22 * Math.sin(Math.PI * v) + 0.056 * Math.sin(u * 19 + v * 11);
    return [shade, shade, shade];
  }, 3);
}

function stem(form) {
  const geometry = surface(4, 14, (u, v) => {
    const angle = u * tau;
    const edge = 1 + 0.10 * Math.sin(5 * angle + form.phase) * v;
    return [form.radius * 0.189 * v * edge * Math.cos(angle),
      form.radius * form.height * (-0.90 + v * v * 0.137),
      -form.radius * 0.173 * v * edge * Math.sin(angle)];
  });
  return pigment(geometry, (u, v) => {
    const fibre = 0.048 * Math.sin(33 * v + Math.cos(u * tau * 6));
    const rim = smoothstep(v, 0.61, 1);
    return [1.14 - 0.27 * rim + fibre, 0.91 - 0.18 * rim + fibre, 1.11 - 0.19 * rim + fibre];
  }, 3);
}

function lettuce(radius, random) {
  const form = { radius, height: 0.83 + random() * 0.15, depth: 0.91 + random() * 0.11,
    phase: random() * tau, opening: (random() - 0.5) * 0.43 };
  const leaves = layers.flatMap((layer, rank) => layer.tiles.map((_, index) => {
    const yaw = form.phase + rank * 0.61 + index * tau / layer.tiles.length + (random() - 0.5) * 0.54;
    return foldedLeaf(form, layer, index, yaw, random);
  }));
  const parts = [core(form), stem(form), ...leaves];
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return geometry;
}

function shadeContacts(heads) {
  const point = new THREE.Vector3(), direction = new THREE.Vector3(), offset = new THREE.Vector3();
  for (const head of heads) {
    const { position, normal, color } = head.geometry.attributes;
    const neighbors = heads.filter((other) => head !== other && head.center.distanceTo(other.center) < 0.21);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      direction.fromBufferAttribute(normal, i);
      let shade = 0.72 + 0.28 * smoothstep(point.y, floor, floor + 0.072);
      for (const { center, radius } of neighbors) {
        offset.subVectors(center, point);
        const distance = offset.length();
        const facing = Math.max(0, direction.dot(offset) / Math.max(distance, 0.001));
        shade *= 1 - 0.28 * facing * (1 - smoothstep(distance, radius * 0.89, radius + 0.035));
      }
      color.setXYZ(i, shade * color.getX(i), shade * color.getY(i), shade * color.getZ(i));
    }
  }
}

export function fillIcebergCrate(model, m, random) {
  // The atlas combines reference-photo detail with leaf-specific pigment and veins.
  const map = m.textures['salad-iceberg-color'];
  const bumpMap = m.textures['salad-iceberg-relief'];
  bumpMap.colorSpace = THREE.NoColorSpace;
  const skin = m.material({ map, bumpMap, bumpScale: 0.00065, roughness: 0.60,
    vertexColors: true, side: THREE.DoubleSide });

  // Six separately shaped heads in a loose two-by-three arrangement. Settle each
  // one onto the floor after tilting it, then keep the outer leaves within the rails.
  const placement = [
    [-0.085, -0.186, 0.084], [0.089, -0.165, 0.080],
    [-0.093, -0.016, 0.077], [0.078, 0.008, 0.088],
    [-0.080, 0.162, 0.085], [0.089, 0.190, 0.080],
  ];
  const heads = placement.map(([x, z, radius]) => {
    const geometry = lettuce(radius, random);
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      -0.56 + random() * 1.12, random() * tau, -0.43 + random() * 0.86, 'YXZ',
    ));
    geometry.applyQuaternion(rotation);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const center = new THREE.Vector3(clamp(x, -halfWidth - min.x, halfWidth - max.x),
      floor - min.y, clamp(z, -halfDepth - min.z, halfDepth - max.z));
    geometry.translate(center.x, center.y, center.z);
    return { geometry, center, radius };
  });

  shadeContacts(heads);
  const pile = mergeGeometries(heads.map(({ geometry }) => geometry));
  heads.forEach(({ geometry }) => geometry.dispose());
  pile.name = 'Salade iceberg';
  model.put(pile, skin, [0, 0, 0]);
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { plane, tau, tubes } from '../model.js';
import { paintedTexture } from '../texture.js';

const { lerp } = THREE.MathUtils;
// Top of the existing crate base.
const floorY = 0.0265;
const leafColors = [0x254b1c, 0x315822, 0x3c6626, 0x48732b, 0x597f32, 0x6d903d];
const stemSegments = 4;
const stemSides = 4;

function roundedOutline(halfWidth, halfDepth, radius, fluting) {
  const x = halfWidth - radius, z = halfDepth - radius;
  const centers = [[x, z], [-x, z], [-x, -z], [x, -z]];
  const outline = [];
  for (const [i, [cx, cz]] of centers.entries()) {
    const start = i * Math.PI / 2;
    const end = start + Math.PI / 2;
    for (let step = 0; step < 5; step++) {
      const angle = lerp(start, end, step / 5);
      outline.push([cx + radius * Math.cos(angle), cz + radius * Math.sin(angle)]);
    }
    const [nx, nz] = centers[(i + 1) % 4];
    for (let step = 0; step < 8; step++) {
      const t = step / 8;
      // Shallow molded channels fade out before the rounded corners.
      const inset = fluting * Math.sin(Math.PI * t) ** 2 * Math.sin(4 * Math.PI * t) ** 2;
      outline.push([lerp(cx, nx, t) + (radius - inset) * Math.cos(end),
        lerp(cz, nz, t) + (radius - inset) * Math.sin(end)]);
    }
  }
  return outline;
}

function makeBarquette() {
  // Height, half-width, half-depth, corner radius and rim thickness in the shader.
  const profile = [
    [0.0000, 0.0590, 0.0315, 0.0080, 0.13],
    [0.0011, 0.0620, 0.0345, 0.0090, 0.40],
    [0.0042, 0.0637, 0.0357, 0.0096, 0.25],
    [0.0100, 0.0645, 0.0363, 0.0094, 0.04],
    [0.0240, 0.0670, 0.0375, 0.0091, 0.00],
    [0.0400, 0.0697, 0.0394, 0.0089, 0.00],
    [0.0520, 0.0719, 0.0404, 0.0085, 0.04],
    [0.0550, 0.0731, 0.0410, 0.0086, 0.29],
    [0.0560, 0.0786, 0.0448, 0.0097, 0.79],
    [0.0572, 0.0795, 0.0455, 0.0098, 1.00],
    [0.0585, 0.0787, 0.0449, 0.0097, 0.88],
    [0.0592, 0.0761, 0.0437, 0.0096, 0.56],
    [0.0613, 0.0761, 0.0436, 0.0096, 0.76],
    [0.0640, 0.0751, 0.0428, 0.0095, 0.39],
    [0.0670, 0.0735, 0.0415, 0.0093, 0.24],
    [0.0694, 0.0708, 0.0388, 0.0088, 0.23],
    [0.0702, 0.0682, 0.0367, 0.0083, 0.14],
    [0.0696, 0.0636, 0.0332, 0.0080, 0.05],
    [0.0697, 0.0420, 0.0220, 0.0054, 0.00],
    [0.0699, 0.0200, 0.0104, 0.0027, 0.00],
  ];
  const positions = [], rims = [], indices = [];
  const outlines = profile.map(([y, w, d, radius]) =>
    roundedOutline(w, d, radius, y >= 0.010 && y <= 0.052 ? 0.001 * Math.sin(y * Math.PI / 0.057) : 0));
  const around = outlines[0].length;
  for (const [row, outline] of outlines.entries()) {
    const [height, , , , rim] = profile[row];
    for (const [col, [x, z]] of outline.entries()) {
      const ripple = row >= 17 ? 0.00030 * Math.cos(x * 68 - z * 37) * Math.sin(z * 123 + x * 29) : 0;
      positions.push(x, height + ripple, z);
      rims.push(rim);
      if (row === 0) continue;
      const next = (col + 1) % around;
      const a = (row - 1) * around + col, b = (row - 1) * around + next;
      const c = row * around + col, d = row * around + next;
      indices.push(a, c, d, a, d, b);
    }
  }
  const bottom = positions.length / 3, top = bottom + 1;
  const last = bottom - around;
  positions.push(0, 0, 0, 0, 0.0699, 0);
  rims.push(0.10, 0);
  for (let col = 0; col < around; col++) {
    const next = (col + 1) % around;
    indices.push(bottom, col, next, last + col, top, last + next);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('rim', new THREE.Float32BufferAttribute(rims, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.name = 'Rampon · barquette et couvercle';
  return geometry;
}

function leafRelief() {
  const random = randomFrom(7349);
  const texture = paintedTexture(64, 128, (ctx, w, h) => {
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = 1 - y / (h - 1), side = Math.abs(x / (w - 1) * 2 - 1);
      const midrib = Math.exp(-side * side * (220 + 720 * v)) * (1 - 0.80 * v);
      const branch = v * 23 - 4.2 * side ** 0.72 + 0.24 * Math.sin(v * 37 + x * 0.16);
      const veins = Math.exp(-14 * Math.abs(Math.sin(branch))) * (1 - side);
      const mottling = Math.sin(x * 0.43 + y * 0.19) * Math.cos(x * 0.20 - y * 0.48);
      const height = 222 + 24 * midrib + 13 * veins + 7 * mottling + 8 * (random() - 0.5);
      const offset = (y * w + x) * 4;
      image.data[offset] = image.data[offset + 1] = image.data[offset + 2] = height;
      image.data[offset + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  });
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function bladeGeometry(length, baseColor, shade, random) {
  const width = length * (0.44 + random() * 0.24);
  const curl = (random() - 0.38) * 0.25;
  const sweep = (random() - 0.5) * 0.23;
  const cup = 0.046 + random() * 0.083;
  const roundness = 0.49 + random() * 0.15;
  const phase = random() * tau;
  const blade = surface(8, 4, (u, t) => {
    // Closer samples at each end keep the broad tips rounded.
    const v = (1 - Math.cos(t * Math.PI)) / 2;
    const side = 2 * u - 1;
    const outline = 0.014 + Math.sin(v * Math.PI) ** roundness * (0.30 + 0.92 * v);
    const wave = Math.sin(v * 17 + phase + side * 1.7);
    const x = side * outline * width * (0.5 + 0.041 * wave) + width * sweep * v * v;
    const y = length * (Math.sin(v * 2.4) * curl + outline *
      (cup * side * side + 0.022 * (1 - Math.abs(side)) + 0.031 * side * wave));
    return [x, y, (0.5 - v) * length];
  });
  const { uv } = blade.attributes;
  const colors = new Float32Array(uv.count * 3);
  const color = new THREE.Color(), rib = new THREE.Color(0x9ab26a);
  for (let i = 0; i < uv.count; i++) {
    const v = (1 - Math.cos(uv.getY(i) * Math.PI)) / 2;
    const side = Math.abs(2 * uv.getX(i) - 1);
    uv.setY(i, v);
    color.copy(baseColor).lerp(rib, 0.18 * (1 - v) ** 3 + 0.11 * (1 - side) ** 8 * (1 - 0.67 * v))
      .multiplyScalar(shade * (0.90 + 0.12 * v - 0.11 * side ** 2 + 0.09 * Math.sin(v * 10 + phase)));
    color.toArray(colors, i * 3);
  }
  blade.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return blade;
}

function insideTray({ x, y, z }) {
  if (y < 0.004 || y > 0.066) return false;
  const height = Math.min(y / 0.054, 1);
  const corner = 0.0085;
  const dx = Math.max(Math.abs(x) - (0.061 + 0.0105 * height - corner), 0);
  const dz = Math.max(Math.abs(z) - (0.0325 + 0.0067 * height - corner), 0);
  return dx * dx + dz * dz <= corner * corner;
}

function petiole(root, yaw, random) {
  const length = 0.011 + random() * 0.025;
  const turn = yaw + (random() - 0.5) * 1.1;
  const end = root.clone().add(new THREE.Vector3(Math.sin(turn) * length, 0, Math.cos(turn) * length));
  end.y = Math.max(0.004, root.y - (0.005 + random() * 0.013));
  if (!insideTray(end)) {
    end.x = root.x * 0.63;
    end.z = root.z * 0.63;
  }
  const bend = root.clone().lerp(end, 0.40);
  bend.x += Math.cos(yaw) * length * 0.24;
  bend.z -= Math.sin(yaw) * length * 0.24;
  if (!insideTray(bend)) bend.lerpVectors(root, end, 0.50);
  return new THREE.QuadraticBezierCurve3(root, bend, end).getPoints(stemSegments).map((point) => point.toArray());
}

function stemGeometry(paths, random) {
  const stems = tubes(paths, 0.00056, stemSides);
  const verticesPerStem = (stemSegments + 1) * stemSides;
  const count = stems.attributes.position.count;
  const colors = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  const light = new THREE.Color(0xb5c884), green = new THREE.Color(0x718c47), color = new THREE.Color();
  let tone = 0;
  for (let i = 0; i < count; i++) {
    const progress = (i % verticesPerStem) / verticesPerStem;
    if (progress === 0) tone = random();
    color.copy(green).lerp(light, 0.16 + tone * 0.40 + progress * 0.24).toArray(colors, i * 3);
    uv[i * 2] = 0.5;
    uv[i * 2 + 1] = 0.24;
  }
  stems.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  stems.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return stems;
}

function makeFoliage(seed, reduce) {
  const random = randomFrom(seed);
  const leaves = [], stems = [], pose = new THREE.Object3D(), point = new THREE.Vector3();
  const baseColor = new THREE.Color();
  const layers = [0.012, 0.024, 0.036, 0.048, 0.056];
  for (const [layer, y] of layers.entries()) for (let row = 0; row < 4; row++) for (let col = 0; col < 6; col++) {
    const length = 0.022 + random() * 0.019;
    baseColor.setHex(leafColors[Math.floor(random() * leafColors.length)]);
    const blade = bladeGeometry(length, baseColor, 0.63 + layer * 0.079 + random() * 0.12, random);
    const { position } = blade.attributes;
    let placed = false;
    for (let attempt = 0; attempt < 8 && !placed; attempt++) {
      const x = (col - 2.5) * 0.021 + (random() - 0.5) * 0.018;
      const z = (row - 1.5) * 0.016 + (random() - 0.5) * 0.016;
      const pitch = (random() - 0.5) * (layer === 0 ? 0.78 : 1.92);
      pose.position.set(x, y + (random() - 0.5) * 0.007, z);
      pose.rotation.set(pitch, random() * tau, (random() - 0.5) * 1.4, 'YXZ');
      pose.updateMatrix();
      placed = true;
      for (let i = 0; i < position.count && placed; i++) {
        placed = insideTray(point.fromBufferAttribute(position, i).applyMatrix4(pose.matrix));
      }
    }
    if (!placed) {
      blade.dispose();
      continue;
    }
    blade.applyMatrix4(pose.matrix);
    leaves.push(blade);
    if (random() < 0.52 + layer * 0.052) {
      const root = new THREE.Vector3(0, 0, length * 0.5).applyMatrix4(pose.matrix);
      stems.push(petiole(root, pose.rotation.y, random));
    }
  }
  const parts = [...leaves, stemGeometry(stems, random)];
  const foliage = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  foliage.name = 'Rampon · feuilles et tiges';
  // At aisle distance the half-millimetre petioles are occluded by leaves.
  reduce?.(foliage, Array(leaves.length).fill([4,8]));
  return foliage;
}

function materials(m) {
  const relief = leafRelief();
  const contact = paintedTexture(64, 64, (ctx) => {
    const shade = ctx.createRadialGradient(32, 32, 10, 32, 32, 32);
    shade.addColorStop(0, '#12190999');
    shade.addColorStop(0.65, '#12190958');
    shade.addColorStop(1, '#12190900');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 64, 64);
  });
  m.textures['salad-rampon-relief'] = relief;
  m.textures['salad-rampon-contact'] = contact;
  const leaf = m.material({ map: relief, bumpMap: relief, bumpScale: 0.00024,
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.59 });
  const shadow = m.material({ map: contact, transparent: true, depthWrite: false });
  const plastic = m.material({ color: 0xe5f1ed, roughness: 0.25, clearcoat: 0.75,
    clearcoatRoughness: 0.18, transparent: true, depthWrite: false }, true);
  plastic.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute float rim;\nvarying float plasticRim;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nplasticRim = rim;');
    shader.fragmentShader = 'varying float plasticRim;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        float grazing = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        float shine = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
        diffuseColor.a = min(0.67, 0.034 + 0.27 * pow(grazing, 3.0) + 0.38 * plasticRim + min(0.22, shine * 0.31));
        #include <opaque_fragment>
      `);
  };
  return { leaf, plastic, shadow };
}

export function fillRamponCrate(model, m, random) {
  const { leaf, plastic, shadow } = materials(m);
  const shell = makeBarquette();
  const greens = [makeFoliage(1801), makeFoliage(7387), makeFoliage(4919)];
  for (let row = 0; row < 5; row++) for (let col = 0; col < 2; col++) {
    const x = (col - 0.5) * 0.170 + (random() - 0.5) * 0.004;
    const z = (row - 2) * 0.105 + (random() - 0.5) * 0.004;
    const yaw = (random() - 0.5) * 0.066 + ((col + row) % 2) * Math.PI;
    const size = 0.988 + random() * 0.022;
    const pack = model.child([x, floorY + 0.0002, z], [0, yaw, 0], [size, 1, size]);
    model.put(plane, shadow, [x, floorY + 0.0001, z], [0.165, 0.097, 1], [-Math.PI / 2, yaw, 0, 'YXZ']);
    pack.put(greens[(row + col * 2) % greens.length], leaf, [0, 0, 0]);
    pack.put(shell, plastic, [0, 0, 0]);
  }
}

// The December rack uses the same mould, lid and leaves in deeper rows.
export function ramponTray(m, reduce) {
  const { leaf, plastic } = materials(m);
  return { leaf, plastic, shell: makeBarquette(), foliage: [1801, 7387, 4919].map(seed => makeFoliage(seed, reduce)) };
}

import * as THREE from 'three';
import { pile } from '../tropical/pile.js';
import { randomSource, tau } from '../../model.js';
import { floor, patchwork, putHarvest } from './mesh.js';
import { veinUV, confine } from './lettuce.js';

const { abs, cos, sin, PI, exp } = Math;
const { smoothstep } = THREE.MathUtils;

// Upright and tilted heads in the hollows between their neighbours.
// Fixed seeds keep both upper layers clear of the price-card clip.
export function roundPile(red) {
  const align = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI / 2);
  const items = pile(randomSource(red ? 303 : 946), {
    cols: 3,
    rows: red ? 5 : 4,
    layers: [1, red ? 0.66 : 0.39],
    r: red ? 0.051 : 0.0596,
    length: 1,
    floor,
    width: 0.352,
    depth: 0.52,
    relax: 300,
    pitch: 2.31,
  });
  return items.map((item) => ({ ...item, z: item.z + 0.01, pose: item.rotation.multiply(align) }));
}

// Soft outside leaves flatten against the tangent plane between two
// touching heads. Use the actual orientation of each ellipsoid here.
function contactPlanes(a, heads) {
  const planes = [];
  for (const b of heads) {
    if (a === b) continue;
    const normal = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
    const distance = normal.length();
    if (distance > a.r + b.r + 0.021) continue;
    normal.divideScalar(distance);
    const extent = (item) => Math.sqrt(item.r * item.r + item.stretch * item.axis.dot(normal) ** 2);
    const reach = extent(a);
    planes.push({ normal, gap: (distance * reach) / (reach + extent(b)) });
  }
  return planes;
}

function head(mesh, { x, y, z, r, pose, l }, random, red, planes) {
  const phase = random() * tau;
  const color = new THREE.Color();
  const axis = new THREE.Vector3();
  const pale = new THREE.Color(red ? 0xfff8f2 : 0xf4efa9);
  const green = new THREE.Color(0xafcf54),
    cut = new THREE.Color(red ? 0xe2bb8e : 0xbe9055);
  const shade = 0.901 + random() * 0.169;
  function point(angle, t, scale, tile, u, v, sweep = 0) {
    const rib = 0.022 * cos(3 * angle + phase + t * 1.45) + 0.017 * sin(5 * angle + 3 * t);
    const span = sin(t) * scale * (1 + rib * sin(t)) * cos(sweep);
    const across = scale * sin(sweep);
    axis
      .set(
        span * sin(angle) + across * cos(angle),
        (-cos(t) * scale * cos(sweep) * l) / r,
        span * cos(angle) - across * sin(angle),
      )
      .applyQuaternion(pose);
    axis.multiplyScalar(r);
    for (const { normal, gap } of planes) {
      const d = axis.dot(normal) - gap;
      if (d > -0.006) color.multiplyScalar(1 - 0.35 * smoothstep(d, -0.006, 0.003));
      if (d > 0) axis.addScaledVector(normal, -d);
    }
    const [px, py, pz] = confine(x + axis.x, y + axis.y, z + axis.z);
    if (!red) return [px, py, pz, color, ...veinUV(tile, u, v)];
    return [
      px,
      py,
      pz,
      color,
      ((tile % 3) + 0.031 + u * 0.938) / 3,
      1 - (Math.floor(tile / 3) + 0.973 - 0.946 * v) / 2,
    ];
  }
  // The closed heart remains visible along the irregular margins.
  mesh.grid(
    16,
    10,
    (u, v) => {
      color.setHex(red ? 0xc7b5bb : 0xc2d671);
      return point(u * tau, v * PI, 0.915, red ? 4 : 0, u, v);
    },
    { closed: true },
  );
  mesh.grid(
    18,
    5,
    (u, v) => {
      color.copy(cut).lerp(pale, 0.26 + 0.13 * cos(v * 21) + 0.54 * smoothstep(v, 0.55, 1));
      return point(u * tau, v * 0.287, 0.993, red ? 5 : 0, 0.27 + u * 0.33, 0.48 + v * 0.23);
    },
    { closed: true },
  );
  const outside = red ? 6 : 5;
  for (let j = 0; j < outside + 4; j++) {
    const outer = j < outside;
    const a = phase + (outer ? (j * tau) / outside : ((j - outside) * PI) / 2 + 0.413) + 0.126 * random();
    const swing = 0.691 * (random() - 0.5);
    const reach = outer ? 2.182 + 0.735 * random() : PI + 0.376 * random();
    const width = (outer ? 4.25 / outside : 1.08) * (0.942 + random() * 0.155);
    const start = outer ? 0.168 : 0.921;
    const tile = red ? j % 4 : (j + 1) % 3;
    const tint = shade * (0.892 + 0.159 * random());
    mesh.grid(outer ? 12 : 8, outer ? 15 : 9, (u, v) => {
      const q = 2 * u - 1,
        margin = abs(q),
        lip = smoothstep(v, 0.712, 1);
      const fold = 0.66 * sin(6 * q + a + 13 * v) + 0.34 * cos(21 * v - 11 * q + phase);
      const ripple = sin(13 * q + phase) + 0.34 * cos(21 * q - a);
      const t = start + (reach - start) * v + lip * (0.053 * ripple + 0.137 * swing * q - 0.33 * q * q);
      const angle = a + v * swing + 0.041 * fold * margin;
      const sweep = q * width * (0.147 + 0.831 * sin(2.69 * v) ** 0.74) + 0.026 * fold * margin;
      const rib = exp(-q * q * (16 + 24 * v)) * (1 - v);
      const radius = (outer ? 1.003 : 0.961) + 0.023 * rib + 0.015 * fold + 0.029 * q + 0.019 * lip * (1 + ripple);
      if (red) color.setRGB(0.861, 0.905, 0.955);
      else color.copy(green).lerp(pale, 0.172 + 0.592 * (1 - v) + 0.115 * rib);
      color.multiplyScalar(tint * (0.919 + 0.064 * q + 0.045 * fold));
      return point(angle, t, radius, tile, u, outer ? v : 0.397 + 0.603 * v, sweep);
    });
  }
}

export function roundCrate(model, m, random, red, stock) {
  const mesh = patchwork(red ? 'Chicorées rouges' : 'Salades iceberg');
  const heads = roundPile(red);
  for (const item of heads) head(mesh, item, random, red, contactPlanes(item, heads));
  let material = m.leaf;
  if (red) {
    const normalMap = stock.textures['salad-radicchio-relief'];
    normalMap.colorSpace = THREE.NoColorSpace;
    material = stock.material({
      map: stock.textures['salad-radicchio-skin'],
      normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.495,
    });
  }
  putHarvest(model, [mesh, material]);
}

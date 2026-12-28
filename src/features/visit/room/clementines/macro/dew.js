import * as THREE from 'three';

const { sin, cos, PI, sqrt } = Math;
// Unwrapped chart coordinates, contact semi-axes and apex height in mm.
export const drops = [
  { u: .8155, v: .6665, a: 1.426, b: 1.321, h: 1.118 },
  { u: .842, v: .682, a: .33, b: .315, h: .226 },
  { u: .791, v: .623, a: .236, b: .218, h: .133 },
  { u: .677, v: .608, a: .465, b: .402, h: .327 },
  { u: .032, v: .432, a: .376, b: .357, h: .241 },
  { u: .423, v: .548, a: .319, b: .295, h: .18 },
];

// Barycentric sampling of the actual displaced skin, including the
// concentrated rings near the poles. No raycast or readback in a frame.
export function skinPoint({ position, uv }, u, v) {
  const nx = Math.round(1 / uv[2]), stride = nx + 1;
  let j = 0, high = position.length / (3 * stride) - 1;
  while (j + 1 < high) {
    const m = (j + high) >> 1;
    if (uv[2 * m * stride + 1] > v) high = m;
    else j = m;
  }
  const x = (u - Math.floor(u)) * nx;
  const i = Math.floor(x), k = j * stride + i;
  const s = x - i, t = (v - uv[2 * k + 1]) / (uv[2 * (k + stride) + 1] - uv[2 * k + 1]);
  const p = id => new THREE.Vector3().fromArray(position, 3 * id);
  if (s + t <= 1) return p(k).multiplyScalar(1 - s - t).addScaledVector(p(k + 1), s).addScaledVector(p(k + stride), t);
  return p(k + stride + 1).multiplyScalar(s + t - 1).addScaledVector(p(k + 1), 1 - t).addScaledVector(p(k + stride), 1 - s);
}

export function dewLens(skin, { u, v, a, b, h }, main) {
  const center = skinPoint(skin, u, v);
  const east = skinPoint(skin, u + .004, v).sub(skinPoint(skin, u - .004, v));
  const north = skinPoint(skin, u, v + .007).sub(skinPoint(skin, u, v - .007));
  const step = new THREE.Vector2(.000008 / east.length(), .000014 / north.length());
  const up = east.clone().cross(north).normalize();
  east.normalize();
  north.crossVectors(up, east);
  const nx = main ? 100 : 48, ny = main ? 38 : 18;
  const g = new THREE.PlaneGeometry(1, 1, nx, ny);
  const { uv, position } = g.attributes;
  const shore = new THREE.BufferAttribute(new Float32Array(uv.count * 2), 2);
  const r = .5 * (a * a / h + h), cut = r - h;
  const point = new THREE.Vector3();
  for (let i = 0; i < uv.count; i++) {
    const angle = 2 * PI * uv.getX(i);
    const t = uv.getY(i);
    const f = 1 - t * (.54 + .46 * t);
    const oval = f * f * (.025 * sin(3 * angle + .43) + .018 * cos(5 * angle - 1.72) + .009 * sin(8 * angle));
    const x = a * f * sin(angle) * (1 + oval), y = b * f * cos(angle) * (1 + oval);
    const s = u + step.x * x, q = v + step.y * y;
    const base = skinPoint(skin, s, q);
    const level = 1000 * base.sub(center).dot(up);
    const foot = THREE.MathUtils.smoothstep(f, .66, 1);
    const z = sqrt(r * r - a * a * f * f) - cut + foot * level - .042 * f ** 23;
    point.copy(center).addScaledVector(east, .001 * x).addScaledVector(north, .001 * y).addScaledVector(up, z * .001);
    position.setXYZ(i, point.x, point.y, point.z);
    uv.setXY(i, s, q);
    shore.setXY(i, f, Math.max(0, z - level));
  }
  // PlaneGeometry is indexed with u increasing clockwise in this frame.
  for (let i = 0; i < g.index.count; i += 3) {
    const a = g.index.getX(i);
    g.index.setX(i, g.index.getX(i + 2));
    g.index.setX(i + 2, a);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i <= nx; i++) n.setXYZ(i, up.x, up.y, up.z);
  for (let j = 1; j <= ny; j++) {
    const k = j * (nx + 1);
    point.fromBufferAttribute(n, k).add(new THREE.Vector3().fromBufferAttribute(n, k + nx)).normalize();
    for (const index of [k, k + nx]) n.setXYZ(index, point.x, point.y, point.z);
  }
  g.setAttribute('shore', shore);
  return { geometry: g, center, east, north, up, step, r, cut };
}

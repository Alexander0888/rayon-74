import * as THREE from 'three';
import { grid, midrib } from './blade.js';
import { surface } from './surface.js';

const { PI, sin, cos, exp } = Math;
const { smoothstep } = THREE.MathUtils;
const tau = PI * 2;
const bell = x => exp(-x * x);

// Indexed surfaces; preserve a single normal along the seam of a tube.
function sheet(nx, ny, sample, closed = false) {
  return geometry(grid(nx, ny, sample), closed ? nx : 0);
}

function geometry({ positions, uv, index }, nx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeVertexNormals();
  if (nx) {
    const n = g.attributes.normal;
    for (let i = 0; i < positions.length / 3; i += nx + 1) {
      const common = new THREE.Vector3().fromBufferAttribute(n, i)
        .add(new THREE.Vector3().fromBufferAttribute(n, i + nx)).normalize();
      for (const id of [i, i + nx]) n.setXYZ(id, common.x, common.y, common.z);
    }
  }
  return g;
}

export function blade(data) {
  const g = geometry(data);
  g.setAttribute('bladeFace', new THREE.BufferAttribute(data.face, 1));
  g.setAttribute('along', new THREE.BufferAttribute(data.along, 3));
  return g;
}

// A shallow arc through the three real attachment heights.
export function stalkAt(v, base, length) {
  return new THREE.Vector3(.00039 * sin(v * 4.9) + .0003 * v,
    base + length * v, .00025 * sin(7 * v) - .00024 * v);
}

const top = 1.094;
function barkPoint(u, v, base, length, width = 1) {
  const t = v * (top + .132) - .132, a = tau * u;
  const collar = .13 * bell((t + .059) * 13) + .057 * bell(19 * (t - .02));
  const knots = .219 * bell((t - .464) * 17) + .17 * bell((t - .732) * 16) + .128 * bell(18 * (t - .985));
  const fibre = .03 * sin(13 * a + 3 * t) + .017 * sin(19 * a - t * 4.2) + .065 * sin(5 * a + t * 6.7);
  const r = .00136 * (1 - .28 * t + collar + knots) * (1 + fibre) * (1 - smoothstep(v, .986, 1) * .068);
  const p = stalkAt(t, base, length);
  const tilt = .36 * sin(a) - .18 * cos(a) + width ** 3 * (.051 * cos(3 * a) + .034 * sin(15 * a));
  return [p.x + width * r * sin(a), p.y + tilt * r * width * v ** 9, p.z + width * r * cos(a)];
}

export function stalk(base, length) {
  return sheet(84, 112, (u, v) => barkPoint(u, v, base, length), true);
}

export function cut(base, length) {
  return sheet(84, 19, (u, v) => {
    const pos = barkPoint(u, 1, base, length, 1 - v);
    pos[1] += .000014 * sin(35700 * pos[0] + 19300 * pos[2]) * sin(PI * v) ** 2 - .000038 * v * (2 - v);
    return [...pos, .5 + .5 * (1 - v) * sin(tau * u), .5 + .5 * (1 - v) * cos(tau * u)];
  }, true);
}

export function petiole(part, base, length) {
  const { relative, order } = part;
  const from = stalkAt(1 - .268 * order, base, length);
  const at = u => new THREE.Vector3(...midrib(part, u)).applyMatrix4(relative);
  const curve = new THREE.CatmullRomCurve3([from, at(.028), at(.05), at(.075), at(.102)]);
  return sheet(24, 34, (u, v) => {
    const a = tau * u, t = curve.getTangent(v), axis = new THREE.Vector3(0, 1, 0).cross(t).normalize();
    const r = (.000287 + .000238 * (1 - v) + .000158 * bell((v - .161) * 6)) * (1 + .083 * sin(a * 5))
      * (1 - .975 * smoothstep(v, .58, 1));
    const point = curve.getPoint(v).addScaledVector(axis, r * sin(a))
      .addScaledVector(t.cross(axis), r * cos(a));
    return point.toArray();
  }, true);
}

// Swollen receptacle around the base of the peduncle. Seat the outer
// edge below the actual rind and the inner edge inside the bark.
export function collar(radii) {
  return sheet(96, 30, (u, v) => {
    const a = tau * u;
    const rib = .15 * sin(5 * a + .82) + .083 * cos(8 * a - v) + .044 * sin(18 * a);
    const r = 2.84 - 1.71 * v ** 1.41 + rib * (1 - v);
    const pos = surface(u, 1 - r / (radii[0] * 1000 * PI), radii);
    const dome = -.18 + 1.64 * sin(1.64 * v) + .084 * sin(10 * v + .38 * sin(7 * a));
    pos[1] += .001 * (dome + .64 * rib * sin(PI * v));
    return [...pos, u, v];
  }, true);
}

// Five unequal sepals with a thicker folded midline. Each one follows
// the actual shoulder before turning away and drying at its apex.
export function calyx(radii, lobe) {
  return sheet(52, 32, (u, v) => {
    const s = u < .5 ? 1 - 4 * u : 4 * u - 3, a = (lobe + .07 + .05 * sin(5 * lobe)) / 5;
    const w = .113 * (1 - v ** 1.26) ** .74;
    const az = a + s * w + .019 * sin(v * 3 + lobe);
    const radius = 1.45 + v * (2.69 + .58 * sin(lobe * 7.8) + .231 * sin(lobe * 4.2)) - .19 * s * s * (1 - v);
    const pos = surface(az, 1 - radius / (radii[0] * 1000 * PI), radii);
    const apex = .184 + .43 * sin(lobe * 6.77) ** 2;
    const thickness = (u < .5 ? 1 : -1) * (.14 + .078 * bell(7 * s)) * (1 - s * s) * (1 - v ** 4);
    const lift = 1.145 * (1 - v) ** 2 + .095 + .29 * sin(PI * v) - .196 * s * s * (1 - v)
      + v ** 6 * apex + .066 * sin(14 * s + 3 * v) * sin(PI * v) + .198 * bell(6 * s) * (1 - v);
    pos[1] += .001 * (lift + thickness);
    return [...pos, .5 + .5 * s, v];
  });
}

export function blossom(radii) {
  return sheet(90, 22, (u, v) => {
    const a = tau * u, t = 1 - v;
    const r = (.84 + .086 * sin(3 * a) + .07 * sin(7 * a - .43) + .035 * sin(17 * a + .8)) * t;
    const p = surface(u, r / (PI * radii[0] * 1000), radii);
    p[1] -= .001 * (.025 + .157 * bell((v - .39) * 5.3)
      + .04 * sin(9 * a + .33) * sin(PI * v) + .084 * v ** 4);
    return [...p, .5 + .5 * t * cos(a), .5 + .5 * t * sin(a)];
  }, true);
}

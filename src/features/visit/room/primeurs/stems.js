import * as THREE from 'three';
import { tau } from '../../model.js';
import { floor, side, end } from './mesh.js';

const { cos, sin } = Math;
const { lerp, clamp } = THREE.MathUtils;
export const point = (x, y, z) => new THREE.Vector3(x, y, z);
export const up = point(0, 1, 0);

// Keep a soft stem inside the crate, leaving the back rail clear for the slate.
export function inside(p, margin = 0.004) {
  p.x = clamp(p.x, margin - side, side - margin);
  p.y = Math.max(floor + margin, p.y);
  p.z = clamp(p.z, margin - end + (p.y > 0.119 ? 0.033 : 0), end - margin);
  return p;
}

// Parallel transport keeps the ribbed side of a curved stem from flipping.
export function tube(mesh, path, rows, cols, base, tip, from, to) {
  const axis = path.getTangent(0);
  const right = (Math.abs(axis.y) < 0.9 ? up.clone() : point(1, 0, 0)).cross(axis).normalize();
  const normal = point(0, 0, 0),
    centre = point(0, 0, 0),
    color = new THREE.Color();
  mesh.grid(
    cols,
    rows,
    (u, v, i) => {
      if (!i) {
        path.getPoint(v, centre);
        path.getTangent(v, axis);
        right.addScaledVector(axis, -axis.dot(right)).normalize();
        normal.crossVectors(axis, right);
      }
      const r = lerp(base, tip, v),
        a = u * tau;
      const s = r * cos(a),
        t = r * sin(a);
      color
        .copy(from)
        .lerp(to, v)
        .multiplyScalar(0.93 + 0.09 * cos(3 * a));
      return [
        centre.x + right.x * s + normal.x * t,
        centre.y + right.y * s + normal.y * t,
        centre.z + right.z * s + normal.z * t,
        color,
      ];
    },
    { closed: true },
  );
}

const flax = new THREE.Color(0xb2884d),
  raffia = new THREE.Color(0xedd49a);
export function bind(stems, tie, dx, dz, radius) {
  const wrap = Array.from({ length: 24 }, (_, i) => {
    const t = i / 23,
      a = tau * (1.87 * t + 0.327);
    const w = radius * cos(a),
      along = 0.005 * (t - 0.5);
    return tie.clone().add(point(dz * w + dx * along, radius * 0.76 * sin(a), -dx * w + dz * along));
  });
  tube(stems, new THREE.CatmullRomCurve3(wrap), 32, 6, 0.0011, 0.00104, flax, raffia);
  const knot = wrap.at(-1);
  tube(
    stems,
    new THREE.QuadraticBezierCurve3(
      knot,
      knot.clone().add(point(0.006, 0.006, 0.003)),
      knot.clone().add(point(0.011, 0.003, -0.007)),
    ),
    6,
    5,
    0.0016,
    0.0006,
    flax,
    raffia,
  );
}

import * as T from 'three';

const { lerp, smoothstep: s } = T.MathUtils;
const { sin, cos, PI, min, max, hypot } = Math;
const signBit = (angle) => (angle < -PI / 2 ? angle + 2 * PI : angle);

// Subdivide in arc length and retain *every* surveyed bend and UV from A.
// Each node stores the original transverse bow of the paper as well.
function knots(geometry) {
  const p = geometry.attributes.position,
    uv = geometry.attributes.uv;
  const list = [],
    cols = 11;
  let prev;
  for (let i = 0; i < p.count; i += cols) {
    const v = i + 5;
    const r = p.getZ(v) * 1000,
      y = p.getY(v) * 1000;
    const x = p.getX(i + 10) * 1000,
      z = p.getZ(i + 10) * 1000 - r;
    const length = prev ? hypot(r - prev.r, y - prev.y) : 0;
    const dist = (prev?.dist ?? 0) + length,
      u = uv.getX(v);
    const end = { r, y, x, z, dist, u };
    if (prev) {
      const n = Math.ceil(length / 0.55);
      for (let j = 1; j < n; j++) {
        const point = {};
        for (const key of ['r', 'y', 'x', 'z', 'dist', 'u']) point[key] = lerp(prev[key], end[key], j / n);
        list.push(point);
      }
    }
    list.push(end);
    prev = end;
  }
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i],
      b = list[i + 1];
    a.length = b.dist - a.dist;
    a.angle = signBit(Math.atan2(a.y - b.y, a.r - b.r));
  }
  return list;
}

function sheet(rows, cols, print) {
  const g = new T.BufferGeometry(),
    n = rows * (cols + 1);
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage));
  const uv = new T.BufferAttribute(new Float32Array(n * 2), 2);
  g.setAttribute('uv', uv);
  const faces = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i <= cols; i++) {
      const a = (cols + 1) * j + i;
      print(uv, a, j, (2 * i) / cols - 1);
      if (j + 1 === rows || i === cols) continue;
      const b = a + cols + 1;
      faces.push(a, b, a + 1, a + 1, b, b + 1);
    }
  g.setIndex(faces);
  return g;
}

function refresh(g) {
  g.attributes.position.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}

export function peelRibbon({ tape, badge, strip, sign }) {
  const path = knots(tape.geometry);
  const length = path.at(-1).dist,
    columns = 10;
  const radius = badge.geometry.parameters.radius * 1000;
  const centre = path.find((k) => k.r >= 50 && k.r <= 54);
  const sealAt = centre.dist + Math.abs(badge.position.x * 1000) - centre.r;
  const surface = sheet(path.length, columns, (uv, i, j, u) => uv.setXY(i, path[j].u, 0.5 + 0.5 * u));
  const slices = 100,
    widths = 18;
  const disk = sheet(slices + 1, widths, (uv, i, j, u) => {
    const a = (j / slices - 0.5) * PI;
    uv.setXY(i, 0.5 + 0.5 * sign * sin(a), 0.5 + 0.5 * sign * u * cos(a));
  });
  tape.geometry.dispose();
  badge.geometry.dispose();
  tape.geometry = surface;
  badge.geometry = disk;
  badge.position.set(0, 0, 0);
  badge.rotation.copy(tape.rotation);
  const v = surface.attributes.position,
    seal = disk.attributes.position;
  const last = path.length - 1;
  let previous = NaN;
  function pose(peel, depart = 0, exit) {
    const front = length * peel;
    strip.visible = depart < 1;
    // Moving the entire free strip starts only AFTER the foot is unwrapped.
    const withdraw = s(depart, 0.21, 1);
    strip.position.set(
      sign * 0.462 * withdraw,
      -0.014 * s(depart, 0, 0.205) + 0.058 * sin(PI * s(withdraw, 0.085, 1)),
      -0.18 * withdraw,
    );
    if (exit && withdraw > 0.17) strip.position.addScaledVector(exit, 0.47 * s(withdraw, 0.17, 1));
    strip.rotation.z = sign * 0.51 * withdraw;
    if (front === previous) return;
    previous = front;
    const over = s(front, 108, 134),
      skirt = s(front, 130, 154),
      foot = s(front, 165, 188);
    const maxAngle = PI + 0.17 - over * 1.75 - 0.66 * skirt - 1.53 * foot;
    let y = path[last].y,
      z = path[last].r;
    for (let i = last; i >= 0; i--) {
      const p = path[i],
        free = front - p.dist;
      let angle = p.angle ?? 0;
      if (free <= 0) {
        z = p.r;
        y = p.y;
      } else {
        const ease = s(free, 0, 2.55);
        const tip = s(free, 0, 46 - 21 * skirt);
        const tilt = 0.394 + 0.265 * s(front, 12, 113) - 0.27 * skirt - 0.24 * foot;
        // Small travelling bend; the leading end catches up with the pull.
        const flutter =
          (0.17 * sin(free * 0.053 - front * 0.018) + 0.089 * cos(free * 0.103 + front * 0.029)) * s(free, 8, 66);
        const aim = tilt + flutter - 0.48 * foot * (1 - s(free, 18, 61));
        angle = lerp(min(angle, lerp(angle, maxAngle, ease)), aim, tip);
        // Uncurl the inner return downwards while it is still in the foot
        // recess. A lateral pull here would cut through the cardboard.
        const hook = s(p.dist, 185.55, 187.2) * (1 - s(p.dist, 192, 197)) * s(free, 0, 1.9);
        angle = lerp(angle, -PI * 0.547, hook * (1 - s(front, 201, 215)));
        z += cos(angle) * p.length;
        y += sin(angle) * p.length;
      }
      p.Y = y;
      p.Z = z;
      // A loose wrist-like twist starts beyond the last sharp bend. It is
      // applied to the same material frame on the seal and the paper.
      const twist = sign * s(free, 28, 147) * (0.87 + 0.094 * sin(free * 0.048));
      p.crossX = cos(twist);
      p.crossY = -cos(angle) * sin(twist);
      p.crossZ = sin(angle) * sin(twist);
      p.bow = 1 - s(free, 0, 13 + 15 * s(p.dist, 182, 186));
      for (let q = 0; q <= columns; q++) {
        const u = (q * 2) / columns - 1;
        const x = lerp(8.8, p.x, p.bow) * u;
        v.setXYZ(
          i * (columns + 1) + q,
          0.001 * x * p.crossX,
          (y + p.crossY * x) * 0.001,
          0.001 * (z + p.z * p.bow * u * u + p.crossZ * x),
        );
      }
    }
    // The wider badge lies on the same developable surface. The small normal
    // offset is its adhesive and thickness, not a separate animated transform.
    let k = 0;
    for (let j = 0; j <= slices; j++) {
      const a = (j / slices - 0.5) * PI,
        arc = sealAt + radius * sin(a);
      while (k < last - 1 && path[k + 1].dist < arc) k++;
      const left = path[k],
        right = path[k + 1],
        t = (arc - left.dist) / left.length;
      const dz = (right.Z - left.Z) / left.length,
        dy = (right.Y - left.Y) / left.length;
      const offset = 0.31 - 0.256 * s(front - arc, 0, 7);
      const r = lerp(left.Z, right.Z, t) - dy * offset;
      const level = lerp(left.Y, right.Y, t) + dz * offset;
      for (let i = 0; i <= widths; i++) {
        const x = radius * cos(a) * ((i * 2) / widths - 1);
        seal.setXYZ(
          j * (widths + 1) + i,
          x * lerp(left.crossX, right.crossX, t) * 0.001,
          (level + x * lerp(left.crossY, right.crossY, t)) * 0.001,
          (r + x * lerp(left.crossZ, right.crossZ, t)) * 0.001,
        );
      }
    }
    refresh(surface);
    refresh(disk);
  }
  pose(0);
  return { pose, path, length, sealAt, radius, surface, disk, columns, widths, slices };
}

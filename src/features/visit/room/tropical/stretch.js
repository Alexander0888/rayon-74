import * as THREE from 'three';
import { tau } from '../../model.js';
import { artwork, peel, print } from './surface.js';

const { sin, cos, min, PI } = Math;

// A taut strip touches the convex outline of a cross-section. Following
// the outline independently at each depth keeps the concave bend of the
// hand, right up to the short flower tips and the cut face of the stalk.
function hull(points) {
  points.sort((a, b) => a.x - b.x || a.y - b.y);
  function half(list) {
    const chain = [];
    for (const p of list) {
      while (chain.length > 1) {
        const a = chain[chain.length - 2],
          b = chain[chain.length - 1];
        if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > 1e-12) break;
        chain.pop();
      }
      chain.push(p);
    }
    chain.pop();
    return chain;
  }
  return [...half(points), ...half(points.reverse())];
}

function sections(parts, steps) {
  const edges = [],
    bounds = new THREE.Box3();
  for (const geometry of parts) {
    const attr = geometry.attributes.position,
      index = geometry.index.array;
    const points = Array.from({ length: attr.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(attr, i));
    for (const p of points) bounds.expandByPoint(p);
    for (let i = 0; i < index.length; i++) {
      const a = points[index[i]],
        b = points[index[i % 3 === 2 ? i - 2 : i + 1]];
      if (a.z < b.z) edges.push([a, b]);
    }
  }
  const range = bounds.max.z - bounds.min.z;
  return Array.from({ length: steps + 1 }, (_, j) => {
    // Place more sections where the peel narrows quickly at the ends.
    const t = 0.5 - 0.49992 * cos((PI * j) / steps),
      z = bounds.min.z + t * range;
    const cut = [];
    for (const [a, b] of edges) {
      if (a.z > z || b.z < z) continue;
      cut.push(a.clone().lerp(b, (z - a.z) / (b.z - a.z)));
    }
    const ring = hull(cut);
    // The area centroid keeps neighbouring sections aligned when a
    // fingertip drops out of the hull. Avoid weighting densely sampled arcs.
    const center = new THREE.Vector3();
    let area = 0;
    for (const [i, p] of ring.entries()) {
      const q = ring[(i + 1) % ring.length];
      const cross = p.x * q.y - q.x * p.y;
      area += cross;
      center.addScaledVector(p, cross).addScaledVector(q, cross);
    }
    center.divideScalar(3 * area);
    const edges2d = ring.map((p, i) => {
      const q = ring[(i + 1) % ring.length];
      return { x: p.x - center.x, y: p.y - center.y, dx: q.x - p.x, dy: q.y - p.y };
    });
    function along(dx, dy, x0 = 0) {
      let distance = Infinity;
      for (const edge of edges2d) {
        // Intersect the ray with the interior half-plane of each edge.
        const d = dx * edge.dy - dy * edge.dx;
        if (d > 1e-11) distance = min(distance, ((edge.x - x0) * edge.dy - edge.y * edge.dx) / d);
      }
      return distance;
    }
    const middle = (ring[0].x + Math.max(...ring.map((p) => p.x))) * 0.5 - center.x;
    return { z, center, along, middle };
  });
}

export function stretchWrap(parts, slope) {
  const steps = 48,
    rows = sections(parts, steps);
  const paper = peel('Film ajusté', (add, far) => {
    const n = far ? 22 : 44;
    function surface(u, v) {
      const row = rows[Math.round(v * steps)],
        a = u * tau;
      const dx = sin(a),
        dy = cos(a);
      const ridge = 0.00017 * sin(a * 11 + 27 * v) * cos(57 * v - 3 * a);
      const r = row.along(dx, dy) + 0.00051 + ridge;
      return [row.center.x + r * dx, row.center.y + r * dy, row.z, u, v];
    }
    add(null, n, far ? steps / 2 : steps, surface, true, true);
    for (const end of [0, 1]) {
      const { center, z } = rows[steps * end];
      add(
        null,
        n,
        1,
        (u, v) => {
          const [x, y] = surface(u, end);
          return [x + (center.x - x) * v, y + (center.y - y) * v, z + (2 * end - 1) * v * 0.00018, u, end];
        },
        end === 1,
        true,
      );
    }
  });
  const label = print('Étiquette de pesée', (add, far) => {
    add(
      artwork.wrap,
      far ? 6 : 16,
      far ? 5 : 12,
      (u, v) => {
        const sample = steps * (0.506 + (v - 0.5) * 0.123 + (u - 0.5) * slope);
        const i = Math.floor(sample);
        function project(row) {
          // The middle of the strip follows the bend of the hand. Vertex
          // density in a particular hull must not distort the paper barcode.
          const middle = row.middle;
          const x = middle + (u - 0.5) * 0.068;
          return new THREE.Vector3(row.center.x + x, row.center.y + row.along(0, 1, x) + 0.00138, row.z);
        }
        const p = project(rows[i]).lerp(project(rows[i + 1]), sample - i);
        return [p.x, p.y, p.z, u, v];
      },
      true,
    );
  });
  return { paper, label };
}

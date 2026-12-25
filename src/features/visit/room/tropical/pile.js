import * as THREE from 'three';

// A fruit is approximated by an ellipsoid of revolution. Its projected radius
// depends on the long axis, including when it lands against a wall. Relax the
// centres once on construction, with no physics loop while the tour is open.
function extent(a, x, y, z) {
  const t = a.axis.x * x + a.axis.y * y + a.axis.z * z;
  return Math.sqrt(a.r * a.r + a.stretch * t * t);
}

function settle(items, floor, width, depth, passes, relax, gather) {
  for (let k = 0; k < passes + relax; k++) {
    const gravity = k < passes ? 0.001 + 0.009 * (1 - k / passes) : 0.001 * (1 - (k - passes + 1) / relax) ** 3;
    for (const a of items) {
      a.y -= gravity;
      if (gather) {
        // A tied net pulls inwards as the fruit settles.
        const pressure = 1 - gather * Math.min(1, gravity * 1000);
        a.x *= pressure;
        a.z *= pressure;
      }
    }
    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      for (let j = 0; j < i; j++) {
        const b = items[j];
        const dx = a.x - b.x,
          dy = a.y - b.y,
          dz = a.z - b.z;
        // Citrus is wider at the equator than along the stem axis.
        const reach = Math.max(a.r, a.l) + Math.max(b.r, b.l);
        if (Math.abs(dz) > reach || Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d >= reach || !d) continue;
        const x = dx / d,
          y = dy / d,
          z = dz / d;
        const gap = (extent(a, x, y, z) + extent(b, x, y, z)) * (relax ? 0.998 : 0.985) - d;
        if (gap < 0) continue;
        // Once the pile has settled, let the fruit above a contact yield
        // more than its support. This keeps the bottom row out of the floor.
        const bias = k < passes ? 0 : 0.48 * Math.tanh(3 * y);
        const lift = (0.497 + bias) * gap, push = (0.497 - bias) * gap;
        a.x += lift * x;
        b.x -= push * x;
        a.y += lift * y;
        b.y -= push * y;
        a.z += lift * z;
        b.z -= push * z;
      }
    }
    for (const a of items) {
      const w = width / 2 - a.rx,
        d = depth / 2 - a.rz;
      a.x = Math.max(-w, Math.min(w, a.x));
      a.z = Math.max(-d, Math.min(d, a.z));
      a.y = Math.max(a.y, floor + a.ry);
    }
  }
  // A last push between neighbours may have lifted a fruit off its
  // support. Approach the nearest lower surface from the bottom up.
  if (relax) {
    const ordered = items.slice().sort((a, b) => a.y - b.y);
    for (const a of ordered) {
      for (let k = 0; k < 6; k++) {
        let drop = a.y - a.ry - floor;
        for (const b of ordered) {
          if (b === a || b.y > a.y) continue;
          const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
          if (dx * dx + dz * dz > (a.r + b.r) ** 2) continue;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          const reach = extent(a, dx / d, dy / d, dz / d) + extent(b, dx / d, dy / d, dz / d);
          drop = Math.min(drop, d - reach);
        }
        if (drop <= 0.00005) break;
        a.y -= Math.min(0.004, drop);
      }
    }
  }
  return items;
}

// Alternate seams between layers. Scatter fewer fruit on the crown to leave
// the shoulders of the previous layer exposed and avoid a flat top.
export function pile(random, {
  cols, rows, layers, r, length, floor = 0.029, half, pitch = 0.93, relax = 0,
  width = 0.358, depth = half ? 0.265 : 0.554, gather = 0,
}) {
  const items = [];
  for (let layer = 0; layer < layers.length; layer++) {
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const dx = (col + 0.5) / cols - 0.5,
          dz = (row + 0.5) / rows - 0.5;
        const edge = Math.max(Math.abs(dx), Math.abs(dz));
        if (random() > layers[layer] * (layers[layer] === 1 ? 1 : 1.48 - 1.63 * edge)) continue;
        const radius = r * (0.91 + random() * 0.17);
        const l = radius * length * (0.958 + random() * 0.084);
        const rotation = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(
            pitch * (random() - 0.5) * 1.83,
            random() * 2 * Math.PI,
            (random() - 0.5) * 1.62,
            'YXZ',
          ),
        );
        const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(rotation);
        const item = {
          x: (width - 0.009) * (dx + (0.81 * (random() - 0.5)) / cols),
          z: depth * (dz + (0.78 * (random() - 0.5)) / rows),
          y: floor + r * (0.92 + 1.79 * layer + 0.46 * random()),
          axis,
          rotation,
          l,
          r: radius,
          stretch: l * l - radius * radius,
        };
        item.rx = extent(item, 1, 0, 0);
        item.ry = extent(item, 0, 1, 0);
        item.rz = extent(item, 0, 0, 1);
        items.push(item);
      }
  }
  return settle(items, floor, width, depth, r < 0.022 ? 14 : 34, relax, gather);
}

export const packing = {
  tropicalAvocado: { cols: 4, rows: 5, layers: [1, 0.79], r: 0.0438, length: 1.29 },
  hass: { cols: 5, rows: 7, layers: [1, 1, 0.32], r: 0.0344, length: 1.395 },
  manga: { cols: 4, rows: 7, layers: [1, 1, 0.31], r: 0.0356, length: 1.315 },
  premium: { cols: 3, rows: 5, layers: [1, 0.79], r: 0.048, length: 1.27, pitch: 0.52 },
  xl: { cols: 3, rows: 5, layers: [1, 0.85], r: 0.0522, length: 1.231 },
  mango: { cols: 4, rows: 6, layers: [1, 1, 0.28], r: 0.0404, length: 1.296 },
  grenade: { cols: 4, rows: 3, layers: [1, 0.71], r: 0.0448, length: 1.053, half: true, pitch: 1.44 },
  charentais: { cols: 3, rows: 4, layers: [1, 0.42], r: 0.0604, length: 1.083, pitch: 1.58 },
  litchi: { cols: 9, rows: 14, layers: [1, 1, 0.79], r: 0.01875, length: 1.105, floor: 0.079 },
  redKiwi: { cols: 6, rows: 9, layers: [1, 1, 0.78], r: 0.0284, length: 1.158 },
  gold: { cols: 6, rows: 8, layers: [1, 1, 0.87], r: 0.0289, length: 1.291 },
  greenKiwi: { cols: 6, rows: 8, layers: [1, 1, 0.84], r: 0.0286, length: 1.307 },
};

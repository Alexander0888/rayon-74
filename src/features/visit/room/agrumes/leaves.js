import * as THREE from 'three';
import { tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { surface } from '../clementines/materials.js';

const { sin, abs, PI } = Math;
const pole = new THREE.Vector3(0, 1, 0);
const blades = [-1, 1].map((turn) => shape('Feuille de citronnier', (add, far) => {
  add(null, far ? 6 : 16, far ? 4 : 8, (u, v) => {
    const t = 2 * v - 1;
    const w = sin(PI * u) ** 0.76 * (1.17 - 0.31 * u) * (1 + 0.047 * sin(25 * u + t * 3));
    const x = t * w + turn * u * (0.67 * u - 0.21);
    const y = 0.097 * sin(PI * u) - 0.157 * u * u + w * (
      0.059 * abs(t) + 0.039 * t * sin(15 * u) + 0.21 * (u - 0.45) * t * turn);
    return [x, y, u, ...surface('leaf', u, v, 0.84 + 0.16 * t + 0.065 * sin(11 * u))];
  });
}));

// Lemon leaves are broader, on longer petioles than the Navel sprigs.
// Fold them towards the fruit and check the whole blade, including the tip.
export function lemonSprig(model, m, p, items, random) {
  const axis = pole.clone().applyQuaternion(p.rotation);
  const root = new THREE.Vector3(p.x, p.y, p.z).addScaledVector(axis, p.l * 0.953);
  const tip = root.clone().addScaledVector(axis, 0.025 + 0.019 * random());
  const neighbours = items.filter((o) => o.y + o.ry > tip.y - 0.069 &&
    abs(o.x - tip.x) < 0.178 && abs(o.z - tip.z) < 0.178);
  const safe = (q) => {
    const rim = q.y < 0.135 ? 0.012 : 0;
    if (abs(q.x) + rim > 0.19 || abs(q.z) + rim > 0.289) return false;
    if (q.x < -0.024 && q.z < -0.182 && q.y > 0.19) return false;
    for (const b of neighbours) {
      const dx = q.x - b.x, dy = q.y - b.y, dz = q.z - b.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d > (b.l + 0.002) ** 2) continue;
      const h = dx * b.axis.x + dy * b.axis.y + dz * b.axis.z;
      if ((d - h * h) / b.r ** 2 + h * h / b.l ** 2 < 1.09) return false;
    }
    return true;
  };
  if (!safe(tip) || !safe(tip.clone().lerp(root, 0.59))) return;
  const q = new THREE.Vector3(), rotation = new THREE.Quaternion();
  const start = random() * tau;
  const leaves = 1 + Math.floor(random() * 3);
  let count = 0;
  for (let k = 0; k < 10 && count < leaves; k++) {
    const blade = blades[k % 2], { position } = blade.attributes;
    const length = 0.067 + random() * 0.044;
    const scale = new THREE.Vector3(length * (0.184 + random() * 0.051), length, length);
    const base = tip.clone().lerp(root, count * 0.226);
    const yaw = start + k * 2.39, roll = (random() - 0.5) * 1.68;
    for (let angle = 0.22; angle > -0.48; angle -= 0.14) {
      rotation.setFromEuler(new THREE.Euler(angle, yaw, roll, 'YXZ'));
      let clear = true;
      for (let j = 0; j < position.count; j++) {
        if (!safe(q.fromBufferAttribute(position, j).multiply(scale).applyQuaternion(rotation).add(base))) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      const tint = new THREE.Color(0xb0b48a).lerp(new THREE.Color(0xfdf199), random());
      model.put(blade, m.flesh, base.toArray(), scale.toArray(), rotation, tint);
      count++;
      break;
    }
  }
  if (count) model.rod(m.stalk, root.toArray(), tip.toArray(), 0.00165);
}

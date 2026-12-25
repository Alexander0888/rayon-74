import * as THREE from 'three';
import piles from './piles.json' with { type: 'json' };
import { fruitShape, orientation } from './produce.js';
import { panel } from './materials.js';

const colours = {
  courgette: [0xb8e65d, 0xeaff55, 0xe2fe9a],
  courgetteBio: [0x91adbb, 0xadc297, 0x74a5a9, 0xc4f076],
  aubergine: [0xacbcff, 0xceceff, 0x959dc6],
  aubergineBio: [0xa59fba, 0x7d93ba],
  violetta: [0xcfa8c5, 0xdce0ff, 0x976697],
  jaune: [0xffd254, 0xffffc6, 0xffee6a, 0xfff997],
  rougePoivron: [0xfc7c87, 0xfff6dd, 0xed98b5],
  vert: [0xcbf373, 0xd6e77e, 0xafdda4],
  marinda: [0xf3ffa4, 0xdcfb84, 0xfff665],
  coeur: [0xffdb96, 0xffb9a4, 0xfff176, 0xff9f89],
  camone: [0xffee72, 0xdafa93, 0xe5fb84],
  sanMarzano: [0xff989a, 0xffccc5],
  grappe: [0xffcdc8, 0xff9f9e, 0xfffc9d],
};

// Settled against the projected upper and lower surfaces of the actual
// meshes, on a 1 mm grid. Keep the poses in crate space so neither camera
// motion nor moving a crate has to run a simulation.
export function settled(key, put) {
  const items = piles[key];
  if (!items) return false;
  for (const [x, y, z, r, l, tilt, yaw, twist, stem] of items) {
    const pose = orientation(tilt / 1000, yaw / 1000, twist / 1000);
    put([x / 1000, y / 1000, z / 1000], [r / 1000, l / 1000, r / 1000], pose, stem);
  }
  return true;
}

// Link only exposed calyces. Test both halves of each curved branch
// against the other tomatoes before committing it to the crate.
function grapeVines(crate, m, fruit) {
  const tips = fruit.map((f) => f.tip).filter(Boolean).sort((a, b) => b.y - a.y);
  const used = new Set();
  const line = new THREE.Line3(), nearest = new THREE.Vector3();
  function clear(from, to) {
    line.set(from, to);
    return !fruit.some(({ center, r }) =>
      line.closestPointToPoint(center, true, nearest).distanceToSquared(center) < (r + 0.0016) ** 2);
  }
  const vine = (a, b) => crate.rod(m.stem, a.toArray(), b.toArray(), 0.0021);
  for (const tip of tips) {
    if (used.has(tip)) continue;
    const near = tips.filter((other) => other !== tip && !used.has(other) && tip.distanceTo(other) < 0.103);
    near.sort((a, b) => a.distanceToSquared(tip) - b.distanceToSquared(tip));
    let linked = 0;
    for (const other of near) {
      const join = tip.clone().lerp(other, 0.49);
      join.y = Math.max(tip.y, other.y) + 0.009;
      if (!clear(tip, join) || !clear(other, join)) continue;
      vine(tip, join);
      vine(join, other);
      used.add(other);
      if (++linked === 2) break;
    }
    if (linked) used.add(tip);
  }
}

export function loose(crate, m, spec, random) {
  const { type } = spec;
  const palette = colours[type];
  const skin = { courgetteBio: 'courgette', aubergineBio: 'aubergine' }[type] ?? type;
  const bunch = [];
  const filled = settled(spec.id, (position, scale, pose, stem) => {
    const variety = type === 'camone' && random() < 0.28 ? 'grappe' : skin;
    const tint = new THREE.Color(palette[Math.floor(random() * palette.length)]).multiplyScalar(0.84 + 0.29 * random());
    const fruit = crate.child(position, pose);
    const model = fruitShape(variety, stem);
    fruit.put(model, m.flesh, [0, 0, 0], scale, undefined, tint);
    if (type === 'grappe') {
      const center = new THREE.Vector3(...position);
      const tip = stem && position[1] > 0.105
        ? new THREE.Vector3(0.082 * scale[0], 1.315 * scale[1], 0).applyQuaternion(pose).add(center) : null;
      bunch.push({ center, tip: tip?.y > 0.171 ? tip : null, r: Math.max(...scale) });
    }
    if (type === 'courgetteBio' && position[1] > 0.138) {
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(pose.clone().invert());
      const a = Math.atan2(up.x, up.z);
      const sticker = fruit.child([0, 0, 0], [0, a, 0]);
      sticker.put(panel(35), m.paper, [0, 0, scale[0] * 0.966], [0.021, 0.015, 1]);
    }
  });
  if (bunch.length) grapeVines(crate, m, bunch);
  return filled;
}

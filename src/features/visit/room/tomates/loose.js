import * as THREE from 'three';
import { atlasUV } from '../../model.js';
import { covered, shape } from '../champignons/surface.js';
import piles from './piles.json' with { type: 'json' };
import { onVine, vineBatch } from './vines.js';
import { detailPose } from './placement.js';
import { body, fruitShape, orientation } from './produce.js';

const colours = {
  courgette: [0xedff97, 0xffed65, 0xe4ffb5],
  courgetteBio: [0x9cbebd, 0xc9d99a, 0x81adb7, 0xeaeb97],
  aubergine: [0xadb9ff, 0xe0cffa, 0xb6bade],
  aubergineBio: [0xa59fba, 0x98a3ce],
  violetta: [0xdba3c5, 0xebdefc, 0xb196bf],
  jaune: [0xffd254, 0xffffc6, 0xffee6a, 0xfff997],
  rougePoivron: [0xe889b6, 0xfff69a, 0xeb96fe, 0xff7180],
  vert: [0xdafb90, 0xe5f486, 0xb2e3a7],
  marinda: [0xf3ffa4, 0xdcfb84, 0xfff665, 0xffe299],
  coeur: [0xfff695, 0xffd6b7, 0xfffb76, 0xffbf94],
  camone: [0xffee72, 0xdafa93, 0xe5fb84],
  sanMarzano: [0xff989a, 0xffccc5],
  grappe: [0xffcdc8, 0xff9f9e, 0xfffc9d],
};

// Settled against the projected triangles of both detail levels.
// Poses stay local to the crate, with no runtime simulation.
export function settled(key, put) {
  const items = piles[key];
  if (!items) return false;
  for (const [x, y, z, r, l, tilt, yaw, twist, stem, ...correction] of items) {
    const pose = orientation(tilt / 1000, yaw / 1000, twist / 1000);
    put([x / 1000, y / 1000, z / 1000], [r / 1000, l / 1000, r / 1000], pose, stem, correction);
  }
  return true;
}

// Conform the BIO labels to the actual curvature, with their normal
// facing the open side of the crate. Batch them into a single mesh.
function organicLabels(crate, m, skin, labels) {
  const patches = shape('Étiquettes bio', (add, far) => {
    for (const item of labels) {
      const { pose } = item;
      const { position, scale } = far ? detailPose(item.position, item.scale, item.correction) : item;
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(pose.clone().invert());
      const angle = Math.atan2(up.x, up.z);
      add(null, 8, 4, (u, v) => {
        const a = angle + (u - 0.5) * 0.021 / scale[0];
        const b = 0.5 + (v - 0.5) * 0.014 / (scale[1] * Math.PI);
        const [x, y, z] = body(skin, a, b);
        const p = new THREE.Vector3(x * scale[0], y * scale[1], z * scale[2]).applyQuaternion(pose);
        return [p.x + position[0], p.y + position[1] + 0.00022, p.z + position[2], u, v];
      });
    }
  });
  atlasUV(covered(patches), 35, 6, 7, 0.009, 0.012);
  crate.put(atlasUV(patches, 35, 6, 7, 0.009, 0.012), m.paper, [0, 0, 0]);
}

export function loose(crate, m, spec, random) {
  const { type } = spec;
  const palette = colours[type];
  const skin = { courgetteBio: 'courgette', aubergineBio: 'aubergine' }[type] ?? type;
  const bunch = [], labels = [];
  const filled = settled(spec.id, (position, scale, pose, stem, correction) => {
    const tint = new THREE.Color(palette[Math.floor(random() * palette.length)]).multiplyScalar(0.84 + 0.29 * random());
    const model = fruitShape(skin, stem);
    m.place(crate, model, position, scale, pose, tint, correction);
    if (type === 'grappe' || type === 'sanMarzano') {
      bunch.push(onVine(type, position, scale, pose, stem, correction));
    }
    if (type.endsWith('Bio') && position[1] > 0.138) labels.push({ position, scale, pose, correction });
  });
  if (bunch.length) {
    const vines = vineBatch();
    vines.link(crate, bunch);
    vines.finish(crate, m, 0.00186);
  }
  if (labels.length) organicLabels(crate, m, skin, labels);
  return filled;
}

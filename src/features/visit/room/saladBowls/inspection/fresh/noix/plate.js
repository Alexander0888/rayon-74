import { Euler, Matrix4, Vector3 } from 'three';
import { kernels } from './seats.js';
import { lightKernels } from './bounce.js';
import { prepareKernels } from './prepare.js';
import { walnutSurface } from './material.js';

function place(row, variant, rest, quality, batch) {
  const [shape, width, height, length, invert, full, compact] = row;
  const [x, y, z, pitch, yaw, roll] = quality ? full : compact;
  const g = batch.take(shape);
  const extent = g.boundingBox.getSize(new Vector3());
  const center = g.boundingBox.getCenter(new Vector3());
  const pose = new Matrix4().makeRotationFromEuler(new Euler(pitch, yaw, roll + (invert ? Math.PI : 0), 'YXZ'));
  pose.scale(new Vector3(width / extent.x, height / extent.y, length / extent.z));
  pose.setPosition(x, y, z);
  pose.multiply(new Matrix4().makeTranslation(-center.x, -center.y, -center.z));
  pose.premultiply(new Matrix4().makeRotationY([0, -1.31, 2.18][variant]));
  pose.premultiply(new Matrix4().makeScale(0.001, 0.001, 0.001));
  // Keep the authored anchor, part key and unpacking hierarchy unchanged.
  pose.premultiply(rest.clone().invert());
  g.applyMatrix4(pose);
  return g;
}

// Apply after leaf draping and dew selection, identically for worker and
// synchronous builds. Neither placement process sees a different neighbour.
async function placeWalnuts(food, materials, quality, checkpoint, batch) {
  await batch.ready;
  const { variant } = food.recipe;
  const parts = food.groups.walnut.parts;
  let surface;
  for (const [index, part] of parts.entries()) {
    await checkpoint();
    const mesh = part.mesh;
    const result = place(kernels[variant][index], variant, part.rest, quality, batch);
    surface ??= walnutSurface(materials);
    mesh.geometry.dispose();
    mesh.geometry = result;
    mesh.material = surface;
  }
  await lightKernels(food, checkpoint);
}

export function startWalnuts(kit, signal) {
  const batch = prepareKernels(kit, signal);
  return {
    place: (food, materials, quality, checkpoint) => placeWalnuts(food, materials, quality, checkpoint, batch),
    close: batch.close,
  };
}

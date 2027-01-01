import { Euler, Matrix4, Vector3 } from 'three';
import { poses, shells } from './walnut-data.js';

// This file contains no render loop, no high resolution model or worker.
// Each recipe shares the same small set of vertex data across three index ranges.
const decoded = [];
function read(shape) {
  if (decoded[shape]) return decoded[shape];
  const { xyz, colour, ix } = shells[shape];
  const bytes = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
  return (decoded[shape] = {
    p: new Int16Array(bytes(xyz).buffer),
    c: bytes(colour),
    indices: ix.map((s) => new Uint16Array(bytes(s).buffer)),
  });
}
export function packedKernel(g, variant, slot) {
  const [shape, width, height, length, reverse, x, y, z, pitch, yaw, roll] = poses[variant][slot];
  const turn = [0, -1.31, 2.18][variant];
  const m = new Matrix4().makeRotationFromEuler(new Euler(pitch, yaw, roll + (reverse ? Math.PI : 0), 'YXZ'));
  m.setPosition(x, y, z);
  m.premultiply(new Matrix4().makeRotationY(turn));
  const { p, c, indices } = read(shape);
  const base = g.positions.length / 3;
  const v = new Vector3();
  for (let j = 0; j < p.length; j += 3) {
    const u = p[j] / 61440,
      w = p[j + 1] / 61440,
      t = p[j + 2] / 61440;
    v.set(u * width, w * height, t * length).applyMatrix4(m);
    g.positions.push(v.x, v.y, v.z);
    g.colors.push(c[j] / 255, c[j + 1] / 255, c[j + 2] / 255);
    g.detail.push(u, t, 12, 1);
  }
  for (const [i, batch] of [g.full, g.medium, g.distant].entries())
    for (const k of indices[i]) batch.push(base + k);
}

import { CatmullRomCurve3, TorusGeometry, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ball, cylinder, plane, tubes } from '../../../model.js';

export const quarterTurn = Math.PI / 2;
export const across = [0, 0, quarterTurn],
  forward = [quarterTurn, 0, 0],
  flat = [-quarterTurn, 0, 0];
export const bevel = new RoundedBoxGeometry(1, 1, 1, 1, 0.035);
export const soft = new RoundedBoxGeometry(1, 1, 1, 1, 0.16);
export const hoop = new TorusGeometry(1, 0.035, 6, 36);

export function line(part, material, radius, points, steps = 0, sides = 7) {
  const path = steps
    ? new CatmullRomCurve3(points.map((p) => new Vector3(...p))).getPoints(steps).map((v) => v.toArray())
    : points;
  part.put(tubes([path], radius, sides), material, [0, 0, 0]);
}

export function disc(part, material, x, y, z, radius, thickness, tint) {
  part.put(cylinder, material, [x, y, z], [radius, thickness, radius], forward, tint);
}

export function shadow(part, m, x, y, z, w, d) {
  part.put(plane, m.contact, [x, y + 0.0006, z], [w, d, 1], flat);
}

// The tyre is tangent to the floor. Rotate the whole fork around its pin.
export function caster(part, m, x, z, r = 0.036, turn = 0, rubber = 0x302e30) {
  const leg = part.child([x, 0, z], [0, turn, 0], [r, r, r]);
  leg.put(cylinder, m.polymer, [0, 1, 0], [1, 0.7, 1], across, rubber);
  for (const s of [-1, 1]) {
    leg.put(cylinder, m.trim, [s * 0.37, 1, 0], [0.62, 0.065, 0.62], across);
    leg.box(m.inox, [s * 0.445, 1.51, 0.115], [0.12, 1.26, 0.51], [0.18, 0, 0]);
    leg.put(cylinder, m.dark, [s * 0.52, 1, 0], [0.2, 0.123, 0.2], across);
    leg.put(cylinder, m.trim, [s * 0.59, 1, 0], [0.138, 0.052, 0.138], across);
  }
  leg.box(m.inox, [0, 2.17, 0.18], [1.13, 0.17, 0.97]);
  leg.put(cylinder, m.trim, [0, 2.38, 0.18], [0.345, 0.24, 0.345]);
}

export function power(part, m, x, y, z, plug = false) {
  const socket = part.child([x, y, z]);
  socket.put(bevel, m.polymer, [0, 0, 0.022], [0.089, 0.087, 0.044], undefined, 0xe2e0d9);
  disc(socket, m.dark, 0, 0, 0.044, 0.032, 0.003);
  disc(socket, m.polymer, 0, 0, 0.046, 0.031, 0.003, 0xb9b7ad);
  if (plug) {
    disc(socket, m.dark, 0, 0, 0.064, 0.022, 0.036);
    disc(socket, m.dark, 0, 0, 0.087, 0.01, 0.014);
  } else {
    for (const [u, v] of [
      [-0.01, 0],
      [0.01, 0],
      [0, -0.009],
    ])
      disc(socket, m.dark, u, v, 0.048, 0.003, 0.001);
  }
}

export function fasteners(part, m, x, y, z, width, height, r = 0.003) {
  for (const side of [-1, 1])
    for (const top of [-1, 1]) {
      disc(part, m.trim, x + (side * width) / 2, y + (top * height) / 2, z, r, 0.002);
      part.box(
        m.dark,
        [x + (side * width) / 2, y + (top * height) / 2, z + 0.0011],
        [r * 1.44, 0.00065, 0.00035],
        [0, 0, side * 0.63],
      );
    }
}

// A folded stainless lip and dark rebate around a real opening.
export function frame(part, material, x, y, z, w, h, r, d) {
  for (const i of [-1, 1]) {
    part.put(bevel, material, [x + (i * (w - r)) / 2, y, z], [r, h, d]);
    part.put(bevel, material, [x, y + (i * (h - r)) / 2, z], [w - r * 2, r, d]);
  }
}

export function handle(part, m, x, y, z, h, side = 1) {
  const base = part.child([x, y, z]);
  for (const i of [-1, 1]) {
    disc(base, m.trim, 0, i * h * 0.414, 0.005, 0.026, 0.01);
    base.put(soft, m.dark, [0, i * h * 0.414, 0.037], [0.048, 0.04, 0.068]);
  }
  const grip = base.child([side * 0.007, 0, 0.063], [0.018, 0, side * 0.013]);
  grip.put(cylinder, m.dark, [0, 0, 0], [0.019, h, 0.022]);
  for (const s of [-1, 1]) {
    grip.put(ball, m.dark, [0, (s * h) / 2, 0], [0.019, 0.009, 0.022]);
    grip.put(cylinder, m.trim, [0, s * (h / 2 - 0.012), 0], [0.0195, 0.003, 0.0225]);
  }
}

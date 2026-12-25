import * as THREE from 'three';
import { Model } from '../model.js';
import { assembly, pressed, quarter } from './geometry.js';
import { weighingPan } from './pan.js';

const black = 0x141519,
  graphite = 0x303136,
  edge = 0x24252a,
  shadow = 0x08080a;
const origin = [0, 0, 0];
const tilt = -0.426;
const screen = [0.002, 1.213, -0.11];
const ticket = [0.252, 1.2, -0.093];

// Off-centre display arm and printer overhang the cabinet. Keep the hit
// regions separate so clicks under the arm still reach the neighbouring stock.
const hitBoxes = [
  { w: 0.38, d: 0.29, z: 0.032, height: 0.826 },
  { w: 0.4, d: 0.29, z: 0.06, base: 0.826, height: 0.885 },
  { w: 0.048, d: 0.074, x: 0.076, z: -0.139, base: 0.795, height: 1.132 },
  { w: 0.096, d: 0.169, x: 0.156, z: -0.121, base: 0.917, height: 1.108 },
  { w: 0.385, d: 0.132, x: 0.002, z: -0.118, base: 1.096, height: 1.333 },
];

export const scaleBounds = {
  hitBoxes,
  overhangs: [{ w: 0.113, d: 0.06, x: 0.252, z: -0.095, base: 1.118, height: 1.282 }],
};

function cabinet({ put, block, pin, far }) {
  // Folded sides and a recessed door, with a real opening through the sheet.
  block(shadow, 0, 0.405, 0.019, 0.373, 0.783, 0.252);
  block(black, 0, 0.022, 0.031, 0.36, 0.032, 0.28, 0.002);
  block(graphite, 0, 0.409, -0.111, 0.376, 0.78, 0.004);
  for (const sign of [-1, 1]) {
    block(graphite, sign * 0.188, 0.406, 0.031, 0.004, 0.786, 0.288, 0.0013);
    for (const z of [-0.091, 0.15]) pin(black, sign * 0.163, 0.007, z, 0.014, 0.014);
    for (const y of [0.063, 0.186, 0.423, 0.742])
      for (const z of [-0.064, 0.126]) {
        pin(0x48474a, sign * 0.1901, y, z, 0.0034, 0.00065, 'x', 12);
        pin(shadow, sign * 0.1905, y, z, 0.0018, 0.00042, 'x', 6);
      }
  }
  const fascia = new THREE.Shape()
    .moveTo(-0.19, 0.012)
    .lineTo(-0.19, 0.799)
    .lineTo(0.19, 0.799)
    .lineTo(0.19, 0.012)
    .lineTo(0.16, 0.012)
    .lineTo(0.16, 0.66)
    .lineTo(-0.16, 0.66)
    .lineTo(-0.16, 0.012)
    .closePath();
  put(pressed(fascia, 0.004, far ? 0 : 0.0006), graphite, 0, 0, 0.175);
  block(0x19191e, 0, 0.023, 0.172, 0.317, 0.023, 0.006, 0.001);
  const door = new THREE.Shape()
    .moveTo(-0.156, 0.036)
    .lineTo(0.156, 0.036)
    .lineTo(0.156, 0.655)
    .lineTo(-0.156, 0.655)
    .closePath();
  door.holes.push(
    new THREE.Path()
      .moveTo(-0.028, 0.619)
      .absarc(0.028, 0.607, 0.012, quarter, -quarter, true)
      .absarc(-0.028, 0.607, 0.012, -quarter, quarter, true)
      .closePath(),
  );
  put(pressed(door, 0.004, far ? 0 : 0.0008), 0x38393e, 0, 0, 0.1725);
  for (const x of [-0.137, 0, 0.137]) {
    pin(0x505053, x, 0.742, 0.1771, 0.0037, 0.00066, 'z');
    pin(shadow, x, 0.742, 0.1775, 0.0021, 0.00028, 'z', 6);
  }
  block(black, 0, 0.802, 0.032, 0.368, 0.006, 0.28, 0.001);
  block(edge, 0, 0.827, 0.049, 0.265, 0.008, 0.18, 0.002);
  // The post is carried behind the plinth on an elbow, clear of the pan.
  block(black, 0.076, 0.814, -0.122, 0.036, 0.021, 0.073, 0.006);
  pin(black, 0.076, 0.967, -0.153, 0.018, 0.322, 'y', 28);
  pin(edge, 0.076, 1.095, -0.153, 0.019, 0.017, 'y', 28);
  pin(graphite, 0.076, 1.126, -0.153, 0.02, 0.008, 'y', 28);
  block(black, 0.102, 1.061, -0.132, 0.051, 0.019, 0.033, 0.002);
  // The cable outlet and retaining screws are visible from the stock side.
  pin(black, 0, 0.643, -0.114, 0.017, 0.003, 'z');
  pin(shadow, 0, 0.643, -0.116, 0.013, 0.0015, 'z');
  for (const x of [-0.14, 0.14]) for (const y of [0.061, 0.749]) pin(black, x, y, -0.1134, 0.0033, 0.001, 'z');
}

function printer({ put, block, pin, far }) {
  // Side profile of the hinged cassette. Its back follows the label roll.
  const roll = new THREE.Shape()
    .moveTo(-0.046, 1.092)
    .lineTo(-0.046, 0.974)
    .bezierCurveTo(-0.046, 0.943, -0.075, 0.918, -0.105, 0.918)
    .lineTo(-0.128, 0.918)
    .bezierCurveTo(-0.17, 0.918, -0.203, 0.935, -0.203, 0.975)
    .bezierCurveTo(-0.203, 1.022, -0.161, 1.035, -0.14, 1.044)
    .quadraticCurveTo(-0.119, 1.054, -0.119, 1.073)
    .lineTo(-0.119, 1.092)
    .closePath();
  put(pressed(roll, 0.087, far ? 0 : 0.0016), edge, 0.156, 0, 0, 0, -quarter);
  block(graphite, 0.156, 1.033, -0.081, 0.09, 0.136, 0.073, 0.003);
  // Real apertures for the print slot and release catch.
  const face = new THREE.Shape()
    .moveTo(-0.044, 0.963)
    .lineTo(0.044, 0.963)
    .lineTo(0.044, 1.099)
    .lineTo(-0.044, 1.099)
    .closePath();
  for (const [w, y, h] of [
    [0.032, 1.049, 0.007],
    [0.026, 0.993, 0.039],
  ]) {
    face.holes.push(
      new THREE.Path()
        .moveTo(-w, y)
        .lineTo(-w, y + h)
        .lineTo(w, y + h)
        .lineTo(w, y)
        .closePath(),
    );
  }
  put(pressed(face, 0.004, far ? 0 : 0.0007), 0x343439, 0.156, 0, -0.0425);
  block(shadow, 0.156, 1.052, -0.0444, 0.067, 0.01, 0.001);
  block(0xc1bdb6, 0.156, 1.05, -0.041, 0.054, 0.0017, 0.006, 0.0005);
  block(black, 0.156, 1.013, -0.044, 0.056, 0.044, 0.003, 0.001);
  block(0x424347, 0.156, 1.018, -0.041, 0.049, 0.024, 0.006, 0.0016, -0.065);
  block(shadow, 0.156, 0.999, -0.041, 0.049, 0.011, 0.003, 0.001);
  pin(edge, 0.185, 1.101, -0.088, 0.005, 0.0015);
  pin(0x47facc, 0.173, 1.101, -0.088, 0.0022, 0.0015);
  for (const sign of [-1, 1]) {
    block(black, 0.156 + sign * 0.042, 0.989, -0.116, 0.001, 0.137, 0.0016);
    pin(black, 0.156 + sign * 0.043, 0.926, -0.091, 0.0026, 0.001, 'x');
  }
}

function monitor({ block, pin }) {
  const [x, y, z] = screen;
  const mount = (dy, dz) => [
    x,
    y + dy * Math.cos(tilt) - dz * Math.sin(tilt),
    z + dy * Math.sin(tilt) + dz * Math.cos(tilt),
  ];
  block(0x202125, ...mount(0, -0.009), 0.386, 0.242, 0.017, 0.005, tilt);
  block(black, ...mount(-0.031, -0.027), 0.104, 0.147, 0.033, 0.006, tilt);
  // Rear inspection marks use plain colour swatches, without device numbers.
  block(0xf6c339, ...mount(0.003, -0.044), 0.046, 0.018, 0.001, 0, tilt);
  block(edge, ...mount(0.003, -0.0446), 0.013, 0.004, 0.0004, 0, tilt);
  block(0xc8c6ba, x - 0.151, y - 0.096, z + 0.024, 0.056, 0.012, 0.001, 0, tilt);
  pin(edge, x, 1.126, -0.115, 0.014, 0.115, 'x');
  for (const s of [-1, 1]) pin(black, x + s * 0.058, 1.126, -0.115, 0.01, 0.002, 'x');
  block(black, 0.043, 1.119, -0.135, 0.089, 0.016, 0.051, 0.005);
  block(edge, 0.166, 1.114, -0.138, 0.205, 0.009, 0.042, 0.003, 0, -0.28);
  block(black, 0.25, 1.121, -0.104, 0.107, 0.01, 0.044, 0.003);
  block(black, ...ticket, 0.109, 0.159, 0.014, 0.002, -0.173);
  block(0x0b0b0f, 0.252, 1.2014, -0.0856, 0.098, 0.147, 0.001, 0, -0.173);
}

function glass(w, h, radius, left, top, width, height) {
  const a = w / 2,
    b = h / 2;
  const outline = new THREE.Shape()
    .moveTo(-a + radius, -b)
    .lineTo(a - radius, -b)
    .quadraticCurveTo(a, -b, a, -b + radius)
    .lineTo(a, b - radius)
    .quadraticCurveTo(a, b, a - radius, b)
    .lineTo(-a + radius, b)
    .quadraticCurveTo(-a, b, -a, b - radius)
    .lineTo(-a, -b + radius)
    .quadraticCurveTo(-a, -b, -a + radius, -b);
  const geo = new THREE.ShapeGeometry(outline, 5);
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(
      i,
      (left + width * (0.5 + position.getX(i) / w)) / 1920,
      1 - (top + height * (0.5 - position.getY(i) / h)) / 1000,
    );
  }
  return geo;
}

const bodies = [false, true].map((far) =>
  assembly(
    'Balance · socle et terminal',
    (p) => {
      cabinet(p);
      printer(p);
      monitor(p);
    },
    far,
  ),
);
const base = assembly('Plateforme de la balance', ({ block }) => {
  block(0xb9b5af, 0, 0.815, 0.032, 0.376, 0.02, 0.287, 0.003);
  block(0x97938c, 0, 0.831, 0.056, 0.31, 0.01, 0.209, 0.003);
});
const pans = [weighingPan(), weighingPan(true)];
const display = glass(0.381, 0.237, 0.0054, 2, 2, 1596, 996);
const specimen = glass(0.061, 0.107, 0.001, 1615, 17, 290, 550);
display.name = 'FreshWay · choix du contenant';
specimen.name = 'Étiquette témoin';

export function makeScale(m, sample = false) {
  const model = new Model();
  model.put(base, m.scaleSteel, origin);
  model.put(display, m.scaleScreen, screen, undefined, [tilt, 0, 0]);
  if (sample) {
    model.put(specimen, m.scaleScreen, [0.25, 1.199, -0.084], undefined, [-0.173, 0, -0.049], 0xe1dddb);
  }
  const group = model.finish('Balance');
  const detail = new THREE.LOD();
  for (const [i, body] of bodies.entries()) {
    const part = new Model();
    part.put(body, m.scaleBody, origin);
    part.put(pans[i], m.scaleSteel, origin);
    const level = part.finish('Socle et plateau');
    level.visible = i === 0;
    detail.addLevel(level, i * 3.45, 0.08);
  }
  group.add(detail);
  return group;
}

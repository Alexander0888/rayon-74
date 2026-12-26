import * as THREE from 'three';
import { Model, cylinder, lathe, plane, tubes } from '../../model.js';
import { brushed } from './materials.js';

const pod = lathe([[0, 0], [.0183, 0], [.0183, .002], [.0153, .003], [.0132, .022],
  [.0121, .025], [.0101, .027], [.006, .0277], [0, .0277]], 16);
pod.name = 'Capsule de café';
const colours = [0x814b35, 0xbd8033, 0x73311e, 0xad4d26, 0x83302e, 0x312125, 0x454441, 0x252322,
  0x363038, 0x2e3640, 0x504f56, 0x214c72, 0x426b65, 0x323945, 0x2c3435, 0x424045, 0x3a343a,
  0x20212a, 0x873b35, 0xb14c29, 0x935024, 0xca893a, 0x67361f];

// Extrude a front elevation. A bevel on the front is independent of the
// corner radius of the die-cast side pieces.
function housing(width, bottom, top, depth, r0, r1) {
  const x = width / 2;
  const s = new THREE.Shape();
  s.moveTo(-x + r0, bottom);
  s.lineTo(x - r0, bottom);
  s.quadraticCurveTo(x, bottom, x, bottom + r0);
  s.lineTo(x, top - r1);
  s.quadraticCurveTo(x, top, x - r1, top);
  s.lineTo(-x + r1, top);
  s.quadraticCurveTo(-x, top, -x, top - r1);
  s.lineTo(-x, bottom + r0);
  s.quadraticCurveTo(-x, bottom, -x + r0, bottom);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSegments: 2,
    curveSegments: 7, bevelSize: .004, bevelThickness: .005 });
}

function monogram(m) {
  return m.print(384, 384, (ctx) => {
    ctx.fillStyle = '#faffff';
    ctx.fillRect(14, 14, 356, 13);
    ctx.beginPath();
    ctx.moveTo(14, 14); ctx.lineTo(29, 14); ctx.lineTo(21, 331);
    ctx.moveTo(370, 14); ctx.lineTo(355, 14); ctx.lineTo(364, 331);
    ctx.fill();
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(75, 103);
      ctx.bezierCurveTo(158, 94, 201, 182, 238, 204);
      ctx.lineTo(238, 132); ctx.lineTo(263, 132); ctx.lineTo(263, 246);
      ctx.bezierCurveTo(211, 232, 138, 121, 75, 103); ctx.fill();
      ctx.translate(384, 355);
      ctx.rotate(Math.PI);
    }
  }, 1.46);
}

export function coffee(m) {
  const unit = new Model();
  const gold = brushed(m, 0xb2956f);
  const fascia = m.paint(0x4b3731, .39, .15);
  const light = m.material({ color: 0xfff1bd, emissive: 0xffeebf, emissiveIntensity: 1.28 });
  unit.box(m.charcoal, [0, .037, -.021], [.82, .074, .469]);
  unit.box(m.steel, [0, .057, -.01], [.868, .035, .492]);
  unit.put(housing(1.024, .077, 1.455, .458, .097, .101), gold, [0, 0, -.292]);
  unit.put(housing(1.024, .077, .753, .112, .097, .022), gold, [0, 0, .165]);
  unit.put(housing(.923, .129, .749, .013, .064, .011), gold, [0, 0, .277]);
  unit.put(plane, monogram(m), [0, .432, .296], [.24, .24, 1]);
  const arc = [];
  for (const side of [-1, 1]) {
    const edge = [[.395, .122, .29], [.427, .126, .29], [.448, .139, .29], [.46, .161, .29],
      [.464, .187, .29], [.464, .754, .29], [.464, .766, .282], [.464, .766, .189],
      [.464, .774, .178], [.464, 1.338, .178], [.46, 1.367, .178], [.449, 1.385, .178],
      [.426, 1.398, .178], [.398, 1.401, .178]].map(([x, y, z]) => [side * x, y, z]);
    arc.push(...(side < 0 ? edge.reverse() : edge));
    unit.box(m.satin, [side * .485, .792, .231], [.046, .024, .1]);
    unit.box(gold, [side * .488, .78, .225], [.052, .039, .118]);
    for (let i = 0; i < 6; i++) unit.box(m.dark, [side * .158, 1.4597, -.142 + i * .012], [.079, .002, .006]);
  }
  for (const [mat, radius] of [[m.dark, .0063], [light, .0036]]) {
    const forward = mat === light ? .0057 : 0;
    unit.put(tubes([[...arc, arc[0]].map(([x, y, z]) => [x, y + (z === .282 ? forward : 0),
      (z < .20 ? .22 : z) + forward])], radius, 7),
      mat, [0, 0, 0]);
  }
  // Lit channel, two rows of 23 individual flanged aluminium samples.
  unit.box(m.frame, [0, .76, .218], [.925, .034, .14]);
  unit.box(gold, [0, .771, .229], [.919, .014, .121]);
  unit.box(m.charcoal, [-.352, .78, .235], [.138, .005, .068]);
  unit.box(m.iron, [-.352, .782, .235], [.122, .006, .053]);
  unit.box(m.cool, [0, .82, .174], [.914, .091, .013]);
  for (const [i, tint] of colours.entries()) {
    const x = (i - 11) * .0393;
    for (let j = 0; j < 2; j++) {
      unit.put(pod, m.foil, [x, .799 + j * .042, .18], undefined, [Math.PI / 2, 0, 0], j && i === 11 ? 0x222632 : tint);
    }
    if (x >= -.269) unit.put(cylinder, m.film, [x, .779, .219], [.016, .001, .026], undefined, tint);
  }
  unit.box(m.glass, [0, .82, .212], [.918, .092, .002]);
  for (const y of [.778, .865]) unit.box(m.steel, [0, y, .207], [.92, .008, .012]);
  unit.put(housing(.916, .868, 1.396, .043, .004, .063), fascia, [0, 0, .169]);
  unit.box(m.frame, [-.071, 1.082, .217], [.572, .325, .012]);
  m.decal(unit, 3, [-.071, 1.082, .224], .557, .31);
  m.decal(unit, 19, [0, 1.315, .218], .465, .128);
  m.decal(unit, 22, [-.405, 1.082, .218], .091, .301);
  // Payment terminal, card reader, ticket aperture and contactless pad.
  unit.box(m.iron, [.277, 1.171, .237], [.096, .151, .041]);
  m.decal(unit, 7, [.277, 1.171, .258], .089, .142);
  for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
    unit.box(m.film, [.249 + col * .018, 1.115 + row * .016, .26], [.014, .012, .004]);
  }
  m.decal(unit, 15, [.388, 1.187, .218], .103, .113);
  unit.box(m.iron, [.389, 1.099, .219], [.103, .006, .005]);
  unit.box(m.satin, [.278, 1.009, .226], [.091, .078, .02]);
  unit.box(m.iron, [.278, 1.009, .238], [.071, .011, .007]);
  unit.box(m.steel, [.273, 1.023, .244], [.039, .017, .019]);
  unit.box(m.steel, [.273, .993, .244], [.039, .017, .019]);
  unit.box(m.satin, [.389, .966, .223], [.091, .084, .011]);
  m.decal(unit, 23, [.389, .966, .229], .087, .08);
  unit.put(cylinder, m.iron, [.275, .916, .219], [.009, .006, .009], [Math.PI / 2, 0, 0]);
  unit.box(m.satin, [0, 1.91, -.231], [.878, .904, .063]);
  m.decal(unit, 0, [0, 1.91, -.1985], .863, .89);
  return unit;
}

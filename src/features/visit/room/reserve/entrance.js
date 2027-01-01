import * as THREE from 'three';
import { Model, cylinder, plane, rounded } from '../../model.js';
import { juiceRecess } from './alcove.js';
import { exitPanel } from '../kit.js';
import { gate, button, gateMotion } from './layout.js';
import { curtainMaterial, mistMaterial, steelMaterial } from './surfaces.js';

const quarter = Math.PI / 2;

function control(frame, m, stock) {
  const base = frame.child([button.x, button.y, 0]);
  base.put(rounded, m.frame, [0, 0, 0.027], [0.095, 0.095, 0.054]);
  base.put(rounded, m.satin, [0, 0, 0.057], [0.096, 0.096, 0.012]);
  base.put(cylinder, m.frame, [0, 0.0475, 0.027], [0.011, 0.001, 0.011]);
  for (const x of [-0.037, 0.037]) for (const y of [-0.037, 0.037]) {
    base.put(cylinder, m.frame, [x, y, 0.063], [0.0057, 0.003, 0.0057], [quarter, 0, 0]);
    for (const angle of [0.35, 0.35 + quarter]) {
      base.box(m.plain, [x, y, 0.0646], [0.006, 0.0014, 0.0003], [0, 0, angle], 0x08080a);
    }
  }
  base.put(cylinder, m.frame, [0, 0, 0.065], [0.046, 0.006, 0.046], [quarter, 0, 0]);
  const black = stock.material({ color: 0x090a10, roughness: 0.19, metalness: 0.28,
    clearcoat: 1, clearcoatRoughness: 0.105, envMapIntensity: 1.8 }, true);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, quarter), black);
  cap.name = 'Bouton de la réserve';
  cap.rotation.x = quarter;
  cap.scale.set(0.0445, 0.041, 0.0445);
  cap.position.set(button.x, button.y, button.z - 0.041);
  return cap;
}

const cheek = new THREE.BoxGeometry(0.004, 0.28, 0.096);
const points = cheek.attributes.position;
for (let i = 0; i < points.count; i++) {
  if (points.getY(i) > 0 && points.getZ(i) > 0) points.setZ(i, 0.006);
}
cheek.computeVertexNormals();

function protectiveFoot(frame, steel, m, x) {
  const foot = frame.child([x, 0, 0]);
  foot.box(steel, [0, 0.005, 0.069], [0.166, 0.01, 0.138]);
  for (const dx of [-0.061, 0.061]) {
    foot.put(cylinder, steel, [dx, 0.013, 0.119], [0.009, 0.006, 0.009]);
    foot.put(cylinder, m.frame, [dx, 0.016, 0.119], [0.003, 0.0005, 0.003]);
  }
  // Open folded guard with a sloping front and a return on each side.
  foot.box(steel, [0, 0.15, 0.077], [0.13, 0.283, 0.004], [-0.149, 0, 0]);
  for (const dx of [-0.063, 0.063]) foot.put(cheek, steel, [dx, 0.15, 0.048]);
}

function wallLight(m, color, intensity) {
  return m.print(128, 128, (ctx) => {
    const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, color);
    fade.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 128);
  }, intensity);
}

function portal(group, m, stock, room, steel) {
  const { doorway: w, ceiling: top } = room;
  const h = gate.height;
  const frame = new Model();
  const shade = wallLight(m, '#0c0912c9', 0);
  frame.box(m.charcoal, [-w / 2, (top + h) / 2, -0.09], [w, top - h, 0.18]);
  for (const s of [-1, 1]) {
    const edge = s < 0 ? -w : 0;
    frame.box(steel, [edge + s * 0.027, h / 2, 0.003], [0.054, h, 0.006]);
    frame.box(steel, [edge - s * 0.003, h / 2, -0.051], [0.006, h, 0.112]);
    frame.box(m.frame, [edge - s * 0.008, h / 2, gate.z], [0.016, h, 0.024]);
    frame.box(steel, [edge - s * 0.003, h / 2, -0.1535], [0.006, h, 0.053]);
    protectiveFoot(frame, steel, m, edge + s * 0.048);
    frame.put(plane, shade, [edge + s * 0.048, 0.0105, 0.024], [0.37, 0.49, 1], [-quarter, 0, 0]);
    frame.put(cylinder, m.charcoal, [edge + s * 0.145, 2.4, 0.001], [0.044, 0.003, 0.044], [quarter, 0, 0]);
  }
  frame.box(m.frame, [-w / 2, h - 0.009, gate.z], [w, 0.018, 0.038]);
  frame.box(m.tile, [-w - 0.201, 1.65, 0.014], [0.089, 0.089, 0.028]);
  const sign = frame.child([-w + 0.23, 2.68, 0.044], undefined, [1.22, 1.22, 1.22]);
  exitPanel(sign, m, 0, 0, 0);
  sign.box(m.led, [0, -0.1435, 0], [0.41, 0.005, 0.036]);
  frame.box(m.frame, [-w + 0.23, 2.99, 0.012], [0.025, 0.62, 0.024]);
  frame.put(plane, wallLight(m, '#d5e9ff3d', 0.45), [-w + 0.23, 2.49, 0.001], [0.88, 0.34, 1]);
  frame.put(plane, shade, [button.x + 0.006, button.y - 0.013, 0.007], [0.189, 0.205, 1]);
  const cap = control(frame, m, stock);
  group.add(frame.finish('Seuil et issue de secours', false), cap);
  return cap;
}

function passage(group, m, place, stock, w) {
  const depth = -gate.end - 0.18, mid = gate.end + depth / 2, h = gate.height;
  const mist = mistMaterial(stock);
  const lining = new Model();
  for (const s of [-1, 1]) {
    const edge = s < 0 ? -w : 0;
    const wall = new Model();
    wall.box(m.charcoal, [0, h / 2, 0], [0.06, h, depth]);
    place(s < 0 ? 'reserve-left' : 'reserve-right', wall, { x: edge + s * 0.03, z: mid },
      0.06, depth, h, { fixed: true });
    lining.put(plane, mist, [edge - s * 0.001, h / 2, mid], [depth, h, 1], [0, -s * quarter, 0]);
  }
  const end = new Model();
  end.box(m.charcoal, [0, h / 2, 0], [w, h, 0.09]);
  place('reserve-end', end, { x: -w / 2, z: gate.end - 0.045 }, w, 0.09, h, { fixed: true });
  lining.put(plane, mist, [-w / 2, h / 2, gate.end + 0.001], [w, h, 1]);
  for (const s of [-1, 1]) {
    lining.put(plane, mist, [-w / 2, s < 0 ? 0.011 : h, mid], [w, depth, 1], [s * quarter, 0, 0]);
  }
  const fog = lining.finish('Brume de la réserve', false);
  fog.renderOrder = -2;
  group.add(fog);
}

export function createEntrance(group, m, place, stock, room) {
  const { doorway: w, ceiling: top, pivot } = room;
  // Keep the extended Crèmerie wall 1 mm inside the floor despite rounding.
  const left = room.bounds.left + 0.001, right = pivot + 1.09;
  for (const [id, a, b] of [['cream-wall', left, -w], ['door-wall', 0, right]]) {
    const wall = new Model();
    const center = (b + a) / 2;
    wall.box(m.charcoal, [0, top / 2, 0], [b - a, top, 0.18]);
    const edge = b === -w ? -w - 0.048 : 0.048;
    const overhangs = [{ x: edge - center, z: 0.139, w: 0.14, d: 0.098, height: 0.29 }];
    if (id === 'door-wall') overhangs.push({
      x: button.x - center, z: 0.09 + button.z / 2, w: 0.096, d: button.z, base: button.y - 0.048, height: button.y + 0.048,
    });
    place(id, wall, { x: center, z: -0.09 }, b - a, 0.18, top, { fixed: true, overhangs });
  }
  const steel = steelMaterial(stock);
  juiceRecess(place, m, pivot, top, steel);
  const cap = portal(group, m, stock, room, steel);
  passage(group, m, place, stock, w);
  const curtain = new THREE.Mesh(plane, curtainMaterial(stock));
  curtain.name = 'Rideau souple';
  const rail = new THREE.Group();
  rail.add(curtain);
  // Wind the upper portion out of view without stretching the window.
  function lift(distance) {
    const height = gate.height - distance;
    curtain.scale.set(w - 0.024, height, 1);
    curtain.position.y = distance + height / 2;
    curtain.material.map.repeat.y = height / gate.height;
    curtain.visible = height > 0;
  }
  lift(0);
  const motion = gateMotion(lift, (press) => { cap.position.z = button.z - 0.041 - 0.009 * press; });
  place('reserve', rail, { x: -w / 2, z: gate.z }, w, 0.048, gate.height,
    { fixed: true, proxy: curtain, isOpen: motion.isOpen });
  return {
    ...motion,
    // An empty spot behind the wall is not necessarily reachable from the shop.
    canStart(x, z) {
      return z >= 0 || x > right || (motion.isOpen() && x > -w && x < 0 && z > gate.end);
    },
  };
}

import * as THREE from 'three';
import { copySubject } from '../../focus/subject.js';
import { cartAssembly, wheels } from './assembly.js';
import { workshop } from './workshop.js';
import { cartSound } from './sound.js';
import { deck } from './layout.js';
import { automaticCart } from './explode/index.js';

const { smoothstep, smootherstep } = THREE.MathUtils;
const settings = Object.freeze({
  desaturation: .84, darkness: .54, blur: 4.6, duration: 2.6,
  lighting: 1, amplitude: .012, frequency: .17, size: .855,
});

export function cartTarget(source, label, release = resource => resource.dispose()) {
  const triggers = [], selections = new Map();
  const profile = { settings, maxZoom: 30, grounded: true, createSound: cartSound, release };
  source.traverse(mesh => {
    if (mesh.userData.parts?.some(id => id.startsWith('wheel/'))) triggers.push(mesh);
  });
  for (const { id } of wheels) {
    selections.set(id, {
      id: 'charrette', source, label, profile, wheel: id, visibleOnly: true, createAction: automaticCart,
      angle: [.245, -.58, 0], createSubject: ({ source, camera }) => inspectionModel(source, id, camera, release),
    });
  }
  return {
    source, triggers,
    forWheel: id => selections.get(id),
    resolve({ object, instanceId }) {
      const owner = object.userData.parts[instanceId];
      return selections.get(owner.split('/', 2).join('/'));
    },
  };
}

// Integrated velocity. The wheels stay planted for the latch, accelerate
// smoothly, then coast to a complete stop, well after the lift has ended.
export function wheelAngle(t) {
  const ramp = .18, coast = 1.52;
  const u = THREE.MathUtils.clamp((t - .158) / ramp, 0, 1);
  const v = THREE.MathUtils.clamp((t - .158 - ramp) / coast, 0, 1);
  return 1.68 * (ramp * (u ** 3 - .5 * u ** 4) + coast * (v - v ** 3 + .5 * v ** 4));
}

function inspectionModel(source, wheel, camera, release) {
  const copy = copySubject(source, release);
  for (const node of [...copy.model.children]) if (node.userData.floorContact) node.removeFromParent();
  const stock = copy.model.getObjectByName('Fruits de la charrette');
  const eye = camera ? source.worldToLocal(camera.position.clone()) : null;
  const detail = workshop(stock, wheel, eye);
  const assembly = cartAssembly(stock);
  let elapsed = 0, last = 0, strain = 0;
  const adjust = new THREE.Matrix4();
  function update({ progress: p, phase, dt, reduced, paused, action }) {
    if (action?.cart) {
      detail.update(p,phase,reduced,action);
      return false;
    }
    if (phase === 'opening') elapsed = 0;
    if (phase === 'inspect' && !paused && !reduced) elapsed = Math.min(.9, elapsed + dt / settings.duration);
    const angle = reduced ? 0 : wheelAngle(p + elapsed * smoothstep(p, .24, 1));
    const dip = Math.sin(Math.PI * smoothstep(p, 0, .112)) ** 2;
    const compression = reduced ? 0 : .003 * smootherstep(p, .085, .24) - .0045 * dip;
    stock.position.y = deck + compression;
    if (angle !== last || strain !== compression) {
      for (const { id } of wheels) assembly.spin(id, angle, -compression);
      if (strain !== compression) {
        adjust.makeTranslation(0, -compression, 0);
        for (const side of ['left', 'right']) assembly.pose('axle/' + side, compression ? adjust : null);
        const extension = compression / .395;
        adjust.makeScale(1, 1 + extension, 1).setPosition(0, -.793 * extension, 0);
        for (const side of ['front', 'rear']) assembly.pose('spring/' + side, compression ? adjust : null);
      }
      last = angle;
      strain = compression;
    }
    detail.update(p, phase, reduced);
    return !paused && !reduced && phase === 'inspect' && elapsed < .86;
  }
  return {
    model: copy.model, assembly, update,
    wheelSpeed() {
      if (last === 0) return 0;
      const t = 1 + elapsed;
      return (wheelAngle(t+.001) - wheelAngle(t)) / (.001 * settings.duration);
    },
    detail(near) { detail.select(near); copy.detail(near); },
    dispose() { detail.dispose(release); copy.dispose(); },
  };
}

import * as THREE from 'three';
import { specimen, fruitParts } from './specimen.js';
import { isolate, withoutFruit } from './isolate.js';
import { coast, flight, movement } from './movement.js';
import { leafSound } from './sound.js';
import { createPeeling } from './peelAction.js';

export const settings = Object.freeze({
  desaturation: .76, darkness: .57, blur: 5.4, duration: 2.3,
  lighting: 1, amplitude: 0, frequency: 0, size: .85,
  azimuth: -57, elevation: 45, softness: 1.08, relief: 1, transmission: 1,
});

const angle = [.39, .899, -.051, 'ZXY'];
const profile = {
  settings, maxZoom: 12, fruit: true, createSound: leafSound,
  lightRange: [.113, .795], shelfUntil: .14, landing: .142,
};
const keys = ['peel', 'calyx', 'twig', 'leaf0', 'leaf1', 'leaf2'];

// Register the original only. A copied crate can have the same serialised
// part names but can never own these meshes or these gesture identities.
export function clementineTarget(root, label) {
  const source = root.getObjectByName(specimen.crate);
  const lod = source?.children.find(item => item.isLOD);
  if (!lod) return;
  const levels = lod.levels.map(({ object }) => ({ object, parts: fruitParts(object) }));
  if (!levels.length || levels.some(({ parts }) => keys.some(key => !parts[key]))) return;
  const choices = [0, 1, 2].map(leaf => ({
    id: specimen.id, source, label, profile, angle, leaf, visibleOnly: true,
    createAction: createPeeling,
    createSubject({ signal, redraw }) {
      const { parts } = levels.find(({ object }) => object.visible) ?? levels[0];
      return inspection(source, lod, parts, leaf, signal, redraw);
    },
  }));
  const leaves = new Map();
  for (const level of levels) {
    const meshes = new Set();
    for (const choice of choices) {
      const { mesh, index } = level.parts['leaf' + choice.leaf];
      meshes.add(mesh);
      if (!leaves.has(mesh)) leaves.set(mesh, new Map());
      leaves.get(mesh).set(index, choice);
    }
    level.triggers = [...meshes];
  }
  return {
    source, samplePixel: true,
    visibleTriggers: () => lod.visible ? levels.find(({ object }) => object.visible)?.triggers ?? [] : [],
    resolve: hit => leaves.get(hit.object)?.get(hit.instanceId),
  };
}

function inspection(source, lod, parts, touched, signal, redraw) {
  const shelf = isolate(parts);
  const remainder = withoutFruit(source, lod, parts.peel.mesh.material);
  const model = new THREE.Group();
  model.name = specimen.id;
  model.add(shelf.model);
  const move = movement(shelf, touched);
  const load = new AbortController();
  signal.addEventListener('abort', () => load.abort(), { once: true });
  let detail, changed = true;
  return {
    model, basis: shelf.basis, center: new THREE.Vector3(), outline: shelf.outline,
    span: .213, fixedFrame: true, flight, direct: coast(angle), capture: remainder.capture,
    // Compose the three long blades on the diagonal of a portrait
    // viewport. Keep the key aligned with the same part of the cheek.
    roll: aspect => -.24 * (1 - THREE.MathUtils.smoothstep(aspect, .86, 1.18))
      - .22 * (1 - THREE.MathUtils.smoothstep(aspect, .48, .86)),
    blend: [.22, .391],
    cancelPreparation: () => load.abort(),
    async prepare(renderer, scene, view) {
      const { develop } = await import('./macro/index.js');
      if (load.signal.aborted) return;
      const candidate = await develop(shelf.picked, load.signal, renderer);
      if (!candidate) return;
      try {
        // compileAsync may still be polling driver programs after an early
        // Escape. Keep the candidate private until those reads have ended.
        if (load.signal.aborted) return;
        await renderer.compileAsync(candidate.model, view, scene);
        if (load.signal.aborted) return;
        candidate.model.visible = false;
        model.add(candidate.model);
        detail = candidate;
        redraw();
      } finally {
        if (detail !== candidate) candidate.dispose();
      }
    },
    get fruitModel() { return detail; },
    detail(use) {
      shelf.model.visible = !detail || !use;
      if (detail) detail.model.visible = use;
    },
    update(state) {
      changed = move(state, detail);
      detail?.update(state);
      return changed && !state.paused && !state.reduced;
    },
    get shadowChanged() { return changed; },
    dispose() {
      detail?.dispose();
      remainder.dispose();
      shelf.dispose();
    },
  };
}

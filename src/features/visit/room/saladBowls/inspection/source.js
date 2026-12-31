import * as T from 'three';
import { pieceTemplate } from '../../../groceries/stockMeshes.js';
import { variantOf } from '../recipes.js';

// The owner supplies the current batch and its actual local matrices, not
// a slot-to-variant rule. Recreate the source when replacing a stock batch.
export function inspectionSource({
  root,
  stock,
  templates,
  pieces,
  readPose,
  visible = () => true,
  accessible = () => true,
  shadow = () => {},
  clearance = () => ({ lift: 0.086, forward: 0.259 }),
}) {
  let held;
  const indexOf = (id) => pieces.findIndex((p) => p.id === id);
  function lookup(id) {
    const index = indexOf(id);
    if (index < 0) return null;
    const piece = pieces[index],
      template = pieceTemplate(templates, piece);
    root.updateWorldMatrix(true, false);
    const local = readPose(index, piece).clone();
    const world = root.matrixWorld.clone().multiply(local);
    return {
      piece,
      id,
      type: piece.type,
      index,
      variant: variantOf(piece),
      template,
      local,
      world,
      visible: held?.id !== id && visible(index, piece),
      accessible: accessible(index, piece),
      clearance: clearance(index, piece),
    };
  }
  function pick(ray, limit = Infinity) {
    if (held || !root.visible) return;
    root.updateWorldMatrix(true, true);
    const hits = [];
    let best;
    for (const [i, piece] of pieces.entries()) {
      if (!visible(i, piece)) continue;
      hits.length = 0;
      stock.raycast(i, ray, hits);
      for (const hit of hits)
        if (hit.distance < limit) {
          limit = hit.distance;
          // An unavailable lower layer occludes further targets too.
          best = accessible(i, piece) ? piece.id : null;
        }
    }
    return best ?? undefined;
  }
  function take(id) {
    const target = lookup(id);
    if (held || !target?.visible || !target.accessible) return;
    const displaced = target.local.clone().setPosition(0, -1000, 0);
    // Move every entry of just this ID outside all camera/shadow frusta.
    // Keep the old conservative bounds until the pack is back, so distant
    // shared batches do not jump to a different LOD.
    function mask(pose, show) {
      stock.set(target.index, pose);
      stock.update();
      shadow(target.index, show);
    }
    held = target;
    mask(displaced, false);
    return {
      ...target,
      restore() {
        if (held !== target) return;
        mask(target.local, true);
        held = null;
      },
    };
  }
  return {
    lookup,
    pick,
    take,
    get held() {
      return held?.id;
    },
  };
}

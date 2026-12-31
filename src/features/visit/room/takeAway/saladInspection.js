import { Matrix4, MathUtils, Vector3 } from 'three';
import { pieceTemplate } from '../../groceries/stockMeshes.js';
import { inspectionSource } from '../saladBowls/inspection/source.js';
import { cellAt, packageSize } from './saladSample.js';
import { caseProfile } from './shelves.js';

export function shelfIndex(editor, id) {
  const i = editor.ids.indexOf(id);
  const p = editor.display.pieces[i], seat = editor.positions[i];
  if (!seat || !p || p.id !== id || (p.type !== 'rampon' && p.type !== 'bianca')) return -1;
  if (editor.positions.some(other => other.slot === seat.slot && other.layer > seat.layer)) return -1;
  const model = pieceTemplate(editor.display.templates, p);
  return Number.isInteger(p.variant) && model.recipe?.type === p.type &&
    model.recipe.variant === p.variant ? i : -1;
}

// Work in the cabinet frame. The package yaw only controls which side
// shows its label. The front of the display is always local +Z.
export function extraction(pieces, positions, i, frame) {
  const p = pieces[i], seat = positions[i], size = packageSize(p);
  const { tier, level, depth, left } = cellAt(p, seat.slot);
  const y = level.y + seat.layer * size.stackStep;
  const headroom = level.y + level.clearance - y - size.height;
  const inset = size.diameter / 2 + .004;
  const barrier = tier ? level.lip - caseProfile.nose : caseProfile.glass.front;
  const rim = tier ? level.y + .044 : caseProfile.glass.top;
  const advance = depth + inset - barrier;
  // A rear bowl may have to leave the overhang before it can clear the glass.
  const under = Math.max(0, depth + inset - (level.front + level.exposed));
  const rise = Math.max(.017, rim - y + .006);
  const initial = Math.min(.086, Math.max(0, headroom - .004));
  const atRim = Math.max(0, depth - inset - (tier ? level.lip + .005 : caseProfile.glass.back));
  // A lane stays one width front to back. Its closest residents can
  // block the horizontal leg before there is enough height to pass.
  const obstructed = positions.some((other, j) => {
    const seat2 = cellAt(pieces[j], other.slot);
    if (seat2.tier !== tier || seat2.left !== left || seat2.depth >= depth) return false;
    const item = packageSize(pieces[j]);
    return level.y + other.layer * item.stackStep + item.height + .004 > y + initial;
  });
  const blocked = obstructed || (initial < rise && under >= atRim && under > 0);
  // Behind a stack, use a short vertical lift and dissolve in place into
  // the foreground shot. Never drag a package through a closer lid.
  const lift = blocked ? Math.min(.02, initial) : under ? initial : Math.max(rise, .052);
  const forward = blocked ? 0 : advance;
  const slide = !blocked && under && lift < rise ? under : 0;
  const axis = new Vector3(0, 0, 1).transformDirection(frame);
  const ease = MathUtils.smootherstep;
  return {
    lift, forward, headroom, blocked,
    place(world, t) {
      const up = lift * ease(t, 0, .45) + (slide ? (rise-lift)*ease(t,.65,.8) : 0);
      const dz = slide ? slide * ease(t,.45,.65) + (forward-slide) * ease(t,.8,1) :
        forward * ease(t,.45,1);
      return world.clone().setPosition(new Vector3().setFromMatrixPosition(world)
        .addScaledVector(axis,dz).setY(world.elements[13]+up));
    },
  };
}

// Rebind on every pickup. Copy/remove/import can change both the physical
// indices and their instanced mesh slots while leaving the ID untouched.
export function fridgeSource(editor, camera, canvas) {
  const { display, positions } = editor;
  const { root, stock, pieces, templates, readPose } = display;
  const contact = new Matrix4();
  return inspectionSource({
    root, stock, pieces, templates, readPose,
    visible: (i,p) => root.visible && editor.ids[i] === p.id && (p.type === 'rampon' || p.type === 'bianca'),
    accessible: (i,p) => editor.positions === positions && display.stock === stock && shelfIndex(editor,p.id) === i,
    clearance: i => extraction(pieces,positions,i,root.matrixWorld),
    shadow(i, show) {
      const pad = display.shadow(i);
      if (!show) pad.getMatrixAt(i,contact);
      pad.setMatrixAt(i,show ? contact : new Matrix4().makeScale(0,0,0));
      pad.instanceMatrix.needsUpdate = true;
      display.prepareView(camera,canvas.height,show ? undefined : i);
    },
  });
}

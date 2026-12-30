import { panelJoints, saladShelves } from './shelves.js';

// Only the seven narrow neighbours beyond the baskets are still fixed.
// All salad packages, even provisional ones, live in the editor stock.
export function adjacentBoxes(model, m) {
  for (let i = 0; i < 7; i++) {
    const item = model.child([panelJoints[2] - .074 - i * .130, saladShelves[0].y, -.142]);
    item.box(m.frame, [0,.027,0], [.114,.054,.15]);
    item.box(m.pack, [0,.060,0], [.124,.012,.160], undefined, 0x948f83);
  }
}

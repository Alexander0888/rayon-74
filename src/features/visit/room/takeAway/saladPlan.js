import { cellAt, packageSize, slotId, stackLimit } from './saladSample.js';
import { canStack, lanesFor, moveOne, openCells } from './saladMoves.js';
import { saladShelves, formats } from './shelves.js';

// A plan is a view of the actual stock, including the lower layers and
// hidden rows. No second arrangement or mutable set of permissions.
export function saladPlan(pieces, positions, index) {
  const chosen = pieces[index];
  const lanes = lanesFor(pieces,positions);
  const empty = chosen ? openCells(pieces,positions,chosen) : [];
  const levels = saladShelves.map((level,tier) => {
    const width = Math.round(1000*level.width);
    const cells = [];
    function add(left, format, row, stack) {
      const slot = slotId(tier,left,row);
      const items = stack.map(i => {
        const { type, variant, id } = pieces[i];
        return {
          type, variant, id,
          swap: !!chosen && !!moveOne(pieces,positions,index,{ slot, other:i }),
          stack: !!chosen && canStack(pieces,positions,index,i),
        };
      });
      const max = stack.length ? stackLimit(pieces[stack[0]],level) : 0;
      cells.push({ slot, left, row, items, max, format });
    }
    for (const lane of lanes[tier]) {
      lane.rows.forEach((stack,row) => {
        if (stack.length || !chosen || lane.format !== packageSize(chosen).format) {
          add(lane.left,lane.format,row,stack);
        }
      });
    }
    for (const cell of empty) if (cell.tier === tier) add(cell.left,cell.format,cell.row,[]);
    cells.sort((a,b) => a.left - b.left || a.row - b.row);
    let column = 0;
    for (const [i, cell] of cells.entries()) {
      if (cells[i-1]?.left !== cell.left) column++;
      cell.column = column;
      cell.width = Math.round(1000*formats[cell.format].width);
      cell.pitch = Math.round(1000*formats[cell.format].pitch);
      cell.free = !cell.items.length && !!chosen && packageSize(chosen).format === cell.format;
    }
    const depth = Math.round(1000*Math.max(...Object.keys(formats).map(f => level.rows[f]*formats[f].pitch)));
    return { tier, width, depth, cells, rows:level.rows, maxLarge:level.maxLarge };
  });
  const tier = chosen ? cellAt(chosen,positions[index].slot).tier : undefined;
  return { tier, levels };
}

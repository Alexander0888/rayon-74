import { bundle, onPeel, onWedge } from './residue.js';
import { splitGrid } from './chart.js';
import { laminate } from './wall.js';
import { wedgeGrid, wedges } from './wedges.js';

self.onmessage = ({ data: { skin, radii } }) => {
  const cut = splitGrid(skin);
  const { inside, wall } = laminate(cut);
  const sections = wedges.map(w => wedgeGrid(w,radii));
  const core = bundle(), floss = onPeel(skin);
  const veins = sections.map((data,i) => onWedge(wedges[i],data));
  const buffers = [cut,wall,core,floss,...sections,...veins].flatMap(o => Object.values(o).filter(ArrayBuffer.isView).map(a => a.buffer));
  self.postMessage({ cut, inside, wall, sections, core, floss, veins }, [inside.buffer,...buffers]);
};

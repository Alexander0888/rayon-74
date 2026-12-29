import { pulpMap } from './pulp.js';
import { bundle, onPeel, onWedge } from './residue.js';
import { normals, shapeNormals } from './gradients.js';
import { splitGrid } from './chart.js';
import { laminate } from './wall.js';
import { wedgeGrid, wedges } from './wedges.js';

self.onmessage = ({ data: { skin, radii } }) => {
  const cut = splitGrid(skin);
  const { inside, wall } = laminate(cut);
  wall.normal = normals(wall);
  const sections = wedges.map(w => shapeNormals(wedgeGrid(w,radii)));
  const core = bundle(), floss = onPeel(skin);
  const veins = sections.map((data,i) => onWedge(wedges[i],data));
  const pulp = pulpMap(wedges.length);
  const buffers = [cut,wall,core,floss,pulp,...sections,...veins].flatMap(o => Object.values(o).filter(ArrayBuffer.isView).map(a => a.buffer));
  self.postMessage({ cut, inside, wall, sections, core, floss, veins, pulp }, [inside.buffer,...buffers]);
};

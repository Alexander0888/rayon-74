import { plane } from '../../../model.js';
import { saladShelves, caseProfile } from '../shelves.js';
import { labelUV } from './labels.js';

const notes = {
  traiteur:[
    [0,2.455,'ticket'], [0,2.932,'ticket'], [0,3.119,'t-shells',true], [0,3.655,'ticket'], [0,4.171,'t-beef',true],
    [1,2.11,'ticket'], [1,2.61,'t-salmon'], [1,3.096,'ticket'], [1,3.218,'ticket'], [1,3.425,'ticket'],
    [1,3.551,'ticket'], [1,3.67,'ticket'], [1,4.236,'t-rice',true],
    [2,2.331,'ticket'], [2,2.592,'ticket'], [2,2.833,'ticket'], [2,3.685,'ticket'],[2,4.237,'t-noodles',true],
    [3,2.533,'t-cheese'],[3,2.932,'t-rossini'],[3,3.173,'t-blini'],
  ],
};
const printed=new Map();
function ticket(name) {
  if(!printed.has(name)) {
    const g=plane.clone(), uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setXY(i,...labelUV(name,uv.getX(i),uv.getY(i)));
    printed.set(name,g);
  }
  return printed.get(name);
}

export function menuRails(model,m,id) {
  for(const [tier,x,name,sign] of notes[id]??[]) {
    const level=saladShelves[tier];
    const edge=tier? -level.lip+.0095 : -caseProfile.glass.front+.001;
    if(sign) {
      const holder=model.child([x,tier?level.y-.024:.595,edge+.004],
        [tier?-.065:-.13,0,.053*Math.sin(x*8)]);
      holder.box(m.frame,[0,0,0],[.094,.068,.003]);
      holder.box(m.brushed,[0,.026,-.0025],[.018,.009,.004]);
      holder.put(ticket(name),m.inscription,[0,0,.0016],[.093,.067,1]);
    } else {
      model.put(ticket(name),m.inscription,[x,tier?level.y-.016:.5556,tier?edge:.051],
        [.063,.029,1],[tier?0:-Math.PI/2,0,0]);
    }
  }
}

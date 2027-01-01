import { cylinder, plane, printFace } from '../../../model.js';
import { saladShelves, caseProfile } from '../shelves.js';
import { labelUV } from './labels.js';

const notes = {
  'emporter-plats-cote':[[0,.237,'ticket'],[0,.572,'ticket'],[0,1.143,'ticket'],[1,.817,'ticket']],
  'emporter-angle-salades':[[0,.345,'ticket'],[0,.716,'ticket']],
  'emporter-angle-desserts':[
    [0,.38,'ticket'],[0,.61,'ticket'],[0,.78,'ticket'],[0,.876,'ticket'],
    [1,.439,'ticket'],[1,.571,'ticket'],[2,.587,'ticket'],[3,.569,'ticket'],
  ],
  'emporter-conveniences':[
    ...[.168,.394,.707,1.293,1.484,1.58].map(x=>[0,x,'ticket']),
    ...[.346,.598,.843,1.051,1.315,1.505,1.663].map(x=>[1,x,'ticket']),
    ...[.344,.512,.713,.889,1.133,1.306,1.459,1.581].map(x=>[2,x,'ticket']),
    ...[.482,.669,.871,1.062,1.23,1.417,1.555].map(x=>[3,x,'ticket']),
  ],
  traiteur:[
    [3,5.315,'t-crumble',true],
    [0,2.455,'ticket'], [0,2.932,'ticket'], [0,3.119,'t-shells',true], [0,3.655,'ticket'], [0,4.171,'t-beef',true],
    [0,4.353,'t-crevettes',true],[0,4.536,'t-doux',true],[0,4.711,'t-citron',true],[0,4.884,'t-singapour',true],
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
  if(id==='traiteur') {
    const post=model.child([4.592,saladShelves[3].y,-.685],[0,.21,0]);
    post.put(cylinder,m.frame,[0,.0015,0],[.031,.003,.031]);
    post.put(cylinder,m.frame,[0,.051,0],[.002,.101,.002]);
    post.box(m.frame,[0,.103,0],[.094,.077,.004]);
    post.put(ticket('t-local'),m.inscription,[0,.103,printFace(.004)],[.093,.076,1]);
  }
  for(const [tier,x,name,sign] of notes[id]??[]) {
    const level=saladShelves[tier];
    const edge=tier? -level.lip+.0095 : -caseProfile.glass.front+.001;
    if(sign) {
      const holder=model.child([x,tier?level.y-.024:.619,edge+(tier?.004:.0085)],
        [tier?-.065:-.13,0,.053*Math.sin(x*8)]);
      holder.box(m.frame,[0,0,0],[.094,.068,.003]);
      holder.box(m.brushed,[0,.026,-.0025],[.018,.009,.004]);
      if(!tier)model.box(m.brushed,[x,.621,.081],[.014,.013,.006]);
      holder.put(ticket(name),m.inscription,[0,0,printFace(.003)],[.093,.067,1]);
    } else {
      model.put(ticket(name),m.inscription,[x,tier?level.y-.016:.5556,tier?edge:.051],
        [.063,.029,1],[tier?0:-Math.PI/2,0,0]);
    }
  }
}

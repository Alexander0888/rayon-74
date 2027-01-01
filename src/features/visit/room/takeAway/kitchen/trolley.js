import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Vector2 } from 'three';
import { cylinder, lathe, tau } from '../../../model.js';
import { bevel, caster, flat, frame, hoop, line, shadow, soft } from './tools.js';
import { crate } from './storage.js';

function pan(h) {
  const vertices=[],index=[];
  let start;
  for(const [w,d,y] of [[.001,.001,0],[.277,.367,0],[.296,.385,.005],[.304,.39,.015],
    [.321,.417,h-.008],[.33,.427,h-.005],[.353,.45,h-.005],[.355,.451,h],
    [.327,.425,h],[.316,.412,h-.008],[.297,.385,.015],[.284,.37,.008],[.001,.001,.008]]) {
    const offset=vertices.length/3;
    const r=Math.min(.021,w/2);
    for(let i=0;i<24;i++){
      const corner=Math.floor(i/6),a=(corner+i%6/5)*Math.PI/2;
      const x=(corner===0||corner===3?1:-1)*(w/2-r);
      const z=(corner<2?1:-1)*(d/2-r);
      vertices.push(x+r*Math.cos(a),y,z+r*Math.sin(a));
      if(start!==undefined){
        const j=(i+1)%24;
        index.push(start+i,offset+i,start+j,start+j,offset+i,offset+j);
      }
    }
    start=offset;
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geo.setIndex(index);geo.computeVertexNormals();
  return geo;
}

function rails(rack,m,w,d) {
  const pieces=new Map();
  for(const [i,[level,height,count]] of [[.134,.046,3],[.264,.115,1],[.439,.062,2],[.574,.089,2],[.748,.051,2]].entries()) {
    const row=rack.part('emporter-niveau-'+i);
    for(const s of [-1,1]){
      row.box(m.trim,[s*.195,level-.009,0],[.058,.018,d-.035]);
      row.box(m.etched,[s*.218,level+.009,0],[.009,.026,d-.048]);
      row.box(m.inox,[s*.13,level-.005,0],[.081,.01,.489]);
    }
    if(!pieces.has(height))pieces.set(height,pan(height));
    for(let j=0;j<count;j++) {
      const depth=.019*Math.sin(3*i)+.001*j, k=Math.pow(.946,j);
      row.part('emporter-bac-inox-'+i).put(pieces.get(height),j===count-1?m.polished:m.inox,
        [-.012,level+.012*j,depth],[k,1,k],[0,.014*Math.cos(i),0]);
    }
  }
}

function board(h,d,thickness) {
  const shape=new Shape();
  const pts=[[0,0],[d,0],[d,h-.014],[d-.014,h],[.014,h],[0,h-.014]];
  shape.setFromPoints(pts.map(([x,y])=>new Vector2(x-d/2,y)));shape.closePath();
  const hole=new Path();
  hole.moveTo(-.04,h-.044);hole.lineTo(.04,h-.044);
  hole.absarc(.04,h-.032,.012,-Math.PI/2,Math.PI/2,false);
  hole.lineTo(-.04,h-.02);hole.absarc(-.04,h-.032,.012,Math.PI/2,3*Math.PI/2,false);
  hole.closePath();shape.holes.push(hole);
  return new ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:8});
}

function boards(root,m) {
  const stack=root.part('emporter-planches');
  stack.put(bevel,m.polymer,[.101,.014,0],[.275,.028,.522],undefined,0x08c294);
  const stand=stack.child([.093,.028,-.024]);
  for(const side of [-1,1]){
    stand.box(m.trim,[0,.005,.129*side],[.211,.01,.016]);
    for(const x of [-.102,-.047,.066,.109])stand.rod(m.trim,[x,.005,.129*side],[x,.137,.129*side],.0035);
  }
  const shape=board(.346,.37,.017);
  for(const [x,color] of [[-.089,0x14b585],[.064,0xebece6],[.091,0xdce1dc]]){
    stand.put(shape,m.polymer,[x,.01,0],undefined,[0,Math.PI/2,0],color);
  }
  for(const i of [0,1]){
    const lid=stand.part('emporter-couvercles').child([-.032+.043*i,.01,0],[0,0,.037-i*.052]);
    const v=lid.child([0,.184,0],[0,Math.PI/2,0]);
    v.put(bevel,m.pane,[0,0,0],[.407,.366,.019]);
    frame(v,m.pane,0,0,.009,.412,.373,.008,.014);
    v.put(soft,m.pane,[0,0,.014],[.104,.036,.014]);
  }
}

function bowls(root,m) {
  const pile=root.part('emporter-saladiers').child([-.132,0,.103]);
  shadow(pile,m,0,0,0,.225,.219);
  const bowl=lathe([[.001,0],[.049,0],[.066,.006],[.083,.019],[.097,.046],[.104,.084],
    [.108,.087],[.108,.091],[.102,.091],[.098,.081],[.092,.047],[.081,.024],[.061,.01],[.001,.008]],32);
  pile.put(bowl,m.polished,[0,0,0]);
  pile.put(bowl,m.inox,[0,.019,-.007],[.885,1,.885],[.116,0,0]);
  const drainer=pile.part('emporter-passoire').child([0,.056,-.046],[.506,0,0]);
  drainer.put(bowl,m.polymer,[0,0,0],[.88,1.03,.88],undefined,0x8ecb35);
  drainer.put(hoop,m.polymer,[0,.092,0],[.096,.096,.096],flat,0x9cd02d);
  for(let i=0;i<23;i++){
    const loop=drainer.child([0,0,0],[0,i*tau/23,0]);
    loop.put(soft,m.polymer,[0,.067,.089],[.004,.029,.001],[.18,0,0],0x4e8b28);
  }
  for(const x of [-.09,.09]){
    line(drainer,m.polymer,.003,[[x,.085,-.023],[1.134*x,.083,-.023],[1.134*x,.083,.023],[x,.085,.023]]);
  }
  pile.put(bowl,m.polished,[0,.085,-.024],[.769,.86,.769],[.641,0,-.061]);
  const caddy=root.part('emporter-ustensiles').child([-.134,0,-.138]);
  crate(caddy,m,0,0,0,.187,.103,.165,true);
  for(let i=0;i<6;i++){
    const utensil=caddy.child([.023*i-.059,.013,.026*Math.cos(i*4)],[.14*Math.sin(i),0,.18*Math.cos(i*.61)]);
    utensil.put(cylinder,m.trim,[0,.071,0],[.006,.139,.006]);
    utensil.put(soft,i===3?m.cream:m.etched,[0,.149,0],[.019,.063,.022]);
  }
}

export function trolley(model,m,{w,d}) {
  const frame=model.part('emporter-pieds-chariot');
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=s*(w/2-.027),z=t*(d/2-.045);
    caster(frame,m,x,z,.031,.56*s*t,0x5a5b5f);
    frame.box(m.inox,[x,.47,z],[.028,.785,.03]);
    frame.box(m.trim,[x,.099,z],[.031,.042,.034]);
  }
  frame.box(m.etched,[0,.106,0],[w-.026,.02,d-.036]);
  frame.put(bevel,m.inox,[0,.865,0],[w,.028,d]);
  rails(model,m,w,d);
  const surface=model.child([0,.879,0]);
  boards(surface,m);
  bowls(surface,m);
}

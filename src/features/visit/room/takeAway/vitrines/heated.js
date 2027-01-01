import { Model, cylinder, plane, printFace } from '../../../model.js';
import { heatedShelves } from '../shelves.js';

const halfTurn=Math.PI/2;
export const lamps=[-.531,-.177,.177,.531];

export function shelfFrame(model,unit,i) {
  // Local +Z points to the aisle. All rails, clips, trays and their
  // contents use this one transform, including the bottom deck.
  return model.child([0,heatedShelves.frontHeights[i],unit.d/2-.04],[heatedShelves.slope,0,0]);
}

function cage(root,m,top) {
  const steel=m.heatedSteel;
  const housing=root.part(top?'emporter-resistance-haute':'emporter-eclairage-sous-tablette');
  housing.box(steel,[0,-.012,0],[.179,.024,.091]);
  const mesh=root.part('emporter-grille-lampe');
  mesh.box(m.frame,[0,-.026,0],[.166,.004,.079]);
  mesh.box(m.quartz,[0,-.030,0],[.158,.006,.066]);
  for(const sign of [-1,1]){
    mesh.box(steel,[sign*.088,-.032,0],[.004,.034,.09]);
    mesh.box(steel,[0,-.043,sign*.046],[.179,.004,.003]);
    mesh.box(steel,[0,-.052,sign*.051],[.188,.002,.002]);
    for(let i=0;i<=24;i++){
      const x=(i-12)*.00691;
      mesh.box(steel,[x,-.031,sign*.045],[.0027,.023,.002]);
    }
    for(const end of [-1,1]){
      mesh.rod(steel,[sign*.087,-.035,end*.045],[sign*.093,-.052,end*.051],.00093);
    }
    mesh.box(steel,[0,-.033,sign*.045],[.177,.002,.002]);
    mesh.box(steel,[0,-.037,sign*.020],[.174,.0014,.0014]);
  }
  for(let i=-6;i<=6;i++)mesh.box(steel,[i*.013,-.038,0],[.0018,.002,.084]);
}

function base(model,m,w,d) {
  const steel=m.heatedSteel;
  const foot=model.part('emporter-pieds-chauds');
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const leg=foot.child([sx*(w/2-.089),0,sz*(d/2-.082)],[0,sx*.44,0]);
    leg.put(cylinder,m.frame,[0,.026,0],[.026,.017,.026],[0,0,halfTurn]);
    leg.put(cylinder,steel,[0,.026,0],[.016,.021,.016],[0,0,halfTurn]);
    for(const dir of [-1,1])leg.box(steel,[dir*.013,.041,0],[.004,.036,.021]);
    leg.put(cylinder,steel,[0,.054,0],[.019,.011,.019]);
  }
  model.box(m.frame,[0,.049,0],[w-.174,.071,d-.147]);
  model.box(steel,[0,.143,0],[w,.168,d]);
  model.box(steel,[0,.23,0],[w-.009,.006,d-.009]);
  model.box(m.frame,[0,.234,0],[w-.061,.003,d-.062]);
  for(const y of [.061,.222])model.box(steel,[0,y,d/2-.001],[w-.004,.0035,.002]);
}

function walls(model,m,{w,d,height}) {
  const steel=m.heatedSteel, top=height-.010;
  const frame=model.part('emporter-cadre-chaud');
  const glass=model.part('emporter-verre-chaud');
  const mid=(top+.229)/2, h=top-.229;
  for(const side of [-1,1]){
    const x=side*(w/2-.021);
    for(const z of [-1,1]){
      const post=frame.child([x,mid,z*(d/2-.019)]);
      post.box(steel,[0,0,0],[.035,h,.036]);
      post.box(steel,[side*.016,0,z*.018],[.002,h,.002]);
      post.box(m.charcoal,[-side*.016,0,z*.017],[.002,h,.004]);
    }
    glass.box(m.heatedGlass,[side*(w/2-.019),mid,0],[.008,h-.004,d-.071]);
    frame.box(steel,[x,top-.021,0],[.036,.042,d-.076]);
    frame.box(steel,[0,top-.026,side*(d/2-.058)],[w-.062,.052,.044]);
    frame.box(steel,[0,top-.048,side*(d/2-.034)],[w-.068,.004,.004]);
    glass.box(m.lipTint,[side*(w/2-.013),height-.005,0],[.002,.010,d-.008]);
  }
  glass.box(m.heatedGlass,[0,height-.005,0],[w-.026,.010,d-.008]);
  glass.box(m.lipTint,[0,height-.005,d/2-.004],[w-.024,.010,.002]);
  frame.box(m.heatedBack,[0,mid,-d/2+.013],[w-.064,h,.014]);
  frame.box(steel,[0,mid,-d/2+.023],[.006,h,.007]);
  for(const x of lamps)cage(frame.child([x,top-.052,d/2-.109]),m,true);
}

function deck(model,m,unit,i) {
  const steel=m.heatedSteel, w=unit.w, run=unit.d-.096;
  const shelf=shelfFrame(model,unit,i);
  const support=shelf.part(unit.id+'-'+(i+1));
  const hardware=shelf.part('emporter-support-chaud');
  const half=(w-.081)/2;
  for(const dir of [-1,1]){
    support.box(m.heatedDeck,[dir*(half+.003)/2,-.018,-run/2],[half,.036,run]);
    hardware.box(steel,[dir*(w/2-.037),-.013,-run/2],[.019,.044,run+.018]);
    hardware.box(steel,[dir*(w/2-.056),.0016,-run/2],[.023,.0032,run]);
    hardware.box(steel,[dir*(w/2-.031),-.04,-.036],[.024,.021,.064]);
    hardware.box(steel,[dir*(w/2-.032),-.04,-run+.04],[.021,.022,.076]);
  }
  hardware.box(steel,[0,-.015,-run/2],[.003,.034,run]);
  hardware.box(steel,[0,.001,-run+.004],[w-.08,.027,.009]);
  hardware.box(steel,[0,-.010,.010],[w-.068,.056,.020]);
  hardware.box(m.charcoal,[0,-.009,.0202],[w-.077,.037,.001]);
  hardware.box(steel,[0,-.010,.0209],[w-.081,.033,.0015],undefined,0xbbb6ac);
  for(const h of [-.034,.014]){
    hardware.box(steel,[0,h,.021],[w-.066,.003,.004]);
    hardware.box(m.satin,[0,h+.0015,.022],[w-.071,.001,.003]);
  }
  for(const x of [-.663,-.224,.224,.663]){
    hardware.box(steel,[x,-.008,.024],[.013,.019,.008]);
    hardware.put(cylinder,m.satin,[x,-.006,.029],[.003,.003,.003],[halfTurn,0,0]);
  }
  if(i===4) {
    for(const x of lamps)cage(hardware.child([x,-.037,-.072]),m,false);
  } else if(i>0) {
    for(const x of lamps){
      hardware.box(m.charcoal,[x,-.039,-.069],[.202,.006,.051]);
      hardware.box(m.quartz,[x,-.043,-.069],[.176,.004,.019]);
    }
  }
  if(i===3) {
    const note=shelf.part('emporter-saucisse').child([.565,.017,.016],[-.22,0,0]);
    note.box(m.frame,[0,.053,0],[.152,.106,.004]);
    note.put(plane,m.sausage,[0,.053,printFace(.004)],[.151,.104,1]);
    for(const x of [-.051,.051])note.box(steel,[x,.005,.0025],[.01,.011,.003]);
  }
}

export function hotCounter(m,unit) {
  const model = new Model().part(unit.id);
  base(model,m,unit.w,unit.d);
  walls(model,m,unit);
  heatedShelves.frontHeights.forEach((_,i)=>deck(model,m,unit,i));
  return model;
}

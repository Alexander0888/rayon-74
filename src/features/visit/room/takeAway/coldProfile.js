import { ExtrudeGeometry, Path, Shape } from 'three';
import { cylinder, plane } from '../../model.js';
import { caseProfile, panelJoints, saladShelves } from './shelves.js';

const halfTurn = Math.PI / 2;
const pitch = .0135;

// One repeated ventilation opening with a short return slot behind it.
// A cut-out and its dark well read separately even almost at deck height.
function opening() {
  const s = new Shape().moveTo(-pitch/2,0).lineTo(pitch/2,0)
    .lineTo(pitch/2,.041).lineTo(-pitch/2,.041).closePath();
  for (const [a,b,r] of [[.0057,.0235,.00385],[.0337,.0354,.0032]]) {
    const hole = new Path();
    hole.absarc(0,a,r,Math.PI,Math.PI*2);
    hole.absarc(0,b,r,0,Math.PI);
    hole.closePath();
    s.holes.push(hole);
  }
  const piece = new ExtrudeGeometry(s, { depth:.0012, bevelEnabled:false, curveSegments:4 });
  piece.rotateX(-halfTurn);
  return piece;
}
const vent = opening();

export function seamsFor({id,span}) {
  if(id==='traiteur')return panelJoints;
  if(id==='emporter-conveniences')return [.55];
  if(id==='emporter-plats-cote')return [1.25];
  return [span/2];
}

// Only the wooden elements are split into boards. The other materials
// follow one continuous cross-section from one mitre to the next.
export function oakRun(panel,section,material,y0,y1,front,back) {
  let left;
  const seams=seamsFor(section);
  for(const [i,u] of [...seams,undefined].entries()){
    panel(material,y0,y1,front,back,left,u,i%2===1);
    left=u;
  }
}

function controller(model,m,x,value) {
  const meter=model.part('emporter-afficheur').child([x,.395,.05]);
  meter.box(m.satin,[0,.001,0],[.089,.087,.005]);
  meter.box(m.frame,[0,0,.005],[.095,.036,.011]);
  meter.box(m.charcoal,[-.009,0,.011],[.052,.026,.004]);
  const segments=[[0,7,6,1.1],[3.6,3.55,1.1,6.2],[3.6,-3.55,1.1,6.2],
    [0,-7,6,1.1],[-3.6,-3.55,1.1,6.2],[-3.6,3.55,1.1,6.2],[0,0,6,1.1]];
  for(const [i,digit] of value.split('').entries()){
    const lit=['012345','12','01643','01236','5612','05623','056234','012','0123456','012356'][digit];
    for(const k of lit){
      const [u,v,w,h]=segments[k];
      meter.box(m.cool,[(u-16+13*i)*.001,v*.001,.0132],[w*.001,h*.001,.0007]);
    }
  }
  meter.box(m.cool,[-.0098,-.006,.0132],[.0014,.0014,.0007]);
  for(const [dx,dy] of [[.029,.007],[.029,-.007],[-.041,0]]) {
    meter.box(m.satin,[dx,dy,.0107],[.006,.003,.001]);
  }
  meter.put(cylinder,m.brushed,[.087,-.001,.004],[.014,.013,.014],[halfTurn,0,0]);
  meter.put(cylinder,m.frame,[.087,-.001,.011],[.007,.005,.007],[halfTurn,0,0]);
}

const displays={
  'emporter-plats-cote':[[.171,'43'],[1.452,'33']],
  'emporter-angle-salades':[[.655,'28']],
  traiteur:[[.72,'24'],[3.23,'13'],[5.69,'25']],
  'emporter-angle-desserts':[[.68,'26']],
  'emporter-conveniences':[[.71,'29']],
};

// Coordinates here are measured from the beginning of the current run.
// Cut each end on the true mitre, including the bevel at the left corner.
export function coldTrim(model, m, section, panel) {
  const { a, b, span } = section;
  const { glass, grille, bumper, fascia, underside, diffuser } = caseProfile;
  const glassCenter = (glass.front + glass.back) / 2;
  const straight = section.id === 'traiteur';
  const detail = model.child([-span / 2,0,0]);
  const joints=seamsFor(section);
  const last=d=>span-b*d;
  const strip=(mat,y,h,d,thickness)=>panel(mat,y-h/2,y+h/2,d-thickness/2,d+thickness/2);
  const bar = (mat, x, y, d, w, h, depth, tint) =>
    detail.box(mat, [x,y,-d], [w,h,depth], undefined, tint);

  strip(m.frame, .461,.008,-.054,.012);
  strip(m.brushed,.489,.004,-bumper+.0005,.001);
  strip(m.brushed,.519,.004,-.08,.004);
  strip(m.frame,.522,.002,-.073,.008);
  strip(m.brushed,.538,.029,-.080,.003);
  strip(m.brushed,.552,.003,-.081,.004);
  strip(m.ticketRail,.5551,.0002,-.051,.032);
  strip(m.frame,.5556,.0012,(grille[0]+grille[1])/2,.041);
  const n = Math.floor((last(grille[1])-a*grille[1]) / pitch);
  const midpoint = (last(grille[1])+a*grille[1])/2;
  for (let i=0; i<n; i++) {
    detail.put(vent,m.brushed,[midpoint+pitch*(i-(n-1)/2),.5563,-grille[0]]);
  }

  // The glass is held by low hinges and nylon pins. Keep the actual
  // continuous top rail and the stainless verticals at every panel joint.
  strip(m.glassLip, glass.top, .005, glassCenter, .011);
  strip(m.brushed, glass.top + .002, .001, glass.front, .001);
  strip(m.edge, glass.top - .002, .0008, glass.front-.0005, .001);
  strip(m.brushed,.558,.006,glassCenter,.013);
  strip(m.frame, underside-.003, .006, fascia+.006,.012);
  strip(m.brushed, underside-.007, .003, fascia+.008,.008);
  strip(m.edge, diffuser+.01,.004,fascia+.01,.004);
  strip(m.brushed, diffuser+.004, .008, fascia+.004,.009);
  strip(m.cool, diffuser-.0005, .001, fascia+.056,.032);
  for (const u of joints) {
    bar(m.frame,u,(caseProfile.height+underside)/2,fascia-.00045,.00115,caseProfile.height-underside,.001);
    bar(m.frame,u,caseProfile.height,(fascia+caseProfile.rear)/2,.00145,.001,caseProfile.rear-fascia);
    bar(m.frame,u,.478,-.087,.003,.027,.003);
    bar(m.brushed,u,.635,glassCenter,.003,.16,.012);
    for (const side of [-1,1]) {
      const at = u + side*.068;
      bar(m.brushed,at,.535,-.081,.100,.025,.008,0xd6c9ad);
      bar(m.brushed,at,.536,-.084,.022,.027,.007,0xd8ceb6);
      detail.rod(m.brushed,[at-.049,.546,.084],[at+.049,.546,.084],.0036);
      bar(m.satin,at,.564,-.059,.014,.018,.014);
      detail.put(cylinder,m.satin,[at,.572,.065],[.007,.031,.007],[halfTurn,0,0]);
      detail.put(cylinder,m.cream,[at,.572,.082],[.0048,.010,.0048],[halfTurn,0,0]);
    }
  }
  if(!straight)for(const x of [.093,span-.093]) {
    bar(m.brushed,x,.535,-.081,.096,.025,.008);
    detail.rod(m.brushed,[x-.047,.546,.084],[x+.047,.546,.084],.0036);
    bar(m.satin,x,.564,-.059,.014,.018,.014);
    detail.put(cylinder,m.satin,[x,.572,.065],[.007,.031,.007],[halfTurn,0,0]);
  }
  for (const [i, { y, lip }] of saladShelves.entries()) {
    if (!i) continue;
    // Finish the first and last pane on the plane of the mitre itself.
    // Only the internal mechanical joints have a narrow silicone joint.
    const stops = [undefined,...joints,undefined];
    for (let i=0;i<stops.length-1;i++) {
      const start=stops[i]===undefined ? undefined : stops[i]+.0025;
      const end=stops[i+1]===undefined ? undefined : stops[i+1]-.0025;
      function rail(mat,h,thick,d,width) {
        panel(mat,h-thick/2,h+thick/2,d-width/2,d+width/2,start,end);
      }
      rail(m.rail,y-.016,.034,lip,.017);
      rail(m.brushed,y-.0009,.0018,lip-.0086,.001);
      rail(m.brushed,y-.030,.0015,lip-.0086,.001);
      rail(m.brushed,y-.033,.0006,lip-.0082,.0016);
      rail(m.pane,y+.022,.044,lip+.001,.006);
      // The cap wraps the full-height pane, including its mitred ends.
      rail(m.edge,y+.044,.003,lip+.001,.007);
      rail(m.cool,y-.030,.008,lip+.037,.029);
      const left=start??a*(lip+.009);
      const right=end??span-b*(lip+.009);
      for(const [dir,x] of [[1,left],[-1,right]]){
        bar(m.edge,x+dir*.0009,y+.022,lip+.001,.0015,.043,.0064);
        bar(m.frame,x+dir*.00112,y-.016,lip,.0022,.035,.018);
      }
      for(let bolt=left+.073; bolt<right-.035; bolt+=.41) {
        detail.put(cylinder,m.brushed,[bolt,y-.010,-lip+.0086],[.002,.001,.002],[halfTurn,0,0]);
      }
    }
  }

  for(const [x,value] of displays[section.id]??[])controller(detail,m,x,value);
  for (const u of joints) {
    // Each pair of slotted rails follows the depth of its liner.
    const x = u + (u === panelJoints[0] || u === panelJoints.at(-1) ? -.016 : .016);
    for (const [i, { y, liner }] of saladShelves.entries()) {
      const next = saladShelves[i+1]?.y;
      const bottom = y+.001, top = next ? next-caseProfile.shelfThickness-.001 : diffuser;
      bar(m.railPost,x,(top+bottom)/2,liner-.004,.03,top-bottom,.008);
      for (let h=bottom+.011; h<top-.008; h+=.026) for (const side of [-1,1]) {
        bar(m.frame,x+side*.0045,h,liner-.0084,.0035,.017,.001);
      }
    }
    for (const side of [-1,1]) {
      const z = .006-saladShelves[3].liner;
      const ax = x+.054*side;
      if (ax-.017<a*.92||ax+.017>span-b*.92) continue;
      bar(m.frame,ax,diffuser-.068,-z,.032,.063,.012);
      for (const s of [-1,1]) detail.put(cylinder,m.frame,[ax,diffuser-.068+s*.031,z],[.016,.012,.016],[halfTurn,0,0]);
    }
  }

  if (!straight) return;
  if (m.tags) {
    for (const [idx, x] of [.596,.732].entries()) {
      detail.put(plane,m.tags[idx],[x,.5556,.051],[.067,.030,1],[-halfTurn,0,0]);
    }
    for (const [i, level] of saladShelves.entries()) {
      if (i) detail.put(plane,m.tags[i+1],[.476,level.y-.017,-level.lip+.009],[.064,.030,1]);
    }
  }
}

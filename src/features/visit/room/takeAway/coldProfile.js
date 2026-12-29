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

export function finishedRun({ id, span }) {
  if (id === 'traiteur') return panelJoints[2];
  if (id === 'emporter-angle-salades') return span;
  return 0;
}

// Split the long refrigerated case only on a real joint. The next bay
// and the return retain their 01 materials until their own review.
export function linedProfile(panel, m, section) {
  const end = finishedRun(section);
  if (!end) return panel;
  return (mat, low, high, front, back, from, to) => {
    let facing = mat;
    if (mat === m.wood) facing = low >= 1 ? m.cap : m.planks;
    if (mat === m.backPanel) facing = m.liner;
    if (mat === m.shelf) facing = m.deck;
    if (mat === m.steel) facing = m.brushed;
    if (mat === m.glass) facing = m.pane;
    if (mat === facing || from >= end) return panel(mat, low, high, front, back, from, to);
    const right = to ?? section.span;
    let left = from;
    for (const joint of panelJoints) {
      if (mat !== m.wood || joint <= (left ?? 0) || joint >= Math.min(end, right)) continue;
      panel(facing, low, high, front, back, left, joint, left === panelJoints[0]);
      left = joint;
    }
    panel(facing, low, high, front, back, left, right > end ? end : to, mat === m.wood && section.id !== 'traiteur');
    if (right > end) panel(mat, low, high, front, back, end, to);
  };
}

// Coordinates here are measured from the beginning of the current run.
// Cut each end on the true mitre, including the bevel at the left corner.
export function coldTrim(model, m, section, panel) {
  const { a, b, span } = section;
  const end = finishedRun(section);
  if (!end) return;
  const { glass, grille, bumper, fascia, underside, lightDrop } = caseProfile;
  const straight = section.id === 'traiteur';
  const detail = model.child([-span / 2,0,0]);
  const joints = straight ? panelJoints.filter(u => u <= end) : [span / 2];
  const last = d => end === span ? span - b * d : end;
  const strip = (mat, y, h, d, thickness) =>
    panel(mat, y - h/2, y + h/2, d - thickness/2, d + thickness/2, undefined, end === span ? undefined : end);
  const bar = (mat, x, y, d, w, h, depth, tint) =>
    detail.box(mat, [x,y,-d], [w,h,depth], undefined, tint);

  strip(m.frame, .461,.008,-.054,.012);
  strip(m.brushed,.489,.004,-bumper+.0005,.001);
  strip(m.brushed,.519,.004,-.08,.004);
  strip(m.frame,.522,.002,-.073,.008);
  strip(m.brushed,.538,.029,-.065,.003);
  strip(m.brushed,.552,.003,-.068,.004);
  strip(m.ticketRail,.55495,.0004,-.015,.036);
  strip(m.frame,.5556,.0012, .0245, .041);
  const n = Math.floor((last(grille[1])-a*grille[1]) / pitch);
  const midpoint = (last(grille[1])+a*grille[1])/2;
  for (let i=0; i<n; i++) {
    detail.put(vent,m.brushed,[midpoint+pitch*(i-(n-1)/2),.5563,-grille[0]]);
  }

  // The glass is held by low hinges and nylon pins. Keep the actual
  // continuous top rail and the stainless verticals at every panel joint.
  strip(m.glassLip, glass.top, .005, -.039, .011);
  strip(m.brushed, glass.top + .002, .001, -.044, .001);
  strip(m.edge, glass.top - .002, .0008, -.0445, .001);
  strip(m.brushed,.558,.006,-.039,.013);
  strip(m.frame, underside-.003, .006, fascia+.015,.03);
  strip(m.frame, underside-lightDrop/2, lightDrop,fascia+.010,.006);
  strip(m.cool, underside-lightDrop/2, lightDrop,fascia+.031,.032);
  for (const u of joints) {
    bar(m.frame,u,1.5175,fascia-.00045,.00115,.095,.001);
    bar(m.frame,u,1.565,fascia+.17,.00145,.001,.34);
    bar(m.frame,u,.478,-.087,.003,.027,.003);
    bar(m.brushed,u,.635,-.039,.003,.16,.012);
    for (const side of [-1,1]) {
      const at = u + side*.068;
      if (at > end) continue;
      bar(m.brushed,at,.535,-.061,.100,.025,.014,0xd6c9ad);
      bar(m.brushed,at,.536,-.07,.022,.027,.012,0xd8ceb6);
      detail.rod(m.brushed,[at-.049,.546,.068],[at+.049,.546,.068],.0036);
      bar(m.satin,at,.564,-.026,.014,.018,.014);
      detail.put(cylinder,m.satin,[at,.572,.031],[.007,.043,.007],[halfTurn,0,0]);
      detail.put(cylinder,m.cream,[at,.572,.046],[.0048,.014,.0048],[halfTurn,0,0]);
    }
  }
  for (const [i, { y, lip }] of saladShelves.entries()) {
    if (!i) continue;
    let start = a*(lip+.02)+.001;
    const stops = joints.slice();
    if (end === span) stops.push(last(lip+.02)-.001);
    for (const to of stops) {
      const x = (start+to)/2, width = to-start-.005;
      bar(m.rail,x,y-.016,lip,width,.034,.017);
      bar(m.brushed,x,y-.0009,lip-.0086,width,.0018,.001);
      bar(m.brushed,x,y-.030,lip-.0086,width,.0015,.001);
      bar(m.brushed,x,y-.0327,lip-.0082,width,.0006,.0016);
      bar(m.pane,x,y+.022,lip+.017,width-.001,.044,.006);
      bar(m.edge,x,y+.044,lip+.017,width,.003,.006);
      for (const side of [-1,1]) {
        const seam = x+side*width/2;
        bar(m.edge,seam,y+.022,lip+.017,.0015,.043,.0064);
        bar(m.frame,seam,y-.016,lip,.0022,.034,.017);
      }
      for (let bolt=start+.073; bolt<to-.035; bolt+=.41) {
        detail.put(cylinder,m.brushed,[bolt,y-.010,-lip+.0086],[.002,.001,.002],[halfTurn,0,0]);
      }
      // The back of the light is deeper than the glass. Its two ends
      // must clear the cut even where the mitre narrows the shelf.
      const rear = lip + .037 + .029 / 2;
      const left = Math.max(start + .0105, a * rear + .001);
      const right = Math.min(to - .0105, span - b * rear - .001);
      bar(m.cool,(left+right)/2,y-.030,lip+.037,right-left,.008,.029);
      start=to;
    }
  }

  if (!straight) return;
  for (const u of joints) {
    // Pair of slotted rails at the edge of a liner module. Keep the
    // recess free for the backs of both Bianca stacks.
    const x = u + (u === panelJoints[0] || u === end ? -.016 : .016);
    for (const [i, { y }] of saladShelves.entries()) {
      const next = saladShelves[i+1]?.y ?? underside;
      const bottom = y+.001, top = next-.028;
      bar(m.railPost,x,(top+bottom)/2,.903,.03,top-bottom,.008);
      for (let h=bottom+.011; h<top-.008; h+=.026) for (const side of [-1,1]) {
        bar(m.frame,x+side*.0045,h,.8986,.0035,.017,.001);
      }
    }
    for (const side of [-1,1]) {
      const z = -.901;
      const ax = x+.054*side;
      if (ax > end) continue;
      bar(m.frame,ax,1.387,-z,.032,.063,.012);
      for (const s of [-1,1]) detail.put(cylinder,m.frame,[ax,1.387+s*.031,z],[.016,.012,.016],[halfTurn,0,0]);
    }
  }

  const panelX = .72;
  bar(m.satin,panelX,.396,-.050,.089,.087,.005);
  bar(m.frame,panelX,.395,-.055,.095,.036,.011);
  bar(m.charcoal,panelX-.009,.395,-.061,.052,.026,.004);
  for (const sign of [-1,1]) bar(m.cool,panelX-.009+sign*.014,.394,-.0632,.006,.0013,.0008);
  for (const [x,y,w,h] of [[0,0,.006,.001], [0,-.007,.006,.001],[-.0035,-.0035,.001,.008],[.0035,.0005,.001,.016]]) {
    bar(m.cool,panelX-.009+x,.398+y,-.0632,w,h,.0008);
  }
  for (const [dx,dy] of [[.029,.007],[.029,-.007],[-.041,0]]) {
    bar(m.satin,panelX+dx,.395+dy,-.0607,.006,.003,.001);
  }
  detail.put(cylinder,m.brushed,[panelX+.087,.394,.054],[.014,.013,.014],[halfTurn,0,0]);
  detail.put(cylinder,m.frame,[panelX+.087,.394,.061],[.007,.005,.007],[halfTurn,0,0]);
  if (m.tags) {
    for (const [idx, x] of [.596,.732].entries()) {
      detail.put(plane,m.tags[idx],[x,.5556,.015],[.067,.030,1],[-halfTurn,0,0]);
    }
    for (const [i, level] of saladShelves.entries()) {
      if (i) detail.put(plane,m.tags[i+1],[.476,level.y-.017,-level.lip+.009],[.064,.030,1]);
    }
  }
}

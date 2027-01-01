import { plane, randomSource } from '../../../model.js';
import { line } from './tools.js';
import { page, rosters, drawRoster } from './planning.js';
import { calendar, cleaning, decoration, directory, guide, leave, memo, sharedJobs, shortList, slip, staff } from './forms.js';

function taped(wall,m,id,x,y,price) {
  const sheet=m.paper.paper(wall,{id,x,y,z:.0014,w:.074,h:.18,angle:price?-.025:.018,
    bend:.52,pixels:318,lines:780,print:(c,w,h)=>slip(c,w,h,price)});
  const tape=m.make('adhesif',288,72,(c,w,h)=>{
    c.fillStyle='rgba(246,240,222,.18)';c.fillRect(0,0,w,h);
    const rand=randomSource(552);
    for(let i=0;i<66;i++){
      c.fillStyle='rgba(240,240,237,.21)';c.fillRect(w*rand(),h*rand(),rand()*31+3,1);
    }
    c.fillStyle='rgba(239,238,234,.67)';c.fillRect(1,1,w-2,1.5);
  },{transparent:true,depthWrite:false,roughness:.23});
  for(const s of [-1,1])sheet.part('emporter-ruban').put(plane,tape,[0,s*.086,.0017],[.105,.021,1],[0,0,.041*s]);
}

function requests(wall,m,x) {
  const {paper,magnet}=m.paper;
  paper(wall,{id:'calendrier',x:x+.006,y:1.374,z:.0012,w:.174,h:.15,angle:-.57,pixels:808,lines:698,print:calendar});
  const sheet=paper(wall,{id:'conges',x,y:1.274,z:.0055,w:.194,h:.263,bend:.79,
    angle:.018,pixels:888,lines:1216,print:leave});
  const sleeve=sheet.part('emporter-pochette');
  sleeve.put(plane,m.pane,[-.005,0,.003],[.216,.271,1]);
  for(const s of [-1,1]){
    sleeve.box(m.pane,[-.004,s*.134,.002],[.213,.002,.002]);
    sleeve.box(m.pane,[s*.107-.005,0,.002],[.002,.27,.002]);
  }
  sleeve.box(m.pane,[-.105,0,.002],[.012,.263,.002]);
  for(let j=-5;j<=5;j++)sleeve.put(plane,m.etched,[-.105,j*.023,.0032],[.005,.004,1]);
  magnet(sheet,.022,.118,'red',.0105);
}

function lowerSheets(wall,m,depth) {
  const {paper,magnet}=m.paper;
  const list=paper(wall,{id:'suivi',x:1.929-depth,y:1.066,z:.0013,angle:-.018,w:.112,h:.27,pixels:456,
    lines:1168,print:shortList});
  magnet(list,.04,.122,'dark',.008);
  const sheet=paper(wall,{id:'releve',x:2.097-depth,y:1.061,z:.0048,angle:-.073,w:.19,h:.265,
    pixels:840,lines:1184,print:memo});
  magnet(sheet,.008,.102,'worn',.011);
  const clip=sheet.part('emporter-trombone').child([.132,0,0]);
  line(clip,m.trim,.0009,[[-.074,.133,.001],[-.074,.102,.001],[-.063,.102,.001],
    [-.063,.136,.001],[-.078,.136,.001],[-.078,.097,.0015],[-.061,.097,.0015],[-.061,.126,.0015]],38);
}

export function planningBoard(model,m,spec) {
  const {w,d,height,depth}=spec;
  const steel=m.kitchen;
  const face=-d/2+.007;
  model.box(steel.polished,[0,(height-.064)/2,face-.0035],[w,height-.064,.007],undefined,0x858c96);
  model.box(m.wood,[0,height-.032,0],[w,.064,d]);
  const wall=model.child([0,0,face]);
  const {paper,magnet}=steel.paper;
  // The left print is installed last and laps the margin of the right
  // print by a few millimetres. Both cameras point at these same meshes.
  for(const s of [...rosters].reverse()){
    const sheet=paper(wall,{...page,...s,x:s.d-depth,print:c=>drawRoster(c,s)});
    magnet(sheet,...s.magnet,s.id==='takeout'?'worn':'dark');
  }
  lowerSheets(wall,steel,depth);
  requests(wall,steel,1.565-depth);
  taped(wall,steel,'note-decoupe',1.269-depth,1.364,false);
}

export function benchNotices(wall,m,u) {
  const {paper,magnet}=m.paper;
  const rear=paper(wall,{id:'nettoyage',x:u-3.926,y:1.379,z:.0014,w:.213,h:.298,pixels:814,lines:1140,
    angle:.011,print:cleaning});
  magnet(rear,.067,.123,'red',.012);
  const list=paper(wall,{id:'equipe',x:u-3.89,y:1.32,z:.0068,w:.278,h:.18,pixels:924,lines:604,
    angle:.126,bend:1.25,print:staff});
  list.part('emporter-attache').put(plane,m.pane,[-.096,.087,.0007],[.047,.013,1],[0,0,-.099]);
  paper(wall,{id:'fond-repertoire',x:u-3.653,y:1.374,z:.0015,w:.179,h:.289,
    angle:-.025,pixels:730,lines:1166,print:decoration});
  const guideSheet=paper(wall,{id:'repertoire',x:u-3.653,y:1.38,z:.0049,w:.145,h:.249,
    pixels:641,lines:1106,angle:-.021,print:directory});
  magnet(guideSheet,.013,.049,'dark',.008);
  const jobs=paper(wall,{id:'taches',x:u-3.46,y:1.38,z:.0027,w:.205,h:.289,pixels:896,lines:1266,
    angle:-.016,print:sharedJobs});
  magnet(jobs,.01,.112,'red',.0117);
  taped(wall,m,'note-balance',u-2.263,1.386,true);
  const notice=paper(wall,{id:'decoupe',x:u-.744,y:1.369,z:.0018,w:.164,h:.231,
    pixels:800,lines:1129,print:guide});
  magnet(notice,.017,.098,'red',.012);
}

export function washNotice(wall,m) {
  const sheet=m.paper.paper(wall,{id:'rappel-plonge',x:-.333,y:1.503,z:.0022,w:.156,h:.22,
    pixels:800,lines:1129,angle:.016,print:(c,w,h)=>guide(c,w,h,true)});
  for(const side of [-1,1])sheet.part('emporter-fixation').put(plane,m.pane,
    [.063*side,.102,.0008],[.031,.008,1],[0,0,.2*side]);
}

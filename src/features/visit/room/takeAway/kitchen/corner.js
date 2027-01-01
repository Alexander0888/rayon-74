import { CylinderGeometry } from 'three';
import { ball, cylinder, lathe, plane, randomSource } from '../../../model.js';
import { bevel, disc, fasteners, flat, frame, hoop, line, soft } from './tools.js';
import { carton, crate } from './storage.js';

export function pedalBin(model,m,{w,d}) {
  const body=model.part('emporter-seau-pedale');
  const cream=0xe1d6bc;
  body.put(bevel,m.polymer,[0,.331,-.006],[w-.061,.449,d-.049],undefined,cream);
  body.box(m.etched,[0,.061,-.055],[w-.074,.122,d-.178]);
  for(const s of [-1,1]){
    body.put(bevel,m.polymer,[s*.146,.057,-.006],[.138,.114,d-.049],undefined,cream);
    body.box(m.polymer,[s*.106,.327,d/2-.03],[.009,.432,.018],undefined,0xcfc0aa);
    body.box(m.dark,[s*.151,.558,-d/2+.025],[.043,.041,.043]);
  }
  body.put(soft,m.dark,[0,.034,d/2-.058],[.145,.032,.115]);
  for(let i=-3;i<=3;i++)body.box(m.etched,[0,.05,d/2-.053+i*.009],[.105,.003,.004]);
  const liner=model.part('emporter-sac');
  liner.put(soft,m.enamel,[0,.548,0],[w-.019,.063,d-.019]);
  const rand=randomSource(173207);
  for(let i=-9;i<=9;i++){
    liner.put(soft,m.dark,[i*.022,.535+.009*rand(),d/2-.014],[.047,.039,.021],[.08,0,rand()-.5]);
  }
  const lid=model.part('emporter-couvercle-seau');
  lid.put(bevel,m.polymer,[0,.594,0],[w,.046,d],undefined,cream);
  lid.put(bevel,m.cream,[0,.618,-.003],[w-.023,.012,d-.024]);
  for(const s of [-1,1])lid.box(m.polymer,[s*.068,.625,-.002],[.004,.002,d-.04],undefined,cream);
}

export function cupboardDoors(model,m,{w,d,height}) {
  const f=d/2;
  model.box(m.etched,[0,(height-.015)/2,-.023],[w,height-.015,d-.046]);
  model.box(m.trim,[0,height-.009,0],[w,.018,d]);
  model.box(m.dark,[0,.952,f-.0415],[w-.009,1.86,.006]);
  model.box(m.inox,[0,.026,f-.021],[w-.012,.052,.042]);
  for(const side of [-1,1]){
    const door=model.part('emporter-porte-armoire');
    // Four panels around each recessed pull. The cup is behind the face.
    const x=side*.067,y=1.025;
    const left=side<0?-w/2+.005:.003, right=side<0?-.003:w/2-.005;
    function slab(x0,x1,y0,y1) {
      door.box(m.inox,[(x0+x1)/2,(y0+y1)/2,f-.019],[x1-x0,y1-y0,.036]);
    }
    slab(left,right,.055,y-.066);slab(left,right,y+.066,height-.021);
    slab(left,x-.025,y-.066,y+.066);slab(x+.025,right,y-.066,y+.066);
    door.put(soft,m.dark,[x,y,f-.034],[.049,.13,.014]);
    frame(door,m.dark,x,y,f-.003,.055,.138,.006,.006);
    door.box(m.etched,[x+side*.017,y,f-.019],[.008,.09,.022]);
    for(const h of [.185,.932,height-.19]){
      door.put(bevel,m.dark,[side*(w/2-.015),h,f-.005],[.026,.059,.01]);
    }
  }
  const placard=m.make('incendie',190,232,(c,w,h)=>{
    c.fillStyle='#fff';c.fillRect(0,0,w,h);
    c.fillStyle='#bf1926';c.fillRect(5,5,w-10,h-10);
    c.fillStyle='#fff';c.fillRect(48,77,65,91);c.beginPath();c.arc(80,76,32,Math.PI,2*Math.PI);c.fill();
    c.fillRect(74,25,13,36);c.fillRect(62,24,61,11);
    c.strokeStyle='#fff';c.lineWidth=9;c.beginPath();c.moveTo(62,35);c.lineTo(30,56);c.lineTo(30,111);c.stroke();
    c.beginPath();c.moveTo(133,169);c.quadraticCurveTo(182,145,143,71);
    c.quadraticCurveTo(144,98,126,118);c.fill();
    c.textAlign='center';c.font='bold 22px Arial';c.fillText('EXTINCTEUR',95,207);
  });
  // Safety pictogram, no real service or technical data.
  model.part('emporter-signe-feu').put(plane,placard,[-.107,height-.12,f],[.137,.164,1]);
}

export function extinguisher(model,m,{d}) {
  const red=0xd6192d;
  const unit=model.part('emporter-bouteille-feu').child([-.014,.289,-.01]);
  unit.put(lathe([[0,0],[.068,0],[.079,.014],[.082,.04],[.082,.5],[.08,.54],[.074,.564],
    [.057,.585],[.028,.606],[.024,.618],[0,.618]],36),m.polymer,[0,0,0],undefined,undefined,red);
  for(const y of [.041,.16,.456])unit.put(hoop,m.polymer,[0,y,0],[.082,.082,.082],flat,0xab0c1a);
  const print=m.make('feu',360,632,(c,w,h)=>{
    c.fillStyle='#ce1a25';c.fillRect(0,0,w,h);c.fillStyle='#fff';
    c.font='bold 39px Arial';c.fillText('EXTINCTEUR',22,61);
    c.fillRect(16,80,330,3);c.font='bold 24px Arial';c.fillText('Contrôle',23,126);
    for(let i=0;i<3;i++){
      const y=157+109*i;c.strokeStyle='#fff';c.lineWidth=4;c.strokeRect(22,y,76,79);
      c.font='bold 50px Arial';c.fillText(i+1,43,y+56);
      for(let j=0;j<4;j++)c.fillRect(127,y+7+j*17,190-(i+j)%3*19,5);
    }
    c.fillRect(16,514,330,4);c.font='bold 33px Arial';c.fillText('Manor Food',22,579);
  },{emissiveIntensity:.21});
  unit.put(new CylinderGeometry(.083,.083,.219,25,1,true,-.88,1.76),print,[0,.313,0]);
  unit.put(cylinder,m.trim,[0,.631,0],[.027,.049,.027]);
  unit.put(cylinder,m.polymer,[0,.611,0],[.029,.015,.029],undefined,0xd9af5d);
  unit.put(soft,m.dark,[.046,.66,0],[.148,.018,.026],[0,0,.225]);
  unit.put(soft,m.dark,[.053,.632,.012],[.131,.015,.028],[0,0,-.18]);
  disc(unit,m.trim,-.013,.632,.02,.021,.025);
  disc(unit,m.cream,-.013,.632,.034,.015,.006);
  unit.box(m.dark,[-.015,.636,.038],[.003,.015,.002],[0,0,.44]);
  line(unit,m.dark,.011,[[-.019,.642,-.007],[-.078,.666,.024],[-.097,.55,.029],[-.097,.263,.034],
    [-.085,.168,.032],[-.09,.113,.034]],42);
  unit.rod(m.dark,[-.09,.198,.034],[-.09,.097,.034],.018);
  model.box(m.etched,[0,.279,-.033],[.177,.02,.204]);
  model.box(m.etched,[0,.551,-d/2+.009],[.144,.525,.018]);
  model.box(m.trim,[0,.581,-.111],[.134,.063,.048]);
  fasteners(model,m,0,.665,-.134,.082,.246,.004);
}

function ladder(root,m) {
  const step=root.part('emporter-escabeau');
  for(const s of [-1,1]){
    const x=s*.138;
    for(const j of [-1,1]){
      step.rod(m.cream,[x,.013,j*.045],[x,.643,j*.013],.013);
      step.put(cylinder,m.dark,[x,.021,j*.045],[.016,.042,.016]);
    }
    disc(step,m.trim,x,.609,.031,.026,.009);
  }
  for(const y of [.236,.522]){
    step.put(bevel,m.cream,[0,y,.025],[.248,.196,.029]);
    step.put(bevel,m.dark,[0,y,.041],[.225,.175,.009]);
    for(let j=0;j<9;j++)step.box(m.etched,[0,y-.07+.017*j,.046],[.209,.003,.002]);
  }
  line(step,m.dark,.016,[[-.138,.59,.003],[-.14,.758,.003],[-.112,.812,.003],[0,.833,.003],
    [.112,.812,.003],[.14,.758,.003],[.138,.59,.003]],30,9);
}

// A 420 mm pocket exists between the cupboard and the washer. This kit
// belongs to the washer fixture and has its own narrow set of obstacles.
export function utilityCorner(model,m) {
  const group=model.part('emporter-rangement').child([-.587,0,0]);
  const box=group.part('emporter-stockage-plonge');
  crate(box,m,0,0,-.119,.343,.244,.42,true);
  box.put(bevel,m.cream,[0,.124,-.113],[.305,.221,.38]);
  box.put(bevel,m.polymer,[0,.253,-.119],[.355,.018,.43],undefined,0x6194ac);
  crate(box,m,0,.262,-.116,.356,.132,.411,true);
  for(let i=0;i<2;i++)carton(box,m,.008,.394+.203*i,-.146,.291,.203,.31,i===1);
  ladder(group.child([.005,0,.207],[0,-.082,0]),m);
  const bin=group.part('emporter-poubelle-grise').child([.161,0,.497]);
  bin.put(soft,m.etched,[0,.161,0],[.217,.322,.204]);
  bin.put(soft,m.dark,[0,.317,0],[.226,.032,.217]);
  bin.put(soft,m.inox,[0,.327,0],[.217,.024,.211]);
  bin.box(m.trim,[0,.285,.105],[.079,.016,.014]);
  const brush=group.part('emporter-brosse');
  brush.put(bevel,m.wood,[-.113,.032,.313],[.152,.036,.042]);
  brush.rod(m.trim,[-.178,.04,.31],[-.178,.874,.131],.011);
  brush.rod(m.dark,[-.178,.874,.131],[-.158,.991,.103],.015);
  brush.rod(m.trim,[-.158,.991,.103],[-.147,1.184,.066],.011);
  for(let j=0;j<12;j++)brush.box(m.dark,[j*.011-.17,.009,.313],[.01,.018,.035]);
  const leaves=brush.child([-.147,1.182,.068]);
  for(let i=0;i<11;i++){
    leaves.put(ball,m.polymer,[.019*Math.cos(i),.038+.011*Math.sin(i*3),.017*Math.sin(i)],
      [.012,.055,.009],[.27*Math.sin(i*3),0,.47*Math.cos(i)],i%2?0x698446:0x7b9658);
  }
}

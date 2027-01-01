import { TorusGeometry } from 'three';
import { cylinder, plane, tubes } from '../../../model.js';
import { bevel, disc, fasteners, frame, handle, line, soft } from './tools.js';
import { carton, crate, pot } from './storage.js';

function stand(g,m,{w,d}) {
  const base=g.part('emporter-support-four');
  for (const s of [-1,1])for(const t of [-1,1]){
    const x=s*(w/2-.032),z=t*(d/2-.068)-.034;
    base.put(cylinder,m.dark,[x,.009,z],[.022,.018,.022]);
    base.box(m.inox,[x,.428,z],[.036,.82,.036]);
    base.box(m.trim,[x,.045,z],[.038,.058,.038]);
    base.put(cylinder,m.trim,[x,.856,z],[.029,.042,.029]);
  }
  for(const y of [.105,.822])base.put(bevel,m.inox,[0,y,-.034],[w,.032,d-.09]);
  const supplies=g.part('emporter-stock-four');
  carton(supplies,m,-.269,.121,.124,.281,.224,.347);
  carton(supplies,m,-.267,.345,.125,.283,.251,.348,true);
  const bag=supplies.child([-.258,.556,.125],[0,.082,-.117]);
  bag.put(soft,m.polymer,[0,0,0],[.243,.157,.275],undefined,0x9d704e);
  bag.put(soft,m.pane,[0,.017,0],[.256,.16,.296]);
  for(const side of [-1,1])line(bag,m.pane,.008,[[side*.084,.047,-.067],[side*.102,.14,-.043],
    [side*.078,.139,.039],[side*.09,.047,.076]],15);
  crate(supplies,m,.016,.121,.13,.254,.143,.36,true);
  supplies.put(bevel,m.polymer,[.016,.183,.128],[.211,.100,.301],undefined,0xcbd0a8);
  const pack=supplies.child([.029,.453,.133],[.055,.081,-.133]);
  pack.put(soft,m.polymer,[0,0,0],[.161,.423,.184],undefined,0x20396e);
  const label=m.make('sachet',256,384,(c)=>{
    c.fillStyle='#152d57';c.fillRect(0,0,256,384);
    c.fillStyle='#e4ac56';c.beginPath();c.ellipse(130,165,79,150,.21,0,6.3);c.fill();
    c.fillStyle='#f7e4ae';c.font='bold italic 32px Georgia';c.fillText('Original',62,69);
    c.fillStyle='#162848';c.font='bold 31px Arial';c.fillText('PÂTES',77,162);
    c.font='20px Georgia';c.fillText('blé dur',96,196);
    c.fillStyle='#ebdcb5';c.font='17px Arial';c.fillText('Cuisine du jour',72,359);
  });
  pack.put(plane,label,[0,.022,.093],[.118,.273,1]);
  pack.box(m.polymer,[0,.206,0],[.172,.037,.031],undefined,0x16274b);
  for(let i=0;i<7;i++)pack.box(m.polymer,[.06,-.088+i*.019,.091],[.036,.005,.003],undefined,0xd4cbbc);
  carton(supplies,m,.303,.121,.066,.221,.313,.429,true);
  carton(supplies,m,.296,.128,.053,.178,.405,.17);
  pot(supplies,m,-.08,.121,-.202,.142,.461);
  carton(supplies,m,.282,.121,-.247,.237,.517,.167);
}

function redPanel(root,m){
  const panel=root.part('emporter-panneau-four').child([-.367,0,.277]);
  const face=m.make('tableau-four',320,884,(c,w,h)=>{
    c.fillStyle='#c4162a';c.fillRect(0,0,w,h);
    c.strokeStyle='#ebafaf';c.lineWidth=3;
    c.beginPath();c.moveTo(42,0);c.bezierCurveTo(187,173,226,621,39,805);c.stroke();
    c.beginPath();c.moveTo(3,4);c.bezierCurveTo(133,175,160,620,8,788);c.stroke();
    c.fillStyle='#d1ceca';c.beginPath();c.ellipse(w*.66,895,204,90,-.04,0,6.29);c.fill();
    c.font='italic bold 30px Arial';c.fillStyle='#932134';c.fillText('Mixte',137,865);
  },{emissiveIntensity:.15});
  panel.put(plane,face,[0,1.565,.008],[.149,.461,1]);
  panel.put(bevel,m.enamel,[0,1.568,.013],[.094,.129,.01]);
  panel.put(plane,m.pane,[0,1.57,.0185],[.087,.12,1]);
  for(const [y,x,col] of [[1.731,-.016,0xd6262b],[1.69,-.001,0x2086bd],[1.646,.006,0x1455a7],
    [1.467,-.006,0xce3034],[1.388,-.032,0x2377ab]]){
    disc(panel,m.trim,x,y,.011,.018,.005);
    disc(panel,m.polymer,x,y,.015,.015,.004,col);
    disc(panel,m.inox,x,y,.018,.004,.002);
  }
  for(let i=0;i<10;i++)panel.box(m.etched,[0,1.074+i*.009,.006],[.114,.004,.003]);
}

function chamber(model,m) {
  const root=model.part('emporter-cuve-four');
  root.put(bevel,m.ovenSteel,[.074,1.410,-.351],[.665,.856,.065]);
  const fan=root.part('emporter-ventilateur').child([.063,1.42,-.31]);
  disc(fan,m.dark,0,0,0,.224,.015);
  for(let i=0;i<12;i++){
    const vane=fan.child([0,0,.021],[0,0,i*Math.PI/6]);
    vane.put(soft,m.etched,[0,.117,0],[.071,.183,.016],[0,.26,-.22]);
  }
  disc(fan,m.trim,0,0,.03,.045,.023);
  const rim=new TorusGeometry(1,.014,5,40);
  for(let i=1;i<=8;i++){
    const r=.026*i+.015;
    fan.put(rim,m.inox,[0,0,.054],[r,r,r]);
  }
  for(const s of [-1,1])fan.rod(m.inox,[s*.106,-.202,.057],[s*.106,.202,.057],.003);
  for(const s of [-1,1]){
    root.box(m.ovenSteel,[.078+s*.313,1.404,-.036],[.032,.856,.602]);
    root.box(m.ovenSteel,[.078,1.404+s*.408,-.036],[.608,.033,.602]);
    for(const z of [-.228,.188])root.rod(m.trim,[.078+s*.275,1.058,z],[.078+s*.275,1.774,z],.004);
  }
  const shelf=root.part('emporter-glissieres');
  const rails=[];
  for(let i=0;i<10;i++){
    const h=1.068+i*.074;
    for(const s of [-1,1]){
      const edge=.078+s*.287;
      shelf.box(m.etched,[edge,h,-.012],[.018,.014,.464]);
      rails.push([[edge,h+.013,-.236],[edge-s*.031,h+.013,-.23],[edge-s*.031,h+.013,.187],[edge,h+.013,.198]]);
    }
    if(i===0 || i===3 || i===6){
      for(let j=-8;j<=8;j++){
        const x=.078+.03*j;
        rails.push([[x,h+.02,-.225],[x,h+.02,.202]]);
      }
      for(const z of [-.225,.202]) rails.push([[-.19,h+.02,z],[.346,h+.02,z]]);
    }
  }
  shelf.put(tubes(rails,.003,6),m.trim,[0,0,0]);
}

export function combiOven(model,m,spec) {
  stand(model,m,spec);
  const body=model.part('emporter-four');
  body.put(bevel,m.inox,[-.365,1.385,-.046],[.171,1.009,.657]);
  body.box(m.inox,[.428,1.385,-.049],[.053,1.017,.663]);
  body.box(m.dark,[-.263,1.383,-.046],[.035,1.011,.654]);
  body.box(m.inox,[.081,1.388,-.35],[.647,1.013,.075]);
  for(const s of [-1,1])body.put(bevel,m.inox,[.08,1.388+s*.459,-.047],[.667,.108,.656]);
  redPanel(model,m);
  chamber(model,m);
  const door=model.part('emporter-vitre-four');
  frame(door,m.dark,.088,1.387,.249,.711,1.012,.091,.036);
  frame(door,m.inox,.088,1.387,.279,.706,1.009,.077,.054);
  frame(door,m.trim,.088,1.387,.277,.568,.87,.016,.059);
  frame(door,m.etched,.088,1.387,.252,.556,.857,.012,.032);
  door.put(plane,m.smoked,[.088,1.387,.284],[.544,.843,1]);
  handle(door,m,-.229,1.396,.306,.24,-1);
  for (const s of [-1,1]) {
    const y=1.394+s*.393;
    door.put(cylinder,m.polished,[.443,y,.246],[.011,.115,.011]);
    fasteners(door,m,.402,y,.306,.025,.066);
  }
  // Spare lifters rest across the upper cover, underneath the canopy.
  const tray=body.part('emporter-pinces');
  for(const i of [-1,1]){
    const angle=tray.child([.045,1.904,i*.105],[0,.14*i,0]);
    for(let j=-2;j<=2;j++)angle.rod(m.trim,[-.223,0,j*.019],[.224,0,j*.019],.003);
    for(const s of [-1,1])line(angle,m.polished,.006,[[s*.22,-.003,-.045],[s*.22,-.003,.045],
      [s*.304,.047,.045],[s*.304,.047,-.045],[s*.22,-.003,-.045]]);
  }
}

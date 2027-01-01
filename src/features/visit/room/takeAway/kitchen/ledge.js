import { ball, cylinder, lathe, plane } from '../../../model.js';
import { bevel, disc, flat, hoop, line, shadow, soft } from './tools.js';

function smallScale(part,m) {
  const base=part.part('emporter-pesee-appoint').child([0,.1144,0],[-.142,0,0]);
  base.put(soft,m.dark,[0,0,0],[.164,.229,.022]);
  base.put(bevel,m.inox,[0,.025,.014],[.148,.167,.009]);
  for(const i of [-1,1])disc(base,m.trim,i*.055,-.083,.012,.012,.003);
  base.box(m.enamel,[0,-.083,.014],[.067,.029,.006]);
  base.put(plane,m.etched,[.001,-.083,.0171],[.051,.019,1]);
}

function cartonArt(m) {
  const top=m.make('gants',512,276,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,460,241);
    grad.addColorStop(0,'#124596');grad.addColorStop(.5,'#147dd0');grad.addColorStop(1,'#213c88');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    c.fillStyle='#e2f3fc';c.font='bold 35px Arial';c.fillText('GANTS',21,50);
    c.fillStyle='#76c8f1';c.fillText('NITRILE',160,50);
    c.fillStyle='#192638';c.beginPath();c.ellipse(255,145,133,57,0,0,Math.PI*2);c.fill();
    c.fillStyle='#fff';c.font='bold 31px Arial';c.fillText('100',423,239);
    c.font='20px Arial';c.fillText('Non poudrés',27,247);
    c.beginPath();c.arc(445,61,30,0,6.29);c.strokeStyle='#f3fbfd';c.lineWidth=3;c.stroke();
    c.font='bold 30px Arial';c.fillText('L',436,71);
  });
  const side=m.make('gants-face',640,166,(c,w,h)=>{
    c.fillStyle='#1853a6';c.fillRect(0,0,w,h);
    c.fillStyle='#d7e6fb';c.fillRect(0,137,w,29);
    c.fillStyle='#fbfbfc';c.font='bold 46px Arial';c.fillText('GANTS',20,65);
    c.fillStyle='#6fc1fa';c.fillText('NITRILE',200,65);
    c.fillStyle='#fff';c.font='26px Arial';c.fillText('Usage unique',23,109);
    c.font='bold 49px Arial';c.fillText('L',447,89);c.fillText('100',525,89);
  });
  return {top,side};
}

function gloves(root,m,art,turn) {
  const box=root.part('emporter-gants').child([0,0,0],[0,turn,0]);
  shadow(box,m,0,0,0,.24,.134);
  box.put(bevel,m.polymer,[0,.032,0],[.222,.064,.116],undefined,0x1950a2);
  box.put(plane,art.top,[0,.0642,0],[.215,.114,1],flat);
  box.put(plane,art.side,[0,.032,.0582],[.214,.061,1]);
  box.put(ball,m.polymer,[0,.0644,0],[.047,.006,.02],undefined,0xefece8);
  for(let i=0;i<4;i++){
    box.put(soft,m.cream,[.012*i-.028,.069+.002*Math.cos(i),.012],[.014,.009,.029+.006*i],[.19,.23*i-.38,i*.13]);
  }
}

function labels(root,m,n) {
  const roll=root.part('emporter-rouleau-etiquettes');
  const ring=lathe([[.026,0],[.051,0],[.051,.034],[.026,.034],[.026,0]],22);
  for(let i=0;i<n;i++){
    const reel=roll.child([0,i*.034,0],[0,.4*i,0]);
    reel.put(ring,m.polymer,[0,0,0],undefined,undefined,0xf1dcac);
    for(let j=0;j<9;j++){
      const tag=reel.child([0,.016,0],[0,Math.PI*2*j/9,0]);
      tag.put(bevel,m.polymer,[0,0,.05],[.031,.024,.004],undefined,0xb6ce59);
      disc(tag,m.dark,.011,0,.052,.008,.001);
    }
  }
  roll.put(bevel,m.polymer,[.016,.017,.055],[.075,.024,.001],[0,.66,.067],0xa5c552);
}

function pens(root,m) {
  const desk=root.part('emporter-stylos');
  desk.put(lathe([[0,0],[.039,0],[.04,.071],[.039,.074],[.037,.074],[.036,.004],[0,.004]],24),m.pane,[0,0,0]);
  for(const [i,col] of [0x225a99,0xee8c34,0x313032,0x2a3eae,0xa02334,0xeeeeea].entries()){
    const pen=desk.child([.01*Math.cos(i*2),.005,.013*Math.sin(i*2)],[.23*Math.cos(i*2),0,.246*Math.sin(i*2)]);
    const h=i%2?.144:.119;
    pen.put(cylinder,m.polymer,[0,h/2,0],[.005,h,.005],undefined,i%2?col:0xe7e3de);
    pen.put(cylinder,m.polymer,[0,h-.009,0],[.006,.029,.006],undefined,col);
    pen.box(m.trim,[.006,h-.018,0],[.003,.026,.003]);
  }
  desk.put(hoop,m.inox,[0,.073,0],[.04,.04,.04],flat);
}

function cards(root,m) {
  const tray=root.part('emporter-pinces-prix');
  tray.box(m.polymer,[0,.003,0],[.179,.006,.115],undefined,0xc49363);
  for(const i of [-1,1]){
    tray.box(m.polymer,[0,.024,i*.055],[.178,.049,.005],undefined,0xae7c4c);
    tray.box(m.polymer,[i*.086,.024,0],[.006,.049,.113],undefined,0xe2b582);
  }
  for(let i=0;i<5;i++){
    const card=tray.child([.005*Math.cos(i),.008,-.033+i*.013],[-.24+i*.07,.035*i,0]);
    card.put(bevel,i===2?m.wood:m.dark,[0,.045,0],[.134,.087,.006]);
    card.box(m.etched,[.021,.061,.004],[.068,.003,.001]);
    card.put(soft,m.enamel,[-.035,.079,.007],[.019,.041,.012]);
    line(card,m.trim,.0015,[[-.044,.083,.012],[-.044,.11,.016],[-.026,.11,.016],[-.026,.083,.012]]);
  }
}

// u is measured along the same front as the two scales. All the small
// objects between them rest on the back ledge, leaving the steel strip free.
export function supplies(deck,m,{u,depth}) {
  const at=(pos,d=1.06)=>deck.child([u-pos,.11,d-depth]);
  const art=cartonArt(m);
  smallScale(at(3.21,1.027),m);
  gloves(at(2.948),m,art,-.014);
  gloves(at(2.716),m,art,.029);
  pens(at(2.368),m);
  labels(at(2.239),m,3);
  cards(at(2.041),m);
  const sign=at(2.51);
  sign.put(bevel,m.dark,[0,.003,0],[.149,.006,.103],[0,.081,0]);
  sign.box(m.polymer,[-.038,.006,.003],[.016,.001,.088],[0,.081,0],0xbad36d);
  for(let i=0;i<3;i++)sign.box(m.cream,[.009,.0064,i*.018-.021],[.056-i*.009,.001,.002],[0,.087,0]);
  const small=at(4.236);
  small.put(bevel,m.cream,[0,.008,0],[.094,.016,.119]);
  small.put(bevel,m.inox,[-.009,.018,0],[.072,.005,.11]);
  small.box(m.etched,[.035,.017,0],[.012,.003,.041]);
  for(const pos of [4.53,4.428]){
    const roll=at(pos);
    roll.put(lathe([[.018,0],[.047,0],[.047,.097],[.018,.097],[.018,0]],24),m.cream,[0,0,0]);
  }
}

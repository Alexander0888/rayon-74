import { CatmullRomCurve3, ExtrudeGeometry, Shape, Vector3 } from 'three';
import { ball, cylinder, lathe, plane, tau, tubes } from '../../../model.js';
import { bevel, caster, disc, fasteners, hoop, line, shadow, soft } from './tools.js';

const orange=0xf7800a, lemon=0xffa019;

function hopper(root,m) {
  const top=root.part('emporter-corbeille').child([0,1.436,-.006]);
  top.put(lathe([[.092,0],[.095,.023],[.13,.035],[.153,.155],[.156,.159],[.156,.164],
    [.148,.164],[.146,.154],[.123,.039],[.08,.035],[.08,0]],40),m.polished,[0,0,0]);
  top.put(cylinder,m.dark,[0,.029,0],[.083,.008,.083]);
  const point=(a,r,h)=>[Math.cos(a)*r,h,Math.sin(a)*r];
  const wire=[];
  for(const [r,y] of [[.155,.164],[.189,.213],[.219,.27],[.235,.31]]){
    wire.push(Array.from({length:65},(_,i)=>point(i*tau/64,r,y)));
  }
  for (let i=0;i<19;i++){
    const a=i*tau/19;
    const path=[point(a-.092,.149,.156),point(a-.113,.207,.242),point(a-.112,.24,.323)];
    for(let j=0;j<=8;j++){
      const t=j*Math.PI/8;
      path.push(point(a-.111*Math.cos(t),.24+.009*Math.sin(t),.33+.048*Math.sin(t)+.003*Math.cos(3*a)));
    }
    path.push(point(a+.113,.207,.242),point(a+.092,.149,.156));
    wire.push(path);
  }
  top.put(tubes(wire,.00235,6),m.polished,[0,0,0]);
  top.box(m.inox,[0,.291,.226],[.035,.048,.003]);
  top.rod(m.trim,[0,.159,.151],[0,.291,.211],.003);
  // Curved feed channel on the left. Cross-rings follow the tangent of
  // the same arc as the long wires, all the way into the upper orange cup.
  const chute=top.part('emporter-goulotte');
  const rail=new CatmullRomCurve3([[-.095,.081,.016],[-.171,.059,.021],[-.218,-.024,.03],
    [-.207,-.112,.036],[-.156,-.172,.047],[-.1,-.177,.049]].map(v=>new Vector3(...v)));
  const hoops=[],lengthwise=[];
  function position(t,a) {
    const p=rail.getPoint(t),v=rail.getTangent(t);
    const r=.044*Math.cos(a);
    return [p.x-v.y*r,p.y+v.x*r,p.z+.044*Math.sin(a)];
  }
  for(let i=0;i<=7;i++)hoops.push(Array.from({length:25},(_,j)=>position(i/7,j*tau/24)));
  for(let i=0;i<8;i++)lengthwise.push(Array.from({length:25},(_,j)=>position(j/24,i*tau/8)));
  chute.put(tubes([...hoops,...lengthwise],.00265,6),m.trim,[0,0,0]);
}

function drive(root,m) {
  const gears=root.part('emporter-coupelles');
  for(const s of [-1,1]){
    for(const [x,y,r] of [[.067,1.278,.063],[.109,1.154,.048],[.126,1.075,.031]]){
      const drum=gears.child([s*x,y,.089],[0,0,s*.19]);
      disc(drum,m.polymer,0,0,0,r,.071,orange);
      disc(drum,m.polymer,0,0,.039,r*.96,.008,0xc8540a);
      drum.put(hoop,m.polymer,[0,0,.046],[r,r,r],undefined,lemon);
      for(let i=0;i<6;i++){
        const ear=drum.child([0,0,0],[0,0,i*tau/6]);
        ear.put(soft,m.polymer,[0,r*.896,.002],[r*.31,r*.27,.08],undefined,orange);
      }
    }
    const cone=gears.child([s*.058,1.126,.106]);
    cone.put(ball,m.polymer,[0,0,0],[.046,.05,.039],undefined,lemon);
  }
  const cross=root.part('emporter-croix');
  for(const s of [-1,1]) cross.put(soft,m.enamel,[0,1.21,.157],[.226,.039,.035],[0,0,s*.587]);
  disc(cross,m.dark,0,1.21,.178,.039,.014);
  disc(cross,m.polished,0,1.21,.187,.011,.006);
  // Thin guard with a second, convex lower section and bright rolled edge.
  const guard=new Shape();
  guard.moveTo(-.173,1.008);guard.lineTo(-.173,1.365);
  guard.lineTo(-.124,1.426);guard.lineTo(.117,1.426);
  guard.lineTo(.175,1.363);guard.lineTo(.175,1.008);guard.closePath();
  const shield=root.part('emporter-capot');
  shield.put(new ExtrudeGeometry(guard,{depth:.123,bevelThickness:.003,bevelSize:.004,bevelSegments:2}),
    m.smoked,[0,0,.032]);
  const rim=[[-.169,1.008,.193],[-.184,1.075,.193]];
  for(let i=0;i<=24;i++){
    const a=Math.PI*i/24;
    rim.push([-.183*Math.cos(a),1.109+.182*Math.sin(a),.193]);
  }
  rim.push([.182,1.074,.193],[.167,1.008,.193]);
  line(shield,m.enamel,.005,[...rim,rim[0]]);
  const door=new Shape(rim.map(([x,y])=>({x,y})));
  shield.put(new ExtrudeGeometry(door,{depth:.022,bevelEnabled:false}),m.smoked,[0,0,.171]);
  for(const side of [-1,1]){
    disc(root,m.dark,side*.122,1.016,.193,.021,.019);
    root.put(ball,m.polymer,[side*.122,1.016,.209],[.016,.016,.012],undefined,lemon);
    for(const y of [1.064,1.234,1.39])disc(root,m.polished,side*.166,y,.159,.006,.006);
    line(root,m.dark,.006,[[side*.174,1.006,.166],[side*.174,1.356,.166],
      [side*.12,1.428,.166],[0,1.428,.166]]);
  }
}

function collector(root,m) {
  const tray=root.part('emporter-reservoir');
  shadow(tray,m,0,.722,.076,.331,.296);
  tray.put(bevel,m.trim,[0,.732,.088],[.276,.02,.228]);
  tray.put(soft,m.smoked,[0,.834,.092],[.264,.183,.211]);
  tray.put(soft,m.smoked,[0,.907,.092],[.272,.044,.219]);
  tray.put(bevel,m.polymer,[0,.783,.104],[.249,.077,.182],undefined,0x8e6026);
  for(const i of [-1,1]){
    tray.box(m.trim,[0,.88,.203],[.263,.004,.003]);
    line(tray,m.trim,.0028,[[i*.116,.898,.2],[i*.089,.845,.207],[i*.078,.815,.208],[i*.008,.815,.208]]);
  }
  disc(tray,m.etched,0,.765,.208,.017,.026);
  disc(tray,m.polymer,0,.765,.23,.012,.038,lemon);
  tray.put(cylinder,m.polymer,[0,.762,.242],[.016,.048,.016],undefined,orange);
  tray.put(cylinder,m.polished,[0,.739,.242],[.012,.009,.012]);
  tray.rod(m.trim,[0,.781,.242],[.032,.797,.233],.005);
  tray.put(soft,m.dark,[.042,.801,.23],[.036,.012,.012],[0,0,.28]);
  tray.rod(m.polished,[-.216,.958,.177],[.216,.958,.177],.0055);
  for(const s of [-1,1]){
    const x=s*.157;
    tray.put(soft,m.polished,[x,.953,.123],[.038,.032,.149]);
    tray.put(ball,m.trim,[s*.216,.958,.177],[.009,.009,.009]);
  }
  tray.put(cylinder,m.polymer,[0,.945,.115],[.012,.045,.012],undefined,0xb15a0b);
  tray.rod(m.trim,[-.149,.954,.198],[-.085,.954,.198],.01);
  tray.put(bevel,m.polymer,[-.123,.963,.204],[.059,.022,.019],undefined,lemon);
}

export function juicer(model,m,{w,d}) {
  const base=model.part('emporter-chassis-presse');
  for(const sx of [-1,1])for(const sz of [-1,1])caster(base,m,sx*.28,sz*.194,.034,.32*sx);
  base.box(m.polished,[0,.392,-.012],[w,.614,d-.036]);
  base.box(m.etched,[0,.405,.238],[.482,.554,.024]);
  base.put(bevel,m.polished,[0,.398,.252],[.472,.541,.015]);
  fasteners(base,m,0,.408,.26,.406,.494,.004);
  base.put(bevel,m.trim,[0,.704,0],[w,.036,d]);
  for(const s of [-1,1]){
    base.put(hoop,m.trim,[s*.3,.647,.253],[.019,.019,.046]);
    fasteners(base,m,s*.292,.539,.236,.052,.118);
  }
  base.rod(m.polished,[-.196,.535,.257],[-.196,.641,.257],.005);
  const machine=model.part('emporter-presse');
  shadow(machine,m,0,.722,-.112,.44,.295);
  machine.put(bevel,m.polished,[0,.833,-.137],[.373,.222,.237]);
  machine.put(bevel,m.trim,[0,1.183,-.097],[.382,.483,.286]);
  machine.put(soft,m.dark,[0,1.205,.047],[.339,.439,.023]);
  machine.put(bevel,m.polished,[0,1.429,-.044],[.311,.026,.295]);
  for(const s of [-1,1]){
    machine.put(bevel,m.polished,[s*.221,.812,-.03],[.103,.18,.394]);
    machine.put(bevel,m.inox,[s*.235,.943,-.211],[.11,.431,.026]);
    machine.put(bevel,m.trim,[s*.23,1.181,-.21],[.138,.049,.027],[0,0,-s*.75]);
    machine.put(bevel,m.inox,[s*.193,.995,-.095],[.026,.205,.255]);
    machine.box(m.polished,[s*.272,.861,-.073],[.005,.232,.265]);
    fasteners(machine,m,s*.223,.814,.168,.076,.129,.004);
    machine.put(bevel,m.trim,[s*.17,.946,.163],[.051,.087,.046]);
  }
  const indicator=machine.child([.192,1.234,-.096],[0,Math.PI/2,0]);
  indicator.box(m.dark,[0,0,0],[.102,.075,.006]);
  indicator.box(m.cream,[0,.014,.004],[.077,.024,.003],undefined,0x4c7a95);
  for(let i=-1;i<=1;i++) disc(indicator,m.polymer,i*.024,-.015,.004,.008,.006,i?0x4883b3:0x43ae61);
  drive(machine,m);
  collector(machine,m);
  hopper(machine,m);
  const feed=model.part('emporter-arrivee-presse');
  feed.rod(m.trim,[.211,.704,-.248],[.211,1.827,-.248],.009);
  for(const y of [.927,1.594]) feed.put(cylinder,m.etched,[.211,y,-.248],[.014,.008,.014]);
}

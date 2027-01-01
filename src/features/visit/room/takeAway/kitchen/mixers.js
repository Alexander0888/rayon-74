import { LatheGeometry, TorusGeometry, Vector2 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ball, cylinder, lathe, tau, tubes } from '../../../model.js';
import { bevel, disc, flat, hoop, line, shadow, soft } from './tools.js';

function plug(part,m,color,x,z,angle) {
  const p=part.child([x,.013,z],[0,angle,0]);
  p.put(soft,m.polymer,[0,0,0],[.04,.025,.052],undefined,color);
  p.put(bevel,m.polymer,[0,0,.022],[.044,.026,.009],undefined,color);
  p.put(cylinder,m.polymer,[0,0,-.034],[.009,.02,.009],[Math.PI/2,0,0],color);
  for(let i=0;i<4;i++)p.put(cylinder,m.polymer,[0,0,-.027-.004*i],[.011,.002,.011],[Math.PI/2,0,0],color);
  for(const [u,h] of [[-.01,0],[.01,0],[0,-.008]]){
    p.rod(m.trim,[u,h,.025],[u,h,.044],.002);
  }
  shadow(p,m,0,-.013,.004,.061,.082);
}

export function blender(root,m) {
  const white=0xece9e4;
  const base=root.part('emporter-socle-blender');
  shadow(base,m,0,0,.005,.217,.221);
  base.put(soft,m.etched,[0,.006,0],[.156,.012,.159]);
  base.put(soft,m.polymer,[0,.081,0],[.168,.146,.163],undefined,white);
  base.put(cylinder,m.cream,[0,.152,0],[.071,.025,.071]);
  for(const [z,r,mat] of [[.082,.031,m.cream],[.085,.026,m.trim],[.092,.023,m.dark],[.097,.019,m.etched]]){
    disc(base,mat,0,.07,z,r,.009);
  }
  for(let i=-3;i<=3;i++){
    const t=i*.426;
    base.box(m.dark,[.034*Math.sin(t),.07+.034*Math.cos(t),.082],[.0016,.003,.001],[0,0,-t]);
  }
  const jug=root.part('emporter-bol-blender');
  jug.put(lathe([[.001,.163],[.059,.163],[.064,.171],[.067,.205],[.078,.36],
    [.079,.38],[.081,.383],[.08,.386],[.075,.386],[.063,.201],[.059,.176],[.001,.176]],36),m.pane,[0,0,0]);
  jug.put(hoop,m.pane,[0,.384,0],[.08,.08,.08],flat);
  for(let i=0;i<6;i++){
    const rib=jug.child([0,0,0],[0,i*tau/6+.15,0]);
    rib.rod(m.pane,[0,.192,.067],[0,.357,.078],.003);
  }
  for(let i=0;i<9;i++){
    const rib=jug.child([0,.208+i*.016,0],[0,.524,0]);
    rib.box(m.cream,[0,0,.069+i*.0012],[i%2?.009:.016,.001,.001]);
  }
  jug.put(cylinder,m.trim,[0,.207,0],[.012,.08,.012]);
  for(const s of [-1,1])jug.put(bevel,m.trim,[.022*s,.192,0],[.046,.004,.018],[s*.24,0,.165*s]);
  const handle=jug.child([0,0,0],[0,-.73,0]);
  handle.put(soft,m.polymer,[0,.269,.109],[.026,.191,.03],undefined,white);
  for(const s of [-1,1])handle.put(soft,m.polymer,[0,.27+s*.087,.089],[.026,.023,.068],undefined,white);
  // The lid was laid diagonally with the low edge slid inside the jug.
  const lid=root.part('emporter-couvercle-blender').child([.008,.389,-.006],[.063,0,-.296]);
  lid.put(cylinder,m.polymer,[0,0,0],[.084,.013,.084],undefined,white);
  lid.put(cylinder,m.cream,[0,-.012,0],[.069,.017,.069]);
  lid.put(cylinder,m.pack,[0,.012,0],[.053,.018,.053],undefined,0xeae5dc);
  lid.put(cylinder,m.pane,[0,.024,0],[.035,.014,.035]);
  lid.put(bevel,m.cream,[-.08,0,0],[.029,.013,.026]);
  const cord=root.part('emporter-fiche-blanche');
  const path=[[.056,.043,-.052],[.096,.011,-.022],[.113,.007,.091],[.104,.006,.144],
    [.004,.007,.156],[-.047,.013,.143]];
  line(cord,m.cream,.004,path,32);
  plug(cord,m,white,-.088,.143,-1.57);
}

function mixerBowl(part,m) {
  part.put(lathe([[.001,.042],[.072,.042],[.094,.052],[.111,.067],[.124,.095],[.132,.188],
    [.133,.223],[.138,.225],[.138,.23],[.132,.232],[.128,.222],[.124,.134],
    [.119,.097],[.105,.073],[.079,.058],[.001,.056]],48),m.polished,[0,0,0]);
  part.put(hoop,m.trim,[0,.229,0],[.134,.134,.134],flat);
  const wire=[];
  for(let i=0;i<9;i++){
    const a=tau*i/9;
    wire.push(Array.from({length:19},(_,j)=>{
      const v=j/18,r=.006+.073*Math.sin(Math.PI*v)**.72;
      return [Math.sin(a+v*.6)*r,.241-.168*(v*v*(3-2*v)),Math.cos(a+v*.6)*r];
    }));
  }
  part.put(tubes(wire,.00175,5),m.trim,[0,0,0]);
  part.put(cylinder,m.trim,[0,.261,0],[.013,.067,.013]);
  const guard=part.part('emporter-protection-robot');
  const start=.38,span=tau-1.09;
  const surface=new LatheGeometry([[.139,.216],[.144,.224],[.144,.235],[.133,.243],[.053,.263]]
    .map(([r,y])=>new Vector2(r,y)),48,start,span);
  guard.put(surface,m.pane,[0,0,0]);
  guard.put(new TorusGeometry(.143,.003,7,42,span),m.pane,[0,.237,0],undefined,[Math.PI/2,0,Math.PI/2-start-span]);
  for(const a of [start,start+span]){
    line(guard,m.pane,.003,[[Math.sin(a)*.144,.221,Math.cos(a)*.144],
      [Math.sin(a)*.144,.239,Math.cos(a)*.144],[Math.sin(a)*.051,.264,Math.cos(a)*.051]]);
  }
}

export function mixer(root,m) {
  const base=root.part('emporter-socle-robot');
  shadow(base,m,0,0,0,.336,.458);
  base.put(cylinder,m.dark,[0,.009,.069],[.122,.018,.122]);
  base.put(soft,m.enamel,[0,.022,-.044],[.235,.041,.31]);
  base.put(cylinder,m.enamel,[0,.024,.069],[.129,.035,.129]);
  base.put(cylinder,m.etched,[0,.041,.069],[.095,.006,.095]);
  base.put(soft,m.enamel,[0,.191,-.131],[.158,.331,.141]);
  base.put(cylinder,m.dark,[0,.287,-.134],[.083,.026,.076]);
  for(const [x,r,metal] of [[.081,.043,m.trim],[.087,.04,m.dark],[.096,.031,m.enamel]]){
    base.put(cylinder,metal,[x,.149,-.145],[r,.014,r],[0,0,Math.PI/2]);
  }
  for(let i=0;i<9;i++){
    const a=i*.54-.48;
    base.box(m.cream,[.096,.149+.036*Math.cos(a),-.145+.036*Math.sin(a)],[.004,.002,.002],[a,0,0]);
  }
  base.put(bevel,m.trim,[.085,.223,-.159],[.021,.035,.018],[.33,0,0]);
  const head=root.part('emporter-tete-robot');
  const capsule=new RoundedBoxGeometry(.178,.151,.371,4,.072);
  head.put(capsule,m.enamel,[0,.382,-.017]);
  const trim=new RoundedBoxGeometry(.181,.152,.373,3,.072);
  head.put(trim,m.polished,[0,.382,-.017],[1,.059,1]);
  head.put(cylinder,m.enamel,[0,.308,.069],[.084,.066,.084]);
  head.put(cylinder,m.pane,[0,.278,.069],[.075,.014,.075]);
  head.put(cylinder,m.polished,[0,.271,.069],[.033,.012,.033]);
  for(let i=0;i<7;i++)head.box(m.etched,[0,.358+i*.006,-.202],[.051,.002,.005]);
  mixerBowl(root.part('emporter-bol-robot').child([0,0,.069]),m);
  const cord=root.part('emporter-fiche-noire');
  line(cord,m.dark,.004,[[.013,.17,-.198],[.106,.09,-.231],[.129,.011,-.154],[.118,.008,-.218],
    [-.013,.032,-.252],[-.178,.067,-.255],[-.233,.019,-.153],[-.276,.009,-.036],
    [-.316,.014,.083],[-.316,.013,.122]],51);
  plug(cord,m,0x26252a,-.316,.165,.07);
}

import { ball, cylinder, plane } from '../../../model.js';
import { bevel, caster, disc, fasteners, frame, handle, line, soft } from './tools.js';
import { rotors, spindle } from './spits.js';

function panel(part,m) {
  const plate=m.make('master',384,2048,(c,w,h)=>{
    c.fillStyle='#242124';c.fillRect(0,0,w,h);
    c.textAlign='center';c.fillStyle='#e4e3df';
    c.font='bold 65px Arial';c.fillText('CB',192,105);
    c.fillRect(95,124,194,4);
    c.fillStyle='#d14934';c.fillRect(198,133,91,7);
    c.save();c.translate(192,311);c.scale(1.27,1.27);
    c.lineCap=c.lineJoin='round';c.lineWidth=7;
    c.strokeStyle='#f36721';c.beginPath();c.moveTo(-39,43);
    c.bezierCurveTo(-46,15,-101,-15,-56,-44);
    c.bezierCurveTo(-33,-61,-17,-42,-10,-42);
    c.bezierCurveTo(26,-68,52,-46,64,-41);c.lineTo(69,-22);c.lineTo(80,-13);
    c.quadraticCurveTo(93,40,58,43);c.closePath();c.stroke();
    c.beginPath();c.moveTo(-57,-42);c.lineTo(-84,-70);c.stroke();
    c.fillStyle=c.strokeStyle;
    for(const [x,y] of [[-88,-65],[-79,-75]]){c.beginPath();c.arc(x,y,8,0,6.3);c.fill();}
    c.strokeStyle='#ffcc34';c.lineWidth=5;
    for(const x of [-21,0,21]){
      c.beginPath();c.moveTo(x,-65);c.bezierCurveTo(x-3,-77,x+16,-73,x,-92);c.stroke();
    }
    c.restore();
    c.font='300 97px "Helvetica Neue",Arial';c.fillStyle='#f3f2e9';
    c.fillText('chicken',192,477,345);c.fillText('master',192,563,345);
    c.fillStyle='#d7532c';c.fillRect(42,609,300,4);
    c.fillStyle='#e0ddd8';c.font='34px Arial';
    for(const [x,y,t] of [[108,1313,'☼'],[269,1313,'⟷'],[108,1496,'marche'],[269,1496,'0 / 1']])c.fillText(t,x,y);
    c.font='bold 32px Arial';c.fillText('ARRÊT',192,1718);
  },{emissiveIntensity:.12});
  part.put(bevel,m.dark,[0,1.395,.286],[.158,.841,.025]);
  part.put(plane,plate,[0,1.39,.301],[.151,.804,1]);
  const screen=m.make('minuterie',256,382,(c,w,h)=>{
    c.fillStyle='#12181c';c.fillRect(0,0,w,h);
    c.fillStyle='#b8c1bc';c.textAlign='center';c.font='23px Arial';
    c.fillText('RÔTISSERIE',128,60);
    c.fillStyle='#f7b562';c.font='bold 54px monospace';c.fillText('184°',128,152);
    c.font='45px monospace';c.fillStyle='#e5e9d5';c.fillText('00:32',128,249);
    c.fillStyle='#8ac994';c.fillRect(32,294,128,6);c.fillStyle='#455253';c.fillRect(160,294,62,6);
  },{emissiveIntensity:.57});
  part.put(soft,m.enamel,[0,1.422,.306],[.132,.243,.02]);
  part.put(plane,screen,[0,1.423,.3162],[.101,.163,1]);
  for(const [x,y,color] of [[-.033,1.244,0xf1eee6],[.033,1.244,0x207cce],[-.033,1.17,0x28b549],[.033,1.17,0x29282a]]){
    disc(part,m.polished,x,y,.303,.021,.008);
    disc(part,m.dark,x,y,.31,.018,.01);
    disc(part,m.polymer,x,y,.316,.014,.009,color);
  }
  part.put(bevel,m.polymer,[.033,1.17,.324],[.01,.037,.009],[0,0,.69],0xd14034);
  const mushroom=part.part('emporter-arret-gril');
  disc(mushroom,m.polymer,0,1.069,.305,.043,.012,0xf5c51b);
  disc(mushroom,m.polymer,0,1.069,.325,.019,.037,0xd61729);
  disc(mushroom,m.polymer,0,1.069,.345,.031,.021,0xf02b31);
  mushroom.put(ball,m.polymer,[0,1.069,.355],[.031,.031,.006],undefined,0xe61d23);
  disc(part,m.trim,0,.89,.303,.033,.005);
  disc(part,m.polymer,0,.89,.307,.03,.003,0x217bb5);
  for(const i of [-1,1])part.box(m.cream,[i*.009,.89,.31],[.015,.021,.002],[0,0,i*.13]);
}

function gloves(model,m) {
  for (const [z,angle] of [[.018,.055],[.17,-.038]]){
    const hook=model.part('emporter-crochet');
    hook.rod(m.trim,[-.5,1.787,z],[-.565,1.787,z],.005);
    hook.rod(m.trim,[-.565,1.787,z],[-.565,1.808,z],.005);
    const glove=model.part('emporter-manique').child([-.559,1.789,z],[angle,0,.042]);
    line(glove,m.dark,.004,[[0,-.07,-.026],[0,.002,0],[0,-.07,.026]],14);
    glove.put(soft,m.dark,[0,-.117,0],[.032,.135,.099]);
    glove.put(soft,m.polymer,[0,-.254,0],[.035,.186,.094],undefined,0xe86c13);
    glove.put(ball,m.polymer,[0,-.333,0],[.017,.052,.046],undefined,0xd65313);
    glove.put(ball,m.polymer,[-.009,-.235,.044],[.019,.064,.024],[.29,0,0],0xe15912);
    for(let i=-3;i<=3;i++)glove.box(m.polymer,[-.017,-.263,.012*i],[.002,.122,.002],undefined,0xc84f12);
  }
}

function cupboard(model,m) {
  const base=model.part('emporter-pied-gril');
  for(const s of [-1,1])for(const t of [-1,1])caster(base,m,s*.434,t*.274,.04,.18*s,0x963722);
  base.box(m.etched,[0,.45,-.052],[.976,.70,.653]);
  base.box(m.inox,[0,.110,-.037],[.992,.02,.693]);
  base.box(m.dark,[0,.451,.282],[.803,.685,.02]);
  for(const side of [-1,1]) {
    const door=model.part('emporter-porte-basse');
    door.put(bevel,m.inox,[side*.444,.456,.283],[.101,.697,.048]);
    door.put(bevel,m.inox,[side*.198,.456,.307],[.381,.687,.035]);
    door.box(m.polished,[side*.013,.453,.347],[.011,.674,.056]);
    for(const y of [.169,.739]){
      door.put(soft,m.dark,[side*.391,y,.328],[.043,.061,.015]);
      door.put(cylinder,m.dark,[side*.391,y,.338],[.008,.048,.008]);
    }
  }
  base.box(m.inox,[0,.823,-.031],[1.007,.046,.714]);
  base.rod(m.trim,[-.487,.136,.263],[-.487,.719,.263],.011);
  base.rod(m.dark,[-.487,.524,.263],[-.487,.724,.263],.017);
}

export function rotisserie(model,m,{w,d,height:h}) {
  cupboard(model,m);
  const {x,y}=spindle;
  const wall=model.part('emporter-chambre');
  wall.box(m.etched,[0,1.37,-d/2+.023],[w,1.048,.046]);
  wall.box(m.hearth,[x,y,-.343],[.791,.75,.009]);
  wall.box(m.inox,[-.486,1.373,-.031],[.038,1.067,.634]);
  wall.box(m.inox,[.415,1.373,-.042],[.180,1.067,.612]);
  for(const s of [-1,1]) {
    wall.box(m.hearth,[x+s*.392,y,-.04],[.005,.765,.622]);
    wall.box(m.hearth,[x,y+s*.307,-.304],[.782,.122,.117],[s*.74,0,0]);
  }
  wall.box(m.hearth,[x,1.023,-.023],[.79,.02,.632]);
  for(const s of [-1,1]) {
    wall.box(m.trim,[x+s*.369,1.037,-.017],[.009,.011,.588]);
    wall.box(m.trim,[x,1.037,-.017+s*.292],[.742,.011,.009]);
  }
  wall.put(plane,m.contact,[x,1.034,-.039],[.772,.579,1],[-Math.PI/2,0,0]);
  wall.box(m.inox,[x,.926,-.032],[.855,.174,.699]);
  wall.put(bevel,m.inox,[x,.908,.333],[.836,.139,.047]);
  wall.put(bevel,m.polished,[x,.991,.336],[.848,.025,.081]);
  wall.box(m.etched,[.416,.907,.275],[.176,.176,.05]);
  wall.box(m.hearth,[x,1.774,-.035],[.796,.019,.632]);
  wall.box(m.inox,[0,1.837,-.035],[w,.119,.683]);
  wall.put(bevel,m.trim,[0,h-.012,-.034],[w,.024,.689]);
  for(const s of [-1,1]){
    const lamp=wall.part('emporter-lumiere-gril');
    lamp.rod(m.hearth,[x-.38,1.747,s*.204-.028],[x+.38,1.747,s*.204-.028],.018);
    lamp.rod(m.amber,[x-.369,1.734,s*.204-.028],[x+.369,1.734,s*.204-.028],.012);
  }
  rotors(model,m);
  const door=model.part('emporter-vitre-gril');
  frame(door,m.dark,x,y,.278,.851,.822,.052,.022);
  frame(door,m.trim,x,y,.304,.853,.84,.036,.035);
  frame(door,m.enamel,x,y,.299,.791,.78,.019,.009);
  door.put(plane,m.pane,[x,y,.303],[.772,.757,1]);
  for(const i of [-1,1]){
    const cy=y+i*.294;
    door.put(cylinder,m.polished,[-.489,cy,.306],[.014,.082,.015]);
    fasteners(door,m,-.477,cy,.324,.018,.049);
  }
  handle(door,m,.324,1.345,.305,.241);
  panel(model.part('emporter-panneau-gril').child([.419,0,0]),m);
  gloves(model,m);
}

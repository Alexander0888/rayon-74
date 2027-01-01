import { cylinder, lathe, plane, tubes } from '../../../model.js';
import { bevel, disc, fasteners, hoop, line, shadow, soft } from './tools.js';
import { crate, pot } from './storage.js';
import { temperature } from './bench.js';

function mineralWater(part,m) {
  shadow(part,m,0,0,0,.087,.089);
  const pet=lathe([[.002,0],[.023,0],[.028,.006],[.026,.01],[.03,.016],[.03,.039],
    [.027,.043],[.03,.048],[.03,.109],[.027,.113],[.03,.118],[.029,.128],[.025,.137],
    [.012,.153],[.012,.161]],24);
  part.put(pet,m.pane,[0,0,0]);
  part.put(pet,m.polymer,[0,.001,0],[.902,.987,.902],undefined,0xb0c6d0);
  part.put(cylinder,m.trim,[0,.152,0],[.013,.01,.013]);
  part.put(cylinder,m.polymer,[0,.163,0],[.015,.015,.015],undefined,0x5499b6);
  const label=m.make('eau',384,122,(c,w,h)=>{
    c.fillStyle='#b2dfed';c.fillRect(0,0,w,h);
    c.fillStyle='#fff';c.beginPath();c.moveTo(3,101);
    for(let i=0;i<9;i++)c.lineTo(i*48,i%2?11:68);
    c.lineTo(w,105);c.fill();
    c.font='italic bold 39px Georgia';c.fillStyle='#d94455';c.fillText('Eau',154,88);
  });
  part.put(cylinder,label,[0,.078,0],[.0307,.044,.0307],[0,Math.PI,0]);
}

function racks(part,m) {
  const c=part.part('emporter-grilles-rangees');
  crate(c,m,0,0,0,.576,.181,.284);
  shadow(c,m,0,0,0,.629,.33);
  const wire=[];
  for(let i=-8;i<=8;i++){
    const x=.031*i;
    wire.push([[x,0,-.111],[x,0,.111]]);
  }
  for(const z of [-.111,0,.111])wire.push([[-.262,0,z],[.262,0,z]]);
  for(const x of [-.261,.261])wire.push([[x,0,-.111],[x,0,.111]]);
  const rack=tubes(wire,.0034,6);
  for(let i=0;i<4;i++){
    const slope=-.344-.052*i;
    const y=.017+.014*i-.261*Math.sin(slope);
    const shelf=c.child([-.002,y,.001],[0,0,slope]);
    shelf.put(rack,m.trim,[0,0,0]);
    for(const x of [-.259,.259])shelf.rod(m.trim,[x,0,-.102],[x,.011,-.102],.005);
  }
}

export function serviceFridge(model,m,{w,d},top) {
  const base=model.part('emporter-froid');
  base.box(m.etched,[0,.05,0],[w-.068,.10,d-.063]);
  base.box(m.inox,[0,.483,-.041],[w,.77,d-.082]);
  base.put(bevel,m.inox,[0,top-.023,0],[w,.046,d]);
  const door=base.child([0,0,d/2-.021]);
  door.box(m.dark,[0,.473,-.038],[w-.021,.752,.05]);
  door.put(bevel,m.inox,[0,.572,0],[w-.021,.518,.032]);
  door.box(m.etched,[0,.842,-.008],[w-.022,.029,.018]);
  door.put(bevel,m.trim,[0,.829,.014],[w-.067,.014,.01]);
  door.put(bevel,m.inox,[0,.199,-.007],[w-.015,.211,.036]);
  door.box(m.etched,[-.102,.199,.011],[.492,.173,.004]);
  for(let i=0;i<6;i++)door.box(m.trim,[-.102,.122+.03*i,.012],[.499,.011,.013],[.4,0,0]);
  door.box(m.etched,[.254,.202,.013],[.2,.169,.004]);
  temperature(door,m,.238,.214,.014);
  fasteners(door,m,-.094,.199,.016,.519,.174);
  const counter=model.child([0,top,0]);
  racks(counter.child([.016,0,-.181],[0,-.052,0]),m);
  pot(counter.part('emporter-faitout'),m,.135,0,.157,.142,.167);
  mineralWater(counter.part('emporter-eau').child([-.143,0,.061]),m);
}

export function dishwasher(model,m,{w,d,height}) {
  const base=model.part('emporter-pieds-hobart');
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=sx*.304,z=sz*.283-.034;
    base.put(cylinder,m.dark,[x,.012,z],[.025,.024,.025]);
    base.box(m.trim,[x,.094,z],[.041,.147,.041]);
  }
  const body=model.part('emporter-caisson-hobart');
  body.box(m.inox,[0,.501,-.035],[w-.063,.715,d-.088]);
  body.put(bevel,m.inox,[0,.485,.303],[w-.059,.671,.031]);
  body.box(m.etched,[0,.837,.298],[w-.032,.028,.037]);
  body.box(m.trim,[0,.803,.318],[w-.063,.027,.004]);
  for(const x of [-.178,.178])disc(body,m.dark,x,.771,.32,.007,.004);
  fasteners(body,m,0,.452,.32,.604,.56);
  body.rod(m.etched,[.223,.084,.271],[.223,.17,.271],.016);
  const hood=model.part('emporter-cloche-hobart');
  hood.put(bevel,m.inox,[0,1.238,-.028],[w-.062,.777,d-.115]);
  hood.box(m.trim,[0,.86,.279],[w-.059,.019,.04]);
  hood.box(m.trim,[0,1.627,.274],[w-.057,.015,.038]);
  const bar=hood.part('emporter-levage');
  for(const s of [-1,1]){
    const x=s*.359;
    bar.rod(m.dark,[s*.334,1.411,-.194],[s*.375,1.411,-.194],.028);
    line(bar,m.dark,.015,[[x,1.409,-.194],[x,1.374,-.093],[x,1.15,.148],[x,1.038,.228],
      [x,.993,.306],[s*.342,.991,.339],[s*.278,.991,.34]],34,10);
    bar.rod(m.trim,[s*.338,1.304,-.16],[s*.338,.865,-.16],.016);
  }
  bar.put(bevel,m.inox,[0,.991,.337],[.643,.044,.039]);
  const panel=model.part('emporter-commandes-hobart');
  panel.put(bevel,m.inox,[0,height-.048,-.031],[w-.027,.096,d-.082]);
  panel.put(bevel,m.enamel,[0,height-.047,.297],[.29,.081,.012]);
  disc(panel,m.polished,0,1.672,.303,.029,.008);
  disc(panel,m.dark,0,1.672,.309,.021,.008);
  panel.put(hoop,m.cool,[0,1.672,.31],[.026,.026,.031]);
  disc(panel,m.cream,-.098,1.672,.305,.006,.003);
  for(let i=0;i<4;i++)panel.box(m.etched,[.078,1.65+i*.012,.304],[.051,.003,.002]);
  const badge=m.make('hobart',460,108,(c,w,h)=>{
    c.fillStyle='#15161a';c.fillRect(0,0,w,h);c.fillStyle='#bdbcb7';c.fillRect(8,8,w-16,h-16);
    c.fillStyle='#18191b';c.font='bold 80px Arial';c.textAlign='center';c.fillText('HOBART',230,82);
  });
  hood.put(plane,badge,[0,1.55,.2801],[.141,.033,1]);
  const conduit=body.part('emporter-raccords');
  for(const x of [-.16,.12]){
    conduit.rod(m.trim,[x,.212,-.349],[x,1.704,-.349],.012);
    for(const y of [.24,.749,1.473])conduit.put(cylinder,m.etched,[x,y,-.349],[.015,.032,.015]);
    line(conduit,m.dark,.011,[[x,.29,-.348],[x,.107,-.317],[x,.05,-.216],[x+.076,.149,-.091]],18);
  }
}

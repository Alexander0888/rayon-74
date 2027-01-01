import { ExtrudeGeometry, Path, Shape, Vector2 } from 'three';
import { ball, cylinder, lathe, plane, tau } from '../../../model.js';
import { bevel, flat, hoop, line, shadow, soft } from './tools.js';

// The crescent feed and circular tube are hollow all the way to the
// cutter plate. Both are built in the inclined motor's coordinate frame.
function opening(r,inside=false) {
  const profile=inside?new Path():new Shape();
  const pts=Array.from({length:44},(_,i)=>{
    const a=i*tau/44;
    return new Vector2(.92*r*Math.cos(a)-.031*Math.pow(Math.sin(a),2),1.49*r*Math.sin(a));
  });
  profile.setFromPoints(pts);profile.closePath();
  return profile;
}

function feeders(head,m) {
  const side=head.part('emporter-goulotte-large').child([-.053,.018,0]);
  const shell=opening(.062);
  shell.holes.push(opening(.056,true));
  side.put(new ExtrudeGeometry(shell,{depth:.116,bevelEnabled:false}),m.inox,[0,0,0],undefined,flat);
  side.put(new ExtrudeGeometry(opening(.059),{depth:.005,bevelEnabled:false}),m.etched,[0,0,0],undefined,flat);
  for(let i=-2;i<=2;i++){
    for(let j=-1;j<=1;j++)side.put(cylinder,m.dark,[j*.019-.01,.006,i*.027],[.004,.002,.004]);
  }
  const round=head.part('emporter-goulotte-ronde').child([.071,.018,.004]);
  round.put(lathe([[.034,0],[.059,0],[.059,.123],[.063,.127],[.063,.131],[.059,.135],[.034,.135],
    [.033,.132],[.033,.015],[.034,0]],36),m.trim,[0,0,0]);
  round.put(cylinder,m.dark,[0,.008,0],[.034,.012,.034]);
  round.put(hoop,m.polymer,[0,.134,0],[.052,.052,.052],flat,0x479189);
  const hinge=head.part('emporter-levier-coupe');
  for(const z of [-.071,.016,.072]){
    hinge.put(bevel,m.inox,[-.134,.011,z],[.059,.036,.036]);
    hinge.rod(m.polished,[-.151,.026,z-.018],[-.151,.026,z+.018],.015);
  }
  hinge.rod(m.etched,[-.151,.026,-.107],[-.151,.026,.102],.007);
  hinge.rod(m.trim,[-.153,.024,0],[-.153,.164,0],.011);
  hinge.put(ball,m.polished,[-.153,.166,0],[.021,.021,.021]);
  const plunger=hinge.child([-.153,.148,0],[0,-1.144,.42]);
  plunger.rod(m.trim,[0,0,0],[.094,0,-.016],.01);
  plunger.put(new ExtrudeGeometry(opening(.052),{depth:.012,bevelEnabled:false}),m.etched,
    [.097,-.007,0],undefined,flat);
  plunger.put(cylinder,m.dark,[.097,.019,0],[.021,.033,.021]);
  plunger.put(cylinder,m.polymer,[.097,.041,0],[.026,.012,.026],undefined,0xd33630);
}

export function cutter(root,m) {
  const foot=root.part('emporter-base-coupe');
  shadow(foot,m,0,0,0,.373,.421);
  for(const x of [-.122,.122])for(const z of [-.17,.131]){
    foot.put(cylinder,m.dark,[x,.008,z],[.024,.016,.024]);
  }
  foot.put(soft,m.inox,[0,.039,-.019],[.338,.046,.398]);
  foot.put(soft,m.trim,[0,.067,-.069],[.312,.069,.281]);
  const badge=m.make('coupe',448,144,(c,w,h)=>{
    c.fillStyle='#6eaca8';c.fillRect(0,0,w,h);
    c.fillStyle='#16508a';c.font='bold 64px Arial';c.fillText('BRUNNER',56,95);
    c.fillStyle='#bc3823';c.font='italic 25px Arial';c.fillText('anliker',63,35);
  });
  foot.put(plane,badge,[0,.0626,.139],[.142,.044,1],flat);
  const drum=root.part('emporter-moteur-coupe').child([0,.102,-.118],[.669,0,0]);
  drum.put(cylinder,m.polished,[0,.024,0],[.141,.082,.141]);
  drum.put(cylinder,m.trim,[0,.146,0],[.131,.203,.131],undefined,0x238871);
  drum.put(cylinder,m.inox,[0,.254,0],[.14,.036,.14]);
  drum.put(cylinder,m.etched,[0,.274,0],[.143,.008,.143]);
  const head=drum.child([0,.279,0]);
  head.put(cylinder,m.inox,[0,.009,0],[.143,.018,.143]);
  feeders(head,m);
  const exit=head.part('emporter-sortie-coupe');
  exit.put(bevel,m.inox,[0,.007,.151],[.18,.016,.126]);
  exit.put(bevel,m.etched,[0,-.034,.164],[.179,.011,.114]);
  for(const s of [-1,1])exit.box(m.trim,[s*.087,-.015,.16],[.008,.042,.117]);
  exit.box(m.dark,[0,-.014,.145],[.169,.033,.005]);
  exit.put(bevel,m.inox,[.142,.006,.028],[.045,.034,.076]);
  exit.box(m.dark,[.151,.009,.04],[.029,.031,.036]);
  line(root,m.dark,.005,[[-.087,.047,-.181],[-.118,.028,-.237],[-.144,.013,-.241],
    [-.186,.011,-.135],[-.175,.013,-.042],[-.216,.013,-.039],[-.223,.028,-.164],[-.226,.042,-.202]],42);
}

import { BufferGeometry, SphereGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Vector2 } from 'three';
import { ball, cylinder, lathe, plane, randomSource, tau } from '../../../model.js';
import { bevel, disc, flat, hoop, line, soft } from './tools.js';

export const handWash=[
  {x:-.332,z:.055,w:.307,d:.427,r:.056,h:.161,drain:[.04,-.09]},
  {x:.235,z:.047,w:.457,d:.492,r:.083,h:.204,drain:[-.121,-.093]},
];

function corners({x,z,w,d,r},inset=0) {
  const points=[];
  for(let q=0;q<4;q++){
    const cx=x+(q===0||q===3?1:-1)*(w/2-r),cz=z+(q<2?1:-1)*(d/2-r);
    for(let j=0;j<=8;j++){
      const a=(q+j/8)*Math.PI/2;
      points.push([cx+(r-inset)*Math.cos(a),cz+(r-inset)*Math.sin(a)]);
    }
  }
  return points;
}

// One continuous pressing: a rolled rim, near-vertical sides, then a
// smooth radius down to the floor. No top or cabinet slab spans a bowl.
function pressing(profile) {
  const {h}=profile,positions=[],index=[];
  let prev;
  for(const [y,shrink] of [[0,0],[.002,.002],[.003,.005],[.002,.008],[-.003,.011],
    [-.011,.012],[-h+.033,.018],[-h+.018,.021],[-h+.008,.026],[-h+.002,.033],[-h,.047]]) {
    const offset=positions.length/3;
    const ring=corners(profile,shrink);
    for(const [i,[x,z]] of ring.entries()){
      positions.push(x,y,z);
      if(prev!==undefined){
        const j=(i+1)%ring.length;
        index.push(prev+i,prev+j,offset+i,offset+i,prev+j,offset+j);
      }
    }
    prev=offset;
  }
  const n=positions.length/3-prev;
  const mid=positions.length/3;
  positions.push(profile.x,-h,profile.z);
  for(let i=0;i<n;i++)index.push(mid,prev+(i+1)%n,prev+i);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}

export function sinkDeck(root,m,w,d,profiles,prefix) {
  const shape=new Shape();
  shape.moveTo(-w/2,-d/2);shape.lineTo(w/2,-d/2);
  shape.lineTo(w/2,d/2);shape.lineTo(-w/2,d/2);shape.closePath();
  for(const [i,bowl] of profiles.entries()) {
    const {x,z,h,drain:[dx,dz]}=bowl;
    const path=new Path(corners(bowl).map(([a,b])=>new Vector2(a,-b)));
    path.closePath();
    shape.holes.push(path);
    const wash=root.part(prefix+'-cuve-'+i);
    wash.put(pressing(bowl),m.trim,[0,0,0]);
    const strainer=wash.part(prefix+'-bonde-'+i).child([x+dx,-h,z+dz]);
    strainer.put(cylinder,m.etched,[0,.001,0],[.032,.002,.032]);
    strainer.put(hoop,m.polished,[0,.0025,0],[.029,.029,.029],flat);
    strainer.put(cylinder,m.inox,[0,.0027,0],[.022,.001,.022]);
    strainer.put(cylinder,m.trim,[0,.004,0],[.006,.002,.006]);
    for(let j=0;j<7;j++){
      const a=j*tau/7;
      strainer.put(cylinder,m.dark,[.015*Math.cos(a),.0031,.015*Math.sin(a)],[.0037,.001,.0037]);
    }
  }
  const top=new ExtrudeGeometry(shape,{depth:.046,bevelEnabled:false});
  root.part(prefix+'-plateau').put(top,m.inox,[0,-.046,0],undefined,flat);
}

export function shortTap(part,m,x,z) {
  const tap=part.child([x,0,z]);
  tap.put(cylinder,m.polished,[0,.013,0],[.036,.026,.036]);
  line(tap,m.polished,.025,[[0,.02,0],[0,.101,0],[0,.141,.03],[0,.151,.094],[0,.121,.155]],24,14);
  tap.put(cylinder,m.etched,[0,.114,.154],[.018,.02,.018],[.29,0,0]);
  tap.put(cylinder,m.dark,[0,.104,.158],[.014,.001,.014],[.29,0,0]);
  tap.put(soft,m.etched,[0,.153,.033],[.032,.011,.059],[-.3,0,0]);
  tap.put(ball,m.polymer,[-.006,.16,.035],[.004,.002,.004],undefined,0x267cc3);
  tap.put(ball,m.polymer,[.006,.16,.035],[.004,.002,.004],undefined,0xd64736);
}

export function towels(root,m,large) {
  const soap=root.part('emporter-savon');
  if(!large) {
    soap.put(soft,m.polymer,[0,0,.059],[.122,.215,.118],undefined,0xf1e9dc);
    soap.put(ball,m.enamel,[0,-.008,.116],[.019,.031,.005]);
    soap.put(ball,m.polymer,[0,-.009,.119],[.012,.012,.004],undefined,0xba475e);
    soap.put(cylinder,m.dark,[0,-.108,.063],[.009,.008,.009]);
    soap.box(m.etched,[0,.054,.119],[.062,.011,.001]);
    return;
  }
  const box=root.part('emporter-papier');
  box.put(soft,m.cream,[0,0,.088],[.209,.321,.176]);
  box.put(soft,m.polymer,[0,.015,.105],[.222,.295,.165],undefined,0xf5f2ed);
  box.put(soft,m.etched,[.047,.146,.13],[.032,.033,.079],[-.41,0,0]);
  box.put(cylinder,m.polymer,[0,.162,.056],[.01,.015,.01],undefined,0x1f62bc);
  box.put(bevel,m.dark,[0,-.157,.084],[.078,.01,.029]);
  box.put(soft,m.cream,[0,-.176,.088],[.04,.037,.018],[-.21,0,.13]);
  for(const s of [-1,1])box.put(bevel,m.cream,[s*.009,-.196,.098],[.017,.027,.008],[-.49,0,s*.38]);
  box.put(plane,m.etched,[0,.026,.188],[.047,.006,1]);
}

export function cloths(root,m) {
  const shelf=root.part('emporter-lingettes');
  for(const s of [-1,1]) {
    shelf.box(m.pane,[s*.096,.105,.089],[.004,.21,.177]);
    shelf.box(m.trim,[s*.096,.105,.176],[.002,.208,.002]);
  }
  for(const y of [.002,.094])shelf.box(m.pane,[0,y,.087],[.196,.004,.174]);
  shelf.box(m.pane,[0,.149,.175],[.195,.109,.003]);
  shelf.put(bevel,m.cream,[.007,.037,.059],[.128,.065,.112]);
  const cloth=m.make('tissu',384,96,(c,w,h)=>{
    c.fillStyle='#e95c72';c.fillRect(0,0,w,h);
    for(let i=0;i<w+10;i+=8)for(let j=0;j<h;j+=6){
      c.fillStyle='#ff9c9e';c.fillRect(i-(j%12?4:0),j,4,3);
    }
  },{emissiveIntensity:.13});
  for(let i=0;i<6;i++){
    const towel=shelf.child([.003*Math.cos(i),.104+i*.014,.088],[0,.06*Math.sin(3*i),.028*Math.cos(4*i)]);
    towel.put(soft,cloth,[0,0,0],[.176,.016,.15],undefined,i%2?0xe3bbbb:0xffffff);
  }
}

export function frontSink(root,m,w,d,back) {
  const part=root.part('emporter-evier');
  sinkDeck(part,m,w,d,handWash,'emporter-evier');
  shortTap(part.part('emporter-robinet-court'),m,-.284,-.207);
  const tap=part.part('emporter-mitigeur').child([.271,0,-.259]);
  for(const [y,r,h] of [[.006,.034,.012],[.078,.026,.139],[.153,.022,.013],[.189,.019,.06]]){
    tap.put(cylinder,m.polished,[0,y,0],[r,h,r]);
  }
  line(tap,m.polished,.013,[[0,.217,0],[0,.275,0],[0,.31,.01],[0,.323,.037],[0,.323,.203],
    [0,.31,.233],[0,.276,.242]],27,12);
  tap.put(cylinder,m.etched,[0,.272,.242],[.016,.024,.016]);
  tap.rod(m.polished,[.018,.101,0],[.105,.101,0],.018);
  tap.rod(m.trim,[.092,.097,.013],[.093,.043,.051],.005);
  disc(tap,m.polymer,.081,.101,.018,.004,.002,0x1463ac);
  tap.put(cylinder,m.dark,[0,.259,.242],[.013,.004,.013]);
  towels(part.child([-.255,.401,back]),m,false);
  towels(part.child([-.046,.4,back]),m,true);
  cloths(part.child([-.447,0,-.368]),m);
}

export const scullery=[
  {x:-.284,z:.044,w:.503,d:.518,r:.081,h:.231,drain:[-.046,-.13]},
  {x:.304,z:.068,w:.343,d:.395,r:.047,h:.167,drain:[.083,-.072]},
];

function shower(part,m) {
  const tap=part.part('emporter-douche');
  for(const [r,h,y] of [[.027,.02,.01],[.023,.139,.089],[.019,.162,.236],[.014,.163,.387]]){
    tap.put(cylinder,m.polished,[0,y,0],[r,h,r]);
  }
  for(const y of [.156,.24,.315,.423,.456])tap.put(cylinder,m.trim,[0,y,0],[.024,.014,.024]);
  tap.rod(m.trim,[.016,.135,0],[.119,.135,0],.024);
  tap.rod(m.polished,[.107,.138,.003],[.112,.229,-.007],.005);
  tap.put(cylinder,m.dark,[0,.28,0],[.021,.024,.021]);
  line(tap,m.polished,.013,[[0,.28,0],[0,.28,.059],[-.041,.301,.145],[-.066,.291,.22],
    [-.07,.266,.239],[-.07,.194,.241]],26,12);
  tap.put(cylinder,m.etched,[-.07,.187,.241],[.015,.027,.015]);
  tap.put(cylinder,m.dark,[-.07,.173,.241],[.012,.003,.012]);
  const arc=t=>{
    const a=t*Math.PI;
    return [.143*(1-Math.cos(a)),.461+.387*Math.sin(a),.081*(1-Math.cos(a))];
  };
  const hose=Array.from({length:46},(_,i)=>arc(i/45));
  line(tap,m.etched,.0105,hose,0,11);
  // A continuous helix, not alternating coloured segments on the centreline.
  const spiral=[],steps=476;
  for(let i=0;i<=steps;i++){
    const t=.738*i/steps, angle=t*Math.PI, phase=tau*34*i/steps;
    const [x,y,z]=arc(t),tx=.143*Math.sin(angle),ty=.387*Math.cos(angle),tz=.081*Math.sin(angle);
    const length=Math.hypot(tx,ty,tz),r=.0195;
    const sin=r*Math.sin(phase),cos=r*Math.cos(phase);
    spiral.push([x-.493*cos+.87*ty/length*sin,y-Math.hypot(tx,tz)/length*sin,z+.87*cos+.493*ty/length*sin]);
  }
  line(tap.part('emporter-ressort'),m.polished,.0034,spiral,0,6);
  const last=arc(.738),prev=arc(.716);
  tap.rod(m.dark,prev,last,.023);
  tap.rod(m.polished,[0,.43,0],[.286,.43,.162],.005);
  tap.put(cylinder,m.inox,[.286,.43,.162],[.023,.037,.023]);
  tap.rod(m.polished,[.286,.463,.162],[.286,.435,.162],.012);
  const spray=tap.part('emporter-pommeau').child([.286,.442,.162],[-.044,0,-.035]);
  spray.put(cylinder,m.dark,[0,-.083,0],[.021,.173,.021]);
  spray.put(cylinder,m.trim,[0,-.183,0],[.024,.031,.024]);
  spray.put(cylinder,m.dark,[0,-.205,0],[.033,.019,.033]);
  spray.put(cylinder,m.etched,[0,-.216,0],[.028,.004,.028]);
  for(let j=0;j<10;j++)spray.put(cylinder,m.dark,[.018*Math.sin(j*tau/10),-.219,.018*Math.cos(j*tau/10)],[.0017,.003,.0017]);
  line(spray,m.trim,.004,[[.02,-.026,.002],[.036,-.027,.003],[.041,-.122,.011],[.033,-.156,.011]],14);
}

function cleaner(part,m) {
  const bottle=part.part('emporter-nettoyant');
  const plastic=lathe([[.001,0],[.035,0],[.041,.009],[.041,.104],[.039,.121],[.023,.17],
    [.014,.185],[.014,.217],[.001,.217]],28);
  bottle.put(plastic,m.polymer,[0,0,0],[1,1,.69],undefined,0xeeeef1);
  bottle.put(cylinder,m.polymer,[0,.213,0],[.02,.019,.02],undefined,0xd82732);
  bottle.put(soft,m.polymer,[0,.237,-.001],[.035,.037,.071],[.08,0,0],0xe32032);
  bottle.put(bevel,m.polymer,[0,.206,.029],[.015,.049,.009],[-.453,0,0],0xc6242d);
  bottle.put(bevel,m.polymer,[0,.116,.026],[.061,.021,.002],[0,0,-.23],0x784a99);
  bottle.box(m.polymer,[0,.079,.028],[.039,.008,.002],undefined,0xa4a4ae);
}

function soapStation(dept,m) {
  const block=dept.part('emporter-doseur-plonge');
  block.put(soft,m.cream,[0,0,.064],[.143,.234,.128]);
  block.put(bevel,m.etched,[0,-.103,.059],[.131,.107,.118]);
  block.put(bevel,m.polymer,[0,-.044,.13],[.13,.013,.002],undefined,0x9bc448);
  disc(block,m.inox,0,-.103,.127,.029,.027);
  line(block,m.trim,.005,[[0,-.147,.06],[0,-.162,.06],[0,-.165,.137],[0,-.178,.212]],15);
}

function drops(root,m,w,d) {
  const rand=randomSource(128);
  const beads=root.part('emporter-gouttes');
  const drop=new SphereGeometry(1,7,5);
  for (let i=0;i<128;i++){
    const x=(rand()-.5)*(w-.086),z=(rand()-.5)*(d-.1);
    if(scullery.some(b=>Math.abs(b.x-x)<b.w/2+.009&&Math.abs(b.z-z)<b.d/2+.009))continue;
    const r=.0015+.0045*rand();
    beads.put(drop,m.pane,[x,.0004,z],[r,r*.63,r*1.17]);
    beads.put(drop,m.polished,[x+r*.38,.0005+r*.35,z+r*.29],[r*.27,r*.25,r*.196]);
  }
}

export function wallSink(deck,m,{w,d}) {
  const back=-d/2;
  sinkDeck(deck,m,w,d,scullery,'emporter-plonge');
  for(const s of [-1,1])deck.box(m.inox,[s*(w/2-.006),.071,0],[.012,.154,d]);
  deck.box(m.inox,[0,.066,back+.046],[w-.024,.132,.092]);
  deck.box(m.trim,[0,.132,back+.046],[w-.025,.006,.092]);
  shower(deck.child([-.201,0,-.245]),m);
  shortTap(deck.part('emporter-robinet-plonge'),m,.293,-.194);
  const insert=deck.part('emporter-grille-evier').child([.264,-scullery[1].h,.018],[0,.151,0]);
  insert.put(soft,m.cream,[0,.004,0],[.141,.008,.151]);
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++) {
    insert.put(cylinder,m.etched,[i*.012,.008,j*.012],[.003,.001,.003]);
  }
  cleaner(deck.child([.491,0,-.194],[0,-.52,0]),m);
  cloths(deck.child([-.51,.135,back+.005]),m);
  soapStation(deck.child([.064,.541,back]),m);
  towels(deck.child([.389,.569,back]),m,true);
  deck.rod(m.trim,[.201,.135,back+.015],[.201,.894,back+.015],.012);
  for(const y of [.187,.437,.752])deck.put(cylinder,m.etched,[.201,y,back+.015],[.015,.014,.015]);
  drops(deck,m,w,d);
}

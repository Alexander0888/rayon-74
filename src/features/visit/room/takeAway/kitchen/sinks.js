import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Vector2 } from 'three';
import { ball, cylinder, plane, tau } from '../../../model.js';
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

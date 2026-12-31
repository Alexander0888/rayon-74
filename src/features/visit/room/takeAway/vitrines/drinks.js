import { skin, pet } from './shapes.js';

// Body diameter, overall height, contents, closure and print. mm.
const bottles = {
  redShot:[46,138,0xb03921,0x35333a,'petit'],
  goldShot:[46,138,0xf19818,0x35333a,'petit'],
  orange:[74,221,0xfa7912,0x302f35,'frais'],
  carrot:[66,190,0xe45109,0x323138,'frais'],
  prune:[44,136,0x481429,0xefd1d8,'prune'],
  apple:[53,154,0xb26623,0xfffdf4,'pommeBoisson'],
  mango:[53,154,0xffab0d,0xfffdf4,'mangue'],
  red:[53,154,0xcf3d28,0xfffdf4,'rouge'],
  citrusDrink:[68,171,0xffa00f,0x171830,'orange'],
  orangeDrink:[68,171,0xf48e10,0x171830,'orangeVerte'],
  lemonDrink:[68,171,0xffc719,0x171830,'orangeCitron'],
};

function bottle(g,type) {
  const [w,h,juice,cap,art]=bottles[type];
  const blue=type.endsWith('Drink'), white=w===53, dark=w>60&&!blue;
  const lid=blue?w*.66:white?34:w<50?31:39;
  const u=lid/w, base=h-16, shoulder=h-(blue?45:40);
  const rings=[[0,.76,.47],[1,.87,.53],[4,.971,.67],[9,.988,.94],
    [shoulder,.988,1.04],[shoulder+6,.962,1.1],[base-9,u+.13,1.13],
    [base-5,u-.055,.83],[base,u-.052,.68]];
  g.loft(0,0,0,w,w,-1,rings,juice,skin.wet,5);
  const glass=rings.map(([y,s])=>[y+.05,Math.min(1,s+.012)]);
  g.loft(0,0,0,w,w,-1,glass,0xffffff,pet.wall,6,0);
  if(!g.coarse)for(const i of [3,7,base-4]) {
    const dia=i>10?lid+2:w;
    g.loft(0,i,0,dia,dia,-1,[[0,.97],[.77,1],[1.99,.96]],0xffffff,pet.edge,5,0);
  }
  g.loft(0,base,0,lid,lid,-1,[[0,.87,.44],[.7,.972,.7],[3,.972,.91],
    [3.8,.926,.56],[4.2,1,.85],[14,1],[16,.923,1.15]],cap,blue?skin.black:skin.matte,7);
  if(!g.coarse) {
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12, x=.494*lid*Math.sin(a),z=.494*lid*Math.cos(a);
      g.rod([x,base+5,z],[x,h-2.9,z],.77,cap,skin.matte,1);
    }
    g.loft(0,h-.64,0,lid*.76,lid*.76,-1,[[0,1],[.55,1],[.64,.91]],cap,pet.edge,5,0);
  }
  if(blue){
    g.loft(0,h,0,lid*.77,lid*.77,-1,[[0,1],[.44,.997],[.83,.94],[.44,.895],[0,.875]],0x7a87af,skin.foil,7,0);
    g.loft(0,h,0,lid*.53,lid*.53,-1,[[0,1],[.33,.975],[.52,.925]],0x232637,skin.black,6,2);
  }
  const r=w*.501;
  if(dark){
    g.wrap('band',0,shoulder-15,0,r,r,12,6.28,0,24);
    g.wrap('ticket',0,17,0,r,r,shoulder-39,1.52,.75,9);
    g.wrap('manor',0,shoulder-19,0,r+.19,r+.19,18,.55,-.052,6);
  } else {
    const bottom=blue?18:11;
    g.wrap(art,0,bottom,0,r,r,shoulder-bottom-4,Math.PI*1.21,0,19);
    g.wrap(white||blue?'ticket':art,0,bottom,0,r,r,shoulder-bottom-4,Math.PI*.785,Math.PI,13);
  }
}

function soup(g) {
  g.loft(0,0,0,98,98,-1,[[0,.80,.54],[3,.85],[65,.969],[67,.989]],0x221c22,skin.black,6);
  g.wrap('soupe',0,12,0,43.84,47.26,42,3.01);
  g.slab(0,67,0,95,7,95,-1,0xffa113,skin.wet);
  g.loft(0,64,0,101,101,-1,[[0,.97],[3,1],[6,.985],[11,.973],[12,.92]],0xffffff,pet.wall,7,2);
  g.loft(0,67,0,101,101,-1,[[0,1],[1,.995],[1.5,.982]],0xffffff,pet.edge,7,0);
  g.label('rougeSoupe',0,76.2,0,52,47,.08);
}

export const drinks = {soup,...Object.fromEntries(Object.keys(bottles).map(name=>[name,bottle]))};

export function fruitDrinks(stack) {
  // Black caps on the long case, just ahead of the last cream pots.
  for(let j=0;j<4;j++)for(let i=0;i<6;i++) {
    if(j===0&&i===2||j===3&&i===0)continue;
    const x=5.485+i*.057+.006*Math.sin(3*j+i);
    const d=.063+j*.057+.005*Math.cos(i*4+j);
    stack((i+j)%3===0?'redShot':'goldShot',0,x,d,1,Math.sin(i*3+j)*.65);
  }
  for(let j=0;j<4;j++)for(let i=0;i<2;i++) {
    stack(!i&&j?'carrot':'orange',0,5.891+i*.081-.023*j,.064+j*.084+.003*Math.sin(j+2*i),1,.14*Math.sin(i+j*2));
  }
}

export function fan(stack) {
  // Successive rows follow the two mitres. Even the shoulders of the
  // tallest bottles remain on the exposed part of the deck.
  for(let j=0;j<6;j++) {
    const d=.049+j*.059;
    const start=.034+d*Math.tan(Math.PI/8);
    const slim=[3,3,2,2,1,1][j];
    for(let i=0;i<slim;i++) stack('prune',0,start+i*.048,d,1,.32*Math.sin(i*2+j));
    const first=start+.048*slim+.011;
    const count=[11,11,11,10,10,9][j];
    for(let i=0;i<count;i++){
      const x=first+i*.0573;
      const type=['apple','mango','red','apple','mango','apple','apple'][(i+2*j)%7];
      stack(type,0,x,d+.0013*Math.cos(i+j),1,.597*Math.cos(i+j*3.8));
    }
  }
  for(const [i,[x,d,n]] of [[.907,.081,1],[.862,.192,2],[.815,.305,2],[.762,.431,1]].entries()) {
    stack('soup',0,x,d,n,.17*Math.sin(i));
  }
}

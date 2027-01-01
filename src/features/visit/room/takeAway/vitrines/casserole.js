import { skin, pet, tau } from './shapes.js';

const black=0x211b1b;
function handle(g,side) {
  for(const z of [-39,39]) {
    g.rod([131*side,151,z],[157*side,151,z],13,0x796d55,skin.foil,4);
    g.bead(149*side,151,z,21,25,21,black,skin.black,4);
  }
  function loop(i) {
    const a=i*Math.PI/20;
    return [side*(150+48*Math.sin(a)),151+15*Math.sin(a),43*Math.cos(a)];
  }
  for(let i=0;i<20;i++){
    g.rod(loop(i),loop(i+1),15,black,skin.black,3);
    g.bead(...loop(i),15.1,15.1,15.1,black,skin.black,2);
  }
  g.rod([side*151,152,-43],[side*151,152,43],18,black,skin.black,4);
}

function pasta(g,x,angle) {
  g.at([x,11.39,80],[.057,0,angle],()=>{
    g.loft(0,0,0,56,48,6,[[0,.92,.7],[5,1,.79],[290,.978],[338,1.01],
      [345,.978,1,.77],[353,1,.88,.12],[356,1,1,.09]],0xbf9659,skin.paper,4);
    for (const z of [1,-1]) {
      g.at([0,0,0],[0,z===1?0:Math.PI,0],()=>{
        g.face('spaghetti',0,191,24.6,50,119);
        g.face('ticket',3,315,24.67,30,21);
      });
    }
    for(let i=0;i<6;i++) {
      const x=-25+9*i;
      g.rod([x,329,22],[x+3,351,3],1.1,0xa67d44,skin.paper,2);
    }
    g.slab(0,352,0,56,4,5,1,0xdbc08d,skin.paper);
  });
}

function bottle(g) {
  g.at([-51,13.79,-54],[0,0,.195],()=>{
    g.loft(0,0,0,61,61,-1,[[0,.81],[3,.98],[18,1],[228,1],[238,.95],[251,.66],
      [258,.469],[263,.398],[346,.398]],0x190f14,skin.black,8);
    g.wrap('salento',0,166,0,30.9,30.9,62,2.86,-.36);
    g.slab(0,284,0,27,65,27,-1,0x171417,skin.matte);
    g.slab(0,344,0,29,9,29,-1,0x191819,skin.black);
  });
  g.at([7,10.39,-57],[0,0,.067],()=>{
    g.loft(0,0,0,48,48,-1,[[0,.86],[6,1],[210,1],[226,.95],[238,.62],[244,.49],
      [291,.47],[294,.54]],0xb28631,skin.foil,7);
    g.wrap('olio',0,159,0,24.4,24.4,65,3.29,-.26);
    g.loft(0,286,0,31,31,-1,[[0,.78],[3,1],[21,.97],[24,.92]],0xf9ce61,skin.foil,9);
    for(let j=0;j<18;j++){
      const p=i=>[Math.sin(i*tau/18)*15,288+(i%3)*.5,Math.cos(i*tau/18)*15];
      g.rod(p(j),p(j+1),1.3,0xe0b443,skin.foil,2);
    }
  });
  g.at([68,10.93,-48],[0,0,-.061],()=>{
    const sauce=[[0,.93,.57],[4,1,.83],[205,1],[217,.97],[250,.8],[267,.795]];
    g.loft(0,0,0,68,68,-1,sauce,0x661818,skin.wet,8);
    g.loft(0,0,0,70,70,-1,sauce,0xffeeee,pet.wall,8);
    g.slab(0,267,0,56,8,56,-1,0xb1281c,skin.black);
    g.slab(0,266,0,58,3,58,-1,0xd53727,skin.wet);
  });
}

function lid(g) {
  // A separate channel between pasta and bottles. The rear edge leans
  // away from the shopper, while the knob faces the two paper sleeves.
  g.at([-4,264,3],[1.455,0,0],()=>{
    g.loft(0,0,0,277,277,-1,[[0,1],[4,.92],[11,.69],[15,.33],[16,.17]],
      0xe2edf1,pet.film,14,2);
    g.loft(0,0,0,286,286,-1,[[-4,.985,.56],[-3,1],[4,1,1.1],[6,.994],[6,.965],[2,.958],[0,.962],[-4,.966]],
      0xc7b8a3,skin.foil,15,0);
    g.loft(0,16,0,62,62,-1,[[0,.67],[6,.58],[14,.43],[22,.98],[28,1],[32,.866]],black,skin.black,9);
    g.slab(-89,6,22,11,6,11,-1,0xbbbfc3,skin.foil);
    g.slab(-89,12,22,6,1,6,-1,black,skin.matte);
  });
}

export function casserole(g) {
  g.loft(0,0,0,292,292,-1,[[0,.77,.53],[3,.807,.66],[10,.878,.85],[18,.91,.89],[31,.935,.98],
    [122,.951],[183,.966],[191,.997,1.11],[194,1],[195,.978],[192,.965],[184,.95],[30,.914,.55],[9,.8,.24]],
  black,skin.matte,15);
  for(const side of [-1,1]) handle(g,side);
  bottle(g);
  // Low concealed rest for the lower arc, between the two rows.
  g.slab(-4,9,18,41,112.2,14,3,black,skin.matte);
  lid(g);
  pasta(g,-31,.044);
  pasta(g,31,-.024);
}

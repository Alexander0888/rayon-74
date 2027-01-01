import { ball, cylinder, lathe, plane, tau } from '../../../model.js';
import { across, bevel, flat, line, shadow, soft } from './tools.js';

function bottles(ledge,m) {
  const label=m.make('gourde',224,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#2ccecb');g.addColorStop(.47,'#198bad');g.addColorStop(1,'#224578');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='#d2f6fc';c.font='bold 16px Arial';
    for(let i=0;i<6;i++){
      c.fillText(8+i*2+' h',96,100+i*68);c.fillRect(52,95+i*68,32,3);
    }
  });
  const flask=ledge.part('emporter-gourde').child([-.067,0,0]);
  shadow(flask,m,0,0,0,.11,.11);
  flask.put(cylinder,label,[0,.105,0],[.047,.21,.047],[0,Math.PI-.176,0]);
  flask.put(cylinder,m.polymer,[0,.216,0],[.048,.028,.048],undefined,0x183d82);
  line(flask,m.polymer,.006,[[-.032,.222,0],[-.026,.25,0],[.028,.24,0],[.034,.22,0]],15);
  const orange=ledge.part('emporter-jus-atelier').child([.203,0,0]);
  shadow(orange,m,0,0,0,.11,.11);
  const silhouette=lathe([[.001,0],[.034,0],[.042,.006],[.043,.016],[.043,.151],
    [.041,.162],[.023,.197],[.021,.216],[.017,.222]],32);
  orange.put(silhouette,m.polymer,[0,0,0],undefined,undefined,0xe5ae34);
  orange.put(silhouette,m.pane,[0,.001,0],[1.035,1,1.035]);
  orange.put(cylinder,m.trim,[0,.218,0],[.024,.018,.024],undefined,0xd8c077);
  orange.put(cylinder,m.polymer,[0,.053,0],[.044,.012,.044],undefined,0x80a733);
  const juice=m.make('jus-atelier',320,114,(c,w,h)=>{
    c.fillStyle='#fcf4dd';c.fillRect(0,0,w,h);
    c.fillStyle='#164638';c.font='italic bold 39px Georgia';c.fillText('Orange',82,70);
  });
  orange.put(cylinder,juice,[0,.082,0],[.044,.049,.044],[0,Math.PI,0]);
}

function film(root,m) {
  const dispenser=root.part('emporter-derouleur').child([0,0,-.207]);
  shadow(dispenser,m,0,0,0,.441,.199);
  dispenser.put(bevel,m.polymer,[0,.018,0],[.394,.036,.172],undefined,0xddd8c9);
  dispenser.put(cylinder,m.polymer,[0,.066,-.004],[.039,.361,.039],across,0xe9b960);
  dispenser.put(cylinder,m.pane,[0,.066,-.004],[.041,.36,.041],across);
  for(const s of [-1,1]){
    const x=s*.19;
    dispenser.put(soft,m.cream,[x,.061,-.013],[.012,.091,.136]);
    dispenser.put(cylinder,m.etched,[x,.068,-.004],[.018,.018,.018],across);
    dispenser.put(cylinder,m.dark,[s*.209,.097,.084],[.011,.065,.011],across);
  }
  dispenser.box(m.inox,[0,.05,.079],[.379,.051,.013]);
  dispenser.rod(m.polished,[-.194,.097,.084],[.194,.097,.084],.007);
  dispenser.rod(m.polymer,[-.19,.103,-.061],[.19,.103,-.061],.002);
  dispenser.put(plane,m.pane,[0,.102,.041],[.359,.094,1],[-1.443,0,0]);
  for(let i=-4;i<=4;i++) {
    const x=i*.034;
    dispenser.rod(m.pane,[x,.108,-.008],[x+.01,.098,.083],.0007);
  }
  const print=m.make('film',448,60,(c,w,h)=>{
    c.fillStyle='#e6ddd4';c.fillRect(0,0,w,h);c.fillStyle='#a93f36';
    c.font='bold 39px Georgia';c.fillText('Film alimentaire',66,43);
  });
  dispenser.put(plane,print,[0,.025,.087],[.139,.017,1]);
}

function laptop(root,m) {
  const mac=root.part('emporter-portable').child([.009,0,.132],[0,-.043,0]);
  shadow(mac,m,0,0,0,.372,.256);
  for(const s of [-1,1])for(const t of [-1,1])mac.put(cylinder,m.dark,[s*.133,.0015,t*.088],[.009,.003,.009]);
  mac.put(soft,m.trim,[0,.01,0],[.319,.014,.219]);
  mac.box(m.dark,[0,.017,0],[.314,.002,.214]);
  mac.put(bevel,m.inox,[0,.021,0],[.319,.006,.219]);
  mac.put(soft,m.etched,[0,.016,.109],[.063,.002,.002]);
  mac.put(ball,m.dark,[0,.0241,0],[.012,.0008,.012]);
  mac.put(ball,m.dark,[.007,.0241,.015],[.003,.0007,.005],[0,.67,0]);
  mac.put(bevel,m.dark,[-.168,.011,-.058],[.019,.007,.016]);
  line(mac.part('emporter-cordon-portable'),m.dark,.0022,[[-.172,.011,-.058],[-.21,.009,-.063],
    [-.225,.008,-.136],[-.23,.03,-.207],[-.217,.116,-.264],[-.116,.114,-.316],
    [.117,.112,-.333],[.214,.121,-.345],[.263,.153,-.363]],48);
}

function powerBlocks(deck,m) {
  const block=deck.part('emporter-alimentations');
  for(const [i,x] of [0,.061,-.048].entries()) {
    const wire=block.child([x,0,.027*i],[0,.161*i-.32,0]);
    wire.put(bevel,m.dark,[0,.024,0],[.045,.048,.092]);
    wire.put(soft,m.enamel,[0,.049,.007],[.032,.012,.048]);
    const points=Array.from({length:80},(_,j)=>{
      const a=j*tau/29;
      return [.062*Math.sin(a),.013+.00056*j,.079*Math.cos(a)];
    });
    line(wire,m.dark,.0037,[[0,.028,.046],...points,[.003,.096,-.039],[0,.119,-.077]]);
  }
  block.put(bevel,m.enamel,[0,.124,-.077],[.18,.027,.176]);
  for(const side of [-1,1])block.box(m.etched,[side*.082,.056,-.096],[.013,.112,.037]);
  block.put(soft,m.cream,[.014,.175,-.078],[.053,.076,.069]);
  block.put(soft,m.dark,[-.049,.185,-.076],[.038,.095,.051],[.096,0,0]);
}

export function wrapping(root,m) {
  film(root,m);
  laptop(root,m);
  bottles(root.child([0,.11,-.391]),m);
  powerBlocks(root.child([.291,0,-.207],[0,0,0],[.53,1,.85]),m);
}

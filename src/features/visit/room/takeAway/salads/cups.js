import { Serving, skin } from './serving.js';
import { surfaceSupport } from './support.js';
import { tau } from '../../../model.js';
const {sin,cos,min,max,hypot}=Math;

const ivory=[0xffedbb,0xfedd92,0xffefa9,0xffecbc,0xffefa5,0xfff7d4,0xffe49a];
const mint=[0x355912,0x7b830b,0x48661b,0x2e5717];
const pepper=[0xcd2611,0xe62810,0xd11511,0xf34112,0xe51b0e];

function semolina(g){
  const phase=g.rand()*tau, height=[55.4,56.8,51.4][g.variant];
  const surface=(x,z)=>height-5.1*(x*x+z*z)/2704 + 2.34*sin(.14*x+phase)*cos(.154*z)+
    1.61*sin(.23*z+.14*x)+1.8*cos(.085*x-.07*z+phase);
  const side=(a,y)=>47+.115*y+1.33*sin(6*a+phase+y*.15)+.82*sin(13*a-y*.32);
  g.group('semoule');
  g.patch(88,43,(u,v,i,j)=>{
    const a=tau*u, r=j<=22?1:(43.01-j)/21;
    const s=sin(a),c=cos(a);
    const end=surface(52*r*s,52*r*c);
    const y=2.4+(end-2.4)*min(1,j/22);
    const d=side(a,y)*r+g.between(-.72,.53);
    return [s*d,j<22?y:y+g.between(-1.1,1.1),c*d,g.pick(ivory),g.between(.74,1.02),skin.grain,u,v];
  });
  // Couscous is fine enough that it reads as a broken granular surface.
  // Use real grains both along the wall and on the top, with a coarser
  // underlying layer that survives reduction to the distant index range.
  function grain(x,y,z,i) {
    const r=g.between(.76,1.47);
    g.piece(x,y,z,r,g.between(.73,1.12)*r,r*.89,g.pick(ivory),skin.grain,{
      shape:.68,rough:.21,cols:5,rows:2,pitch:g.between(-.39,.39),medium:i%9?0:1,distant:0,
    });
  }
  g.group('grains');
  for(let i=0;i<1580;i++){
    const a=i*2.39996322973+phase,s=sin(a),c=cos(a);
    const y=g.between(3.4,surface(52*s,52*c));
    const d=side(a,y)+g.between(-.43,.83);
    grain(s*d,y,c*d,i);
  }
  g.scatter(1170,0,0,51.4,51.4,(x,z,r,i)=>grain(x,surface(x,z)+g.between(-.45,1.03),z,i));

  // Pepper, chopped mint and tomato segments mixed throughout the cup.
  for(const herb of [false,true]){
    g.group(herb?'menthe':'poivrons');
    const total=herb?132:31;
    for(let j=0;j<total;j++){
      const a=phase+j*2.39996,wall=j<total*.55;
      const y=g.between(7,height-11);
      const d=wall?side(a,y)-g.between(.3,herb?1:4):g.between(9,48);
      const x=sin(a)*d,z=cos(a)*d;
      const h=wall?y:surface(x,z)-(herb?0:1.6);
      const r=herb?g.between(.71,2.51):g.between(3.7,7.1);
      g.piece(x,h,z,r,herb&&!wall?.8:r*.81,r*g.between(.43,1.11),g.pick(herb?mint:pepper),
        herb?skin.spinach:skin.tomato,{angle:a,rough:.26,shape:herb?.72:.46,cols:7,rows:4,
          pitch:g.between(-.48,.49),tilt:g.between(-.38,.3),distant:herb?0:3});
    }
  }
  for(let i=0;i<4;i++){
    const a=phase+i*1.645,d=i===1?24:38;
    const x=d*sin(a),z=d*cos(a);
    g.cut('cherry',x,surface(x,z)-5.1,z,21,10,22,i%2===0?2.68:.98,a);
  }
}


// A cut side on each chunk keeps the cucumber distinct from a green
// cube. The dark peel follows the outside curve, seeds sit in the flesh.
export function cucumber(g,x,y,z,a,scale=1,seeds=true) {
  const w=g.between(9,13)*scale,d=g.between(8.4,10.8)*scale,h=g.between(7.3,9.6)*scale;
  const tilt=g.between(-.43,.42),pitch=g.between(-.35,.38);
  const base=g.pick([0xd7e580,0xc1da73,0xe3eeaa,0xd5e992]);
  const rind=g.pick([0x264813,0x416313,0x557816,0x354a0a]);
  g.piece(x,y,z,w,h,d,base,skin.cucumber,{
    angle:a,pitch,tilt,cols:20,rows:9,shape:.46,rough:.076,
    deform(p,X,Y,Z){
      p[2]-=w*.39*X*X;
      p[0]*=.89+.141*Z;
      if(Z>.91) p[3]=rind;
      else if(Z>.78) p[3]=0x80a031;
      else if(Z<-.24)p[3]=0xf0f2b8;
      p[4]*=.91+.072*sin(X*27+2*Y);
    },
  });
  if(!seeds)return;
  for(let i=0;i<5;i++){
    const u=w*g.between(-.52,.52),v=d*g.between(-.68,-.09),t=v-w*.39*(u*u)/(w*w);
    g.piece(x+u*cos(a)+t*sin(a),y+h-.23+tilt*u+pitch*v,z+t*cos(a)-u*sin(a),
      .77*scale,.42*scale,1.53*scale,0xf5edaa,skin.cucumber,
      {cols:6,rows:3,angle:a+g.between(-.43,.43),tilt,pitch,distant:0});
  }
}

// A dark olive with a through-hole. The light sinks into the pitted end.
export function olive(g,x,y,z,angle,r=8){
  const tilt=g.between(-1.36,1.36),c=cos(angle),s=sin(angle);
  const h=r*g.between(1.07,1.31),tint=g.pick([0x22141b,0x342226,0x180f17,0x2f1a21]);
  g.patch(20,17,(u,v,i,j)=>{
    const a=tau*u, outside=j<=12,b=v*17/12;
    const t=(b-.5)*2.58;
    const k=outside?cos(t):.272;
    const w=r*(k+.018*sin(5*a+j*.19)+.016*cos(9*a-1));
    const X=w*sin(a),Z=w*cos(a)*.94,Y=h*(outside?sin(t):.96-1.92*(j-12)/5);
    const z0=Z*cos(tilt)+Y*sin(tilt);
    return [x+c*X+s*z0,y+Y*cos(tilt)-Z*sin(tilt),z+c*z0-s*X,
      outside?tint:0x160c08,outside?.98+.08*sin(a*7+b*2):.29,skin.olive,u,v];
  },{caps:false,medium:2,distant:4});
}

const herbColours=[0x264916,0x30650b,0x336717,0x60841a,0x507916,0x1f5313];

export function minced(g,kind,count,w,d,top,x=0,z=0){
  const land=surfaceSupport(g,top,3);
  g.group(kind);
  g.scatter(count,x,z,w,d,(u,v,r,i)=>{
    const size=g.between(.65,2.69);
    land(()=>g.piece(u,0,v,size,.29+size*.071,size*g.between(.35,.84),g.pick(herbColours),skin.spinach,{
      cols:7,rows:3,shape:.49,rough:.58,pitch:g.between(-.57,.51),tilt:g.between(-.62,.58),medium:i%2?2:0,distant:0,
    }));
  });
}

function feta(g,x,y,z,a,top) {
  const r=g.between(6.65,9.01),color=g.pick([0xfff8df,0xfffdf6,0xfff7e3,0xffffed]);
  g.piece(x,y,z,r,r*.93,r,color,skin.shaving,{
    angle:a,shape:.24,rough:.076,rows:9,cols:16,tilt:g.between(-.34,.37),pitch:g.between(-.44,.42),
    deform(p,X,Y,Z){
      const notch=max(0,X+Y+Z-2.36);
      p[1]-=notch*5.1+g.between(-.29,.28);
      p[4]*=g.between(.84,1.09);
    },
  });
  if(top)for(let i=0;i<10;i++){
    g.piece(x+g.between(-r,r),y+g.between(.45,1.03)*r,z+g.between(-r,r),g.between(.4,1.4),.91,1.3,
      color,skin.shaving,{cols:5,rows:3,rough:.51,medium:0,distant:0});
  }
}

function greek(g){
  const phase=g.rand()*tau;
  const layer='tcfotcftcotcfctc';
  for(let j=0;j<3;j++){
    const offset=phase+j*.99;
    for(let i=0;i<16;i++){
      const a=offset+(i<11?i/11:i/5)*tau+g.between(-.077,.077);
      const r=(i<11?38.3+j*1.32:15.32)+g.between(-1.85,1.97);
      const x=sin(a)*r,z=cos(a)*r,top=j===2;
      const y=(j*17.19+12.7)+g.between(-3.06,3.22)+(top&&i>10?2:0);
      const part=layer[(i+g.variant*3+5*j)%layer.length];
      const yaw=a+g.between(-1.52,1.46);
      if(part==='t') {
        if(top&&i%3){
          const t=i%2===0?.43:2.69;
          g.cut('cherry',x,y+(i%2===0?6:-1.7),z,25,12.1,23,t,yaw,g.between(-.38,.32));
        } else {
          g.group('tomates');
          g.piece(x,y,z,11.4,10.41,12.08,g.pick([0xe0110d,0xe50707,0xcd240d,0xf2150d]),skin.tomato,
            {angle:yaw,rough:.082,cols:19,rows:10,shape:.83,pitch:g.between(-.48,.35)});
        }
      } else if(part==='c'){
        g.start({kind:'concombres',position:[x/1000,y/1000,z/1000],
          rotation:[g.between(-.85,.93),yaw,g.between(-.59,.61)]});
        cucumber(g,0,0,0,0,1.02,top);
        g.matrix.identity();
      } else if(part==='f'){
        g.start({kind:'feta',position:[x/1000,y/1000,z/1000],
          rotation:[g.between(-.64,.64),yaw,g.between(-.68,.52)]});
        feta(g,0,0,0,0,top);
        g.matrix.identity();
      } else {
        g.group('olives');
        olive(g,x,y+(top?3:0),z,yaw);
      }
    }
  }
  g.group('persil entre les dés');
  const count=g.positions.length/3;
  for(let j=0;j<330;j++){
    const k=3*Math.floor(g.rand()*count);
    const x=g.positions[k],y=g.positions[k+1],z=g.positions[k+2];
    if(hypot(x,z)<43 || y>56)continue;
    g.piece(x,y,z,1.66,1.43,.58,g.pick(herbColours),skin.spinach,
      {angle:Math.atan2(x,z),cols:6,rows:3,tilt:g.between(-.62,.61),rough:.42,medium:0,distant:0});
  }
  minced(g,'persil',142,48,48,64.2);
  const land=surfaceSupport(g,65,3);
  g.group('huile de tournesol');
  g.scatter(84,0,0,46,46,(x,z)=>{
    land(()=>g.piece(x,0,z,g.between(.51,1.34),.29,.63,0xf0c950,skin.sauce,
      {rows:3,cols:6,medium:0,distant:0}));
  });
}


// Farfalle have two faces, a pinched centre and a crimped cut on
// each wing. The folded edge is important when looking through the side.
export function farfalle(g,x,y,z,yaw,tilt,roll,scale=1) {
  const w=g.between(9.4,11.7)*scale,l=g.between(15.2,19.7)*scale;
  const tint=g.pick([0xffd577,0xffdf90,0xffe496,0xffe69f,0xffdc8d]);
  const phase=tau*g.rand(),k=g.sign();
  g.start({kind:'farfalle',position:[x*.001,y*.001,z*.001],rotation:[tilt,yaw,roll]});
  g.patch(34,12,(u,v,i)=>{
    const t=2*v-1, side=i<=16?-1:1;
    const q=(side===-1?i:33-i)/8-1;
    const crimp=((side<0?i:33-i)%2===0?1.16:-1.16)*Math.pow(Math.abs(t),6);
    const edge=1-Math.exp(-4.8*t*t);
    const ruffle=cos(2.25*Math.PI*q-.44*t+phase*.15);
    const Y=k*(3.64-2.72*edge)*ruffle+.92*sin(4.3*t+phase)+1.82*t*q
      +.87*cos(7.14*q+phase+t*1.9)*edge+side*.98;
    const X=q*w*(.32+.68*edge)+.76*sin(3.2*t+phase);
    const Z=t*(l+crimp-.98*q*q)+.7*q;
    return [X,Y,Z,tint,.94+.066*ruffle-.15*(1-edge)+.07*side,skin.pasta,t,q];
  },{medium:3,distant:6});
  g.matrix.identity();
}

function bresaola(g,x,y,z,a,n) {
  const phase=g.rand()*tau;
  g.start({kind:'bresaola',position:[x/1000,y/1000,z/1000],rotation:[.07,a,g.between(-.16,.18)]});
  g.patch(40,18,(u,v,i)=>{
    const side=i<20?1:-1;
    const s=(side===1?i:39-i)/9.5-1, t=v*2-1;
    const reach=Math.sqrt(1-.91*t*t);
    const curl=1.84*s+.81*sin(5*t+phase);
    const radius=12.5+1.68*cos(3.7*t+phase)+.37*side;
    const x=radius*sin(curl)*reach+3.6*sin(3.5*t);
    const z=t*(23.4+2.42*cos(5*s+phase))+2*sin(5.4*s+phase);
    const y=4.24*(1-cos(1.6*curl))+.56*side+1.84*cos(5.37*t-4*s+phase)+1.76*s;
    const fat=Math.abs(s)>.95 || Math.abs(t)>.95;
    return [x,y,z,fat?0xe39a79:n%2?0x912827:0x741e1b, .88+.096*side+.104*sin(4*t+phase),skin.bresaola,s,t];
  },{medium:2,distant:5});
  g.matrix.identity();
}

function fantaisie(g){
  const phase=g.rand()*tau;
  for(let layer=0;layer<4;layer++){
    for(let i=0;i<13;i++){
      const outer=i<9;
      const a=phase+i*(outer?tau/9:tau/4)+layer*.92+g.between(-.1,.11);
      const r=outer?g.between(36.5,41.8):g.between(9,18.5);
      const x=r*sin(a),z=r*cos(a),y=10+layer*10.84+g.between(-2,1.86);
      if(layer===3 && outer && i%3===1){
        g.cut('cherry',x,y+6.1,z,23,11.9,21,g.pick([.86,2.56]),a,.22);
      } else if(layer>0 && (i+layer*2)%7===0) {
        g.cut('mozzarella',x,y,z,19,17,20,g.between(-1,1),a);
      } else {
        const tilt=outer?g.between(-.75,.59):g.between(-1.18,1.24);
        const roll=outer&&i%3!==0?g.sign()*g.between(.72,1.61):g.between(-.68,.72);
        farfalle(g,x,y,z,a+Math.PI/2+g.between(-.82,.82),tilt,roll);
      }
    }
  }
  for(let j=0;j<5;j++){
    const a=phase+j*2.39996;
    bresaola(g,22*sin(a),g.between(46,50),23*cos(a),a,j);
  }
  const a=phase+.97;
  g.cut('cherry',31*sin(a),53,34*cos(a),23.7,11.33,22.1,.66,a);
  g.cut('mozzarella',-33*sin(a),51,-34*cos(a),20,18.6,21,-.43,a);
  minced(g,'herbes',53,46,49,63);
}

const recipes={taboule:semolina,grecque:greek,fantaisie};
export function littleSalad(piece,size){
  const g=new Serving(piece);
  recipes[piece.type](g);
  return g.finishIn(size);
}

import { MeshStandardMaterial } from 'three';
import { tau } from '../../../model.js';
import { printed } from '../../saladBowls/packMaterials.js';
import { Serving, skin, blend, curve } from './serving.js';
import { prawn } from './avocado.js';

const {sin,cos,abs,min,max,hypot,PI}=Math;
const rolls=[
  [-33,-7,-6,-39],[-32,25,3,-9],[-6,39,31,9],
];

function springRoll(g,film,[x,z,X,Z],i) {
  const yaw=Math.atan2(z-Z,X-x), reach=.5*hypot(X-x,Z-z);
  const pose={position:[(x+X)/2000,.02053,(z+Z)/2000],rotation:[0,yaw,0]};
  const phase=g.rand()*tau;
  const rx=11.05,ry=16.02;
  function outline(x){
    const tip=max(0,(abs(x)-reach)/rx);
    return Math.pow(max(.001,1-tip*tip),.42);
  }
  film.start({kind:'galette de riz',...pose});
  film.patch(36,36,(u,v)=>{
    const t=tau*u,dx=(v*2-1)*(reach+rx);
    const fold=.125*sin(16*t+5*v)+.35*cos(7*t+phase+4*v)+.18*sin(25*v+4*t);
    const r=outline(dx);
    const lap=.5+.5*cos(2*t+4*v+phase);
    return [dx,(ry+fold)*curve(cos(t),.83)*r,(rx+fold)*sin(t)*r,
      0xffeace,.87+.13*lap,skin.rice,u,v];
  },{medium:2,distant:4});
  film.matrix.identity();

  const start=g.positions.length;
  g.start({kind:'vermicelles',...pose});
  g.patch(24,22,(u,v)=>{
    const t=tau*u,dx=(v*2-1)*(reach+rx-.92);
    const r=outline(dx);
    return [dx,(-1.5+12.9*cos(t))*r,9.31*sin(t)*r,0xffeaca,.79+.15*cos(t),skin.rice,u,v];
  });
  for(let j=0;j<56;j++){
    const a=tau*j/56;
    const phi=g.rand()*tau, radius=g.between(.46,.79);
    const length=reach+g.between(6.55,10.1);
    const veg=j%9===1;
    g.patch(5,21,(u,v)=>{
      const t=tau*u,dx=(v*2-1)*length;
      const angle=a+.3*sin(8.1*v+phi)+.15*cos(v*24+phase);
      const r=outline(dx);
      const height=13.2+1.1*sin(16*v+phi);
      const width=9.4+.67*cos(21*v+a);
      return [dx,(-1.11+height*cos(angle)+radius*cos(t))*r,(width*sin(angle)+radius*sin(t))*r,
        veg?0xfe9316:0xfff6df,.88+.082*cos(t),veg?skin.carrot:skin.rice,u,v];
    },{medium:j%2?0:3,distant:0});
  }
  g.start({kind:'crevettes',...pose});
  for(const s of [-1,1]){
    const dx=s*reach*.68;
    prawn(g,dx,11.68,.37,s*PI*.5+.31*i,1.13,false);
    g.piece(dx,10.26,0,9.42,5.32,6.93,0xf8895f,skin.fish,
      {angle:0,cols:16,rows:9,rough:.13,
        deform(p,X,Y,Z){p[3]=blend(0xf05c1f,0xffba88,.43+.38*cos(9*X+Z));}});
  }
  g.start({kind:'coriandre',...pose});
  for(let j=0;j<7;j++){
    const k=j*2.4;
    g.piece(3*cos(k),12.8+g.rand(),5*sin(k),4.6,.54,2.96,g.pick([0x347820,0x236314,0x40782a]),
      skin.spinach,{angle:k,cols:9,rows:4,rough:.43,pitch:.62});
  }
  // Leave the food inside the translucent skin all the way round the
  // two rounded ends. No world-space cropping after roll placement.
  const c=cos(yaw),s=sin(yaw),p=g.positions;
  for(let k=start;k<p.length;k+=3){
    const a=p[k]-(x+X)*.5,b=p[k+2]-(z+Z)*.5;
    const dx=a*c-b*s,dz=b*c+a*s,dy=p[k+1]-20.53;
    const shrink=min(1,outline(dx)/max(.001,hypot(dz/10.41,dy/15.36)));
    p[k]=dx*c+dz*s*shrink+(x+X)*.5;
    p[k+1]=20.53+dy*shrink;
    p[k+2]=dz*c*shrink-dx*s+(z+Z)*.5;
  }
  g.matrix.identity();
}

function sweetChilli(g,film){
  g.group('sauce');
  g.patch(48,5,(u,v,i,j)=>{
    const r=[15.1,15.6,16.94,17.1,16.7,.01][j],y=[5.1,6,25.8,26.41,26.1,26.1][j];
    return [25+r*sin(u*tau),y,-32+r*cos(u*tau),0x961e04,.60+.32*v,skin.sauce,u,v];
  });
  g.scatter(46,25,-32,14.4,14.4,(x,z,r,i)=>{
    const seed=i%5===1;
    g.piece(x,26.13+g.between(-.23,.16),z,seed?1.83:.81,.42,seed?1.26:.66,seed?0xffb34c:0xd5190a,
      skin.sauce,{cols:7,rows:4,distant:0});
  });
  film.group('coupelle');
  const section=[[15.6,4.51],[16.2,5.02],[17.43,25.89],[18.62,26.77],[18.62,27.43],
    [18.07,27.54],[18.17,28.23],[17.93,29.14],[17.09,29.37],[16.47,28.6],[16.3,28.1],[.01,28.1]];
  film.patch(52,section.length-1,(u,v,i,j)=>{
    const [r,y]=section[j],edge=(j===3||j===8);
    return [25+r*sin(u*tau),y,-32+r*cos(u*tau),edge?0xfff9e6:0xbb8241,edge?1:.91,skin.sauce,u,v];
  });
}

export function summerRolls(piece,size){
  const g=new Serving(piece),film=new Serving(piece);
  g.group('bambou');
  for(let i=0;i<2;i++){
    const t=i*2-1;
    g.patch(18,16,(u,v)=>{
      const s=u*2-1;
      return [t*15+26*s*Math.pow(Math.sin(PI*v),.48),5.06+.42*cos(32*s)+.61*s*s,
        92*v-46,0x3b5d0c,.61+.33*cos(13*s),skin.greens,s,v];
    },{wrap:false});
  }
  rolls.forEach((path,i)=>springRoll(g,film,path,i));
  sweetChilli(g,film);
  for(const mesh of [g,film]){
    for(let k=1;k<mesh.positions.length;k+=3){
      mesh.positions[k]=4.5+(mesh.positions[k]-4.5)*1.15;
    }
  }
  return {food:g.finishIn(size),wrap:film.finishIn(size)};
}

export function ricePaper(){
  const m=new MeshStandardMaterial({transparent:true,opacity:.38,roughness:.49,vertexColors:true,
    toneMapped:false,depthWrite:false});
  m.userData.stockOrder=1;
  m.customProgramCacheKey=()=> 'rice-paper';
  m.onBeforeCompile=shader=>{
    const v='varying vec3 riceCoord; varying float paper;\n';
    shader.vertexShader='attribute vec4 salad;\n'+v+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nriceCoord=position*1000.;paper=salad.z;');
    shader.fragmentShader=v+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=riceCoord.xz+.32*riceCoord.y;
      float tissue=cos(dot(p,vec2(2.87,1.03))+1.8*sin(p.y*.73))*cos(dot(p,vec2(-1.21,3.7)));
      float clear=1.-smoothstep(.3,1.,length(fwidth(p)));
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight=diffuseColor.rgb*.54+.41*totalDiffuse+.54*totalSpecular;
      if(paper<28.)diffuseColor.a=.39+.21*rim+.085*tissue*clear;
      else diffuseColor.a=.14+.47*rim;
      #include <opaque_fragment>`);
  };
  return m;
}

export function rollTicket(label) {
  const h=Math.round(740*label.userData.lengthMM/48);
  return printed(740,h,(c,w,h)=>{
    c.fillStyle='#fffef8';c.fillRect(0,0,w,h);
    c.fillStyle='#242327';c.textAlign='center';
    c.save();c.scale(1,.836);
    c.font='42px Arial';c.fillText('MANOR FOOD',w*.38,68,w*.54);
    c.font='bold 30px Arial';c.fillText('FRS. 9.95',w*.86,63);
    c.font='bold 45px Arial';c.fillText('ROULEAUX VIETNAMIEN',w/2,132,w-61);
    c.fillText('AUX CREVETTES',w/2,186,w-94);
    c.font='23px Arial';c.fillText('Préparation à base de vermicelles de riz et crevettes cuites',w/2,233,w-42);
    c.fillRect(23,251,w-46,2);
    c.font='27px Arial';c.fillText('À vendre et à consommer jusqu’au  29.12.2026',w/2,291,w-51);
    c.font='47px Arial';c.fillText('POIDS NET 0.255 kg',w/2,351,w-61);
    c.fillRect(26,373,w-52,2);
    c.restore();
    c.font='28px Arial';
    const lines=['Ingrédients : Farce 79% (vermicelles de riz 86%,','carotte, courgette, coriandre, SÉSAME, sel),',
      'CREVETTE cuite 11% (CREVETTE, sel,','stabilisant E451, E452), sauce sweet chili',
      'menthe (sucre, eau, vinaigre de riz, piment','rouge, amidon de maïs, sel, ail, menthe poivrée,',
      'épaississant xanthane), galette de riz,','feuille de bambou (décoration).'];
    lines.forEach((line,i)=>c.fillText(line,w/2,383+43*i,w-55));
  });
}

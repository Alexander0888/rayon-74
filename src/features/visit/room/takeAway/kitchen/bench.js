import { ExtrudeGeometry, Shape } from 'three';
import { cylinder, plane, randomSource } from '../../../model.js';
import { bevel, disc, fasteners, flat, forward, hoop, soft } from './tools.js';

export function wasteBin(root,m,{w,d}) {
  const bin=root.part('emporter-corps-bac');
  const skin=m.make('bac',512,768,(ctx,W,H)=>{
    const rand=randomSource(74);
    ctx.fillStyle='#383941';ctx.fillRect(0,0,W,H);
    for(let j=0;j<1300;j++){
      ctx.fillStyle=rand()>.25?'rgba(189,192,203,.17)':'rgba(45,47,57,.32)';
      ctx.fillRect(rand()*W,rand()*H,.4+rand()*1.2,.5+rand()*5);
    }
    for(let i=0;i<38;i++){
      const x=rand()*W,y=rand()*H;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*48,y+rand()*3);
      ctx.lineWidth=.83;ctx.strokeStyle='rgba(209,205,191,.10)';ctx.stroke();
    }
  },{roughness:.74,emissiveIntensity:.17});
  const g=bevel.clone(),p=g.attributes.position;
  for(let j=0;j<p.count;j++){
    const t=.5+p.getY(j);
    p.setXYZ(j,p.getX(j)*(.347+t*.161)+.021*(1-t),p.getY(j)*.86,p.getZ(j)*(.319+t*.078));
  }
  g.computeVertexNormals();
  bin.put(g,skin,[0,.43,0]);
  bin.put(bevel,skin,[0,.843,0],[w-.024,.057,d-.019]);
  bin.put(bevel,skin,[0,.882,0],[w,.046,d]);
  bin.put(bevel,m.dark,[0,.908,0],[w-.029,.014,d-.023]);
  const flap=root.part('emporter-volet-bac');
  flap.put(bevel,skin,[0,.926,.006],[w-.059,.028,d-.059]);
  flap.put(bevel,m.dark,[0,.942,.006],[w-.115,.021,d-.084]);
  flap.put(soft,skin,[0,.956,.012],[w-.161,.023,d-.131]);
  for(const s of [-1,1]){
    flap.put(soft,skin,[s*.161,.962,.012],[.088,.031,d-.123]);
    flap.put(cylinder,m.dark,[s*.164,.958,-.189],[.021,.128,.021],[0,0,Math.PI/2]);
    flap.box(m.dark,[s*.19,.82,.188],[.023,.104,.045]);
  }
  flap.rod(m.etched,[-.23,.958,-.189],[.23,.958,-.189],.01);
  const wheels=root.part('emporter-roues-bac');
  wheels.rod(m.trim,[-.12,.088,-.223],[-.12,.088,.223],.011);
  for(const s of [-1,1]){
    const z=s*(d/2-.039);
    wheels.put(cylinder,m.dark,[-.12,.088,z],[.088,.053,.088],forward);
    wheels.put(cylinder,skin,[-.12,.088,z+s*.027],[.067,.008,.067],forward);
    wheels.put(hoop,m.dark,[-.12,.088,z+s*.032],[.059,.059,.059]);
    disc(wheels,m.etched,-.12,.088,z+s*.033,.013,.007);
  }
}

function airGrille(m) {
  return m.make('perforations',512,720,(c,w,h)=>{
    c.fillStyle='#9b9894';c.fillRect(0,0,w,h);
    for(let i=0;i<25;i++)for(let j=0;j<16;j++){
      const x=16+j*31+(i%2?15:0),y=17+i*28;
      for(const [dy,color,r] of [[2,'#d1cfca',11],[-1,'#423f3c',11],[0,'#282627',9.6]]){
        c.fillStyle=color;c.beginPath();c.arc(x,y+dy,r,0,6.284);c.fill();
      }
    }
  },{roughness:.59,emissiveIntensity:.08});
}

export function temperature(part,m,x,y,z) {
  const readout=m.make('thermostat',192,88,(c,w,h)=>{
    c.fillStyle='#141718';c.fillRect(0,0,w,h);
    c.fillStyle='#6ee9f3';c.font='bold 53px monospace';c.fillText('3.7',30,62);
    c.font='bold 28px Arial';c.fillText('°C',136,46);
    c.fillStyle='#ecba70';c.fillRect(11,42,7,4);
  },{emissiveIntensity:.69});
  part.put(soft,m.dark,[x,y,z],[.12,.049,.01]);
  part.put(plane,readout,[x,y,z+.0051],[.093,.041,1]);
  disc(part,m.trim,x+.113,y,z,.014,.007);
}

// The cabinet is hollow above the plinth. A solid block in this zone
// would close off the two openings in the worktop and hide their drains.
export function cupboards(part,m,w,d,h,cuts,vents=[]) {
  const pitch=d/2;
  part.box(m.etched,[0,.054,0],[w-.05,.108,d-.114]);
  part.box(m.inox,[0,.138,0],[w-.008,.062,d-.063]);
  part.box(m.etched,[0,(h+.084)/2,-pitch+.016],[w-.007,h-.177,.032]);
  part.box(m.dark,[0,(h+.057)/2,pitch-.046],[w-.002,h-.166,.016]);
  for(const s of [-1,1])part.box(m.inox,[s*(w/2-.008),.485,-.015],[.016,h-.147,d-.03]);
  const grille=airGrille(m);
  for(let i=1;i<cuts.length;i++) {
    const span=cuts[i]-cuts[i-1]-.007,x=(cuts[i]+cuts[i-1])/2;
    const door=part.part('emporter-facade-inox').child([x,0,pitch-.022]);
    if(vents.includes(i-1)){
      const vent=door.part('emporter-aeration');
      vent.put(bevel,m.inox,[0,.354,0],[span,.499,.039]);
      vent.put(bevel,m.inox,[0,.737,0],[span,.258,.039]);
      vent.put(plane,grille,[0,.348,.02],[span*.671,.372,1]);
      fasteners(vent,m,0,.348,.0201,span*.79,.396);
      temperature(vent,m,-.031,.791,.016);
    }else{
      door.put(bevel,m.inox,[0,.467,0],[span,.726,.04]);
      door.box(m.etched,[0,.849,-.014],[span,.035,.018]);
      door.put(bevel,m.trim,[0,.823,.014],[span-.003,.019,.012]);
    }
  }
}

// The raised shelf stops at the two mitres and is physically continuous
// with the splashback. Depth is measured from the actual display rear.
export function upstand(part,m,{u,w,d,depth},back,prep) {
  const ledge=depth-d/2-back;
  const shape=new Shape();
  shape.moveTo(-w/2,0);shape.lineTo(w/2,0);
  shape.lineTo(w/2-ledge,ledge);shape.lineTo(-w/2+ledge,ledge);shape.closePath();
  const profile=new ExtrudeGeometry(shape,{depth:.121,bevelEnabled:false});
  part.put(profile,m.inox,[0,-.011,-d/2],undefined,flat);
  for(const station of prep.filter(item=>item.id.startsWith('balance-'))) {
    const x=u-station.u;
    part.put(plane,m.shade,[x,.38,back-depth+.0088],[.615,.428,1]);
  }
  part.box(m.trim,[0,.104,-d/2+.001],[w-.01,.012,.004]);
  // The existing shelf liner stays intact on the sales floor.
  part.part('emporter-retour-inox').box(m.polished,[-w/2+.003,.271,-d/2+.690],[.006,.701,1.38],undefined,0x737d89);
  const y=.409,height=.522;
  part.box(m.polished,[0,y-.038,back-depth+.004],[w-2*ledge-.002,height,.008],undefined,0x8a96a4);
  for(const i of [-1,1]){
    part.box(m.polished,[i*(w/2-ledge*.5),.365,-d/2-ledge*.5+.003],
      [ledge*Math.SQRT2-.006,.505,.006],[0,-i*Math.PI/4,0],0x8a96a4);
  }
}

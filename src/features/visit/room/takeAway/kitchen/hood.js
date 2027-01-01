import { ExtrudeGeometry, Shape } from 'three';
import { Model, cylinder, lathe, tau, tubes } from '../../../model.js';
import { bevel, flat, hoop, line } from './tools.js';

function gauze(m) {
  return m.make('tamis',1024,384,(ctx,w,h)=>{
    ctx.fillStyle='#443930';ctx.fillRect(0,0,w,h);
    for (let i=-h;i<w+h;i+=6){
      for (const s of [-1,1]){
        ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+s*h,h);
        ctx.lineWidth=2;ctx.strokeStyle=s===1?'#a9a090':'#807969';ctx.stroke();
        ctx.beginPath();ctx.moveTo(i+1.5,0);ctx.lineTo(i+1.5+s*h,h);
        ctx.lineWidth=.84;ctx.strokeStyle='#cfbfac';ctx.stroke();
      }
    }
    const light=ctx.createLinearGradient(0,0,w,0);
    for(const x of [0,.25,.5,.75,1])light.addColorStop(x,x===.25||x===.75?'rgba(239,216,156,.17)':'rgba(31,24,17,.56)');
    ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
  },{roughness:.57,metalness:.38,emissiveIntensity:.12});
}

function intakes(root,m,{bottom,filterCenters,filterDepth,filterDrop}) {
  const mesh=gauze(m);
  for(const u of filterCenters) {
    const filter=root.part('emporter-filtre').child([u,bottom,-filterDepth]);
    const span=filterDrop-.072,mid=-.047-span/2;
    filter.put(cylinder,mesh,[0,mid,0],[.099,span,.099]);
    const cage=filter.part('emporter-bague-filtre');
    for(let i=0;i<4;i++){
      const rail=cage.child([0,mid,0],[0,i*tau/4+.1,0]);
      rail.box(m.trim,[0,0,.099],[.007,span,.005]);
    }
    for(const [y,r,h] of [[-.039,.126,.012],[-.052,.109,.017],[-filterDrop+.024,.108,.033]]){
      cage.put(cylinder,m.polished,[0,y,0],[r,h,r]);
      cage.put(hoop,m.trim,[0,y-h*.434,0],[r,r,r],flat);
    }
    cage.put(cylinder,m.etched,[0,-filterDrop+.008,0],[.099,.01,.099]);
    cage.put(cylinder,m.trim,[0,-filterDrop+.002,0],[.017,.004,.017]);
  }
}

// The light fittings and both exhausts have independent collision bodies
// derived by overheadObstacles from the same meshes as the visible parts.
export function canopy(m,{ origin,hood,units },ceiling) {
  const root=new Model().part('emporter-hotte');
  const {u0,u1,front,rear,bottom,top}=hood;
  const width=u1-u0, depth=rear-front, h=top-bottom, half=width/2;
  const center=(u1+u0)/2;
  const body=root.child([center,bottom,-(front+rear)/2]);
  const shape=new Shape();
  shape.moveTo(-half,0);
  shape.lineTo(half,0);
  shape.lineTo(half,h-.106);
  shape.bezierCurveTo(half*.53,h+.035,-half*.53,h+.035,-half,h-.106);
  shape.closePath();
  const cover=new ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:24});
  body.put(cover,m.inox,[0,0,-depth/2]);
  body.box(m.inox,[0,-.016,0],[width-.054,.032,depth-.054]);
  for(const s of [-1,1]) {
    const edge=s*(depth/2-.015);
    body.put(bevel,m.trim,[0,-.012,edge],[width,.029,.03]);
    body.put(bevel,m.trim,[s*(half-.012),-.013,0],[.024,.027,depth]);
    body.box(m.etched,[s*(half-.001),.25,0],[.002,.013,depth]);
    const arc=shape.getPoints(24).slice(2,-1).map(p=>[p.x,p.y-.007,edge+s*.0085]);
    line(body,m.trim,.006,arc);
    body.box(m.polished,[0,.059,edge+s*.014],[width,.009,.002]);
    for (const end of [-1,1]){
      const x=center+s*(half-.117),z=-(front+rear)/2+end*(depth/2-.073);
      root.rod(m.trim,[x,top-.093,z],[x,ceiling,z],.005);
      root.put(cylinder,m.etched,[x,top-.049,z],[.012,.049,.012]);
    }
    const lamp=body.part('emporter-spot-hotte').child([s*.554,-.037,depth/2-.23]);
    lamp.put(cylinder,m.polished,[0,0,0],[.086,.016,.086]);
    lamp.put(cylinder,m.etched,[0,-.01,0],[.076,.006,.076]);
    lamp.put(cylinder,m.led,[0,-.014,0],[.062,.004,.062]);
    lamp.put(hoop,m.trim,[0,-.014,0],[.065,.065,.065],flat);
  }
  intakes(root,m,hood);
  const ducts=root.part('emporter-conduits');
  for(const u of hood.risers) {
    const z=-hood.riserDepth;
    ducts.rod(m.dark,[u,top-.035,z],[u,ceiling,z],.168);
    ducts.put(cylinder,m.etched,[u,top+.007,z],[.18,.075,.18]);
    const seams=[];
    for(let h=top+.077;h<ceiling-.01;h+=.051) {
      seams.push(Array.from({length:29},(_,i)=>[u+Math.sin(tau*i/28)*.168,h,z+Math.cos(tau*i/28)*.168]));
    }
    if(seams.length)ducts.put(tubes(seams,.004,4),m.dark,[0,0,0]);
  }
  const grill=units.find(s=>s.id==='emporter-rotissoire');
  const pipe=root.part('emporter-conduit-rotissoire').child([grill.u-.052,grill.height,-grill.depth]);
  pipe.put(lathe([[.095,0],[.095,.026],[.104,.033],[.104,.044],[.091,.05],[.058,.115],
    [.059,.126],[.056,.128]],32),m.trim,[0,0,0]);
  const length=ceiling-grill.height;
  pipe.rod(m.inox,[0,.115,0],[0,length,0],.056);
  const spiral=Array.from({length:191},(_,i)=>{
    const y=.123+i*(length-.126)/190;
    return [.056*Math.sin(tau*y/.205),y,.056*Math.cos(tau*y/.205)];
  });
  line(pipe,m.etched,.002,spiral,0,5);
  const node=root.finish('emporter-hotte',false);
  node.position.set(origin.x,0,origin.z);
  node.rotation.y=origin.yaw;
  return node;
}

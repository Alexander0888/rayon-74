import { Matrix4, Vector3, MathUtils } from 'three';
import { strands } from './strands.js';
import { onRind } from './residue.js';
import { bandAt } from './chart.js';
import { openWedge, relax, coreRelease } from './opening.js';
import { bands, ring, wedges } from './wedges.js';

const { smoothstep: smooth, smootherstep: ease } = MathUtils;
const { sin, cos, PI, exp, min, max } = Math;

// Grip on one bank and its opposite, followed by contacts with the
// actual membranes. The third field is time of loss of adhesion.
const lips = [
  [.066,.51,.529], [.092,.77,.831], [.109,.69,1.036], [.352,.78,1.316],
  [.893,.55,1.326], [2.029,.88,2.917], [3.084,.76,5.171],
];
const pulp = [
  [.219,.947,1.435],[.658,.917,1.481],[.831,.927,1.519],[.987,.77,1.454],
  [1.12,.923,1.484],[1.407,.886,1.816],[1.68,.953,2.268],[1.874,.879,2.657],
  [1.958,.974,3.015],[1.968,.963,3.146],[2.008,.945,3.363],
  [2.079,.898,3.264],[2.165,.963,3.721],[2.372,.924,4.018],[2.699,.76,4.686],
  [2.956,.148,5.439],[3.041,.286,5.293],[3.28,.261,5.481],[3.639,.619,6.216],
  [3.871,.291,6.349],[4.019,.88,6.412],[4.214,.793,6.276],[4.698,.122,6.461],[4.987,.129,6.527],
];
const septa = [
  [0,.79,28,8.76],[0,.737,25,8.869],[1,.604,23,9.019],[9,.61,32,8.92],
  [2,.78,21,9.29],[8,.49,27,9.438],[4,.558,15,9.808],[7,.621,29,9.426],
];
const vascular = [
  [9,.48,9.317],[0,.13,9.591],[7,.392,9.934],[3,.29,10.051],
  [1,.17,10.173],[4,.72,9.923],[5,.212,10.532],[8,.11,10.691],
];

export const snaps = [...lips,...pulp].map(p=>p[2]).concat(septa.map(p=>p[3]),vascular.map(p=>p[2]));

function fromVertex(data,id,wedge) {
  const at = v => new Vector3().fromArray(v,id*3);
  const a = { id, point: at(data.position) };
  if (data.left) Object.assign(a,{ wedge, left:at(data.left), rightSide:at(data.rightSide) });
  if (data.band) a.band = data.band.slice(id*4,id*4+4);
  return a;
}

function contacts({ skin,cut,inside,wall,sections,core }) {
  const ties=[];
  for (const [s,f,time] of lips) {
    let best=Infinity, id=0;
    const stride = wall.position.length/(cut.position.length-3*cut.vertexCount);
    for (let k=cut.vertexCount;k<inside.length/3;k+=2) {
      const delta=Math.abs(cut.band[k*4]-s);
      if(delta<best) { id=(k-cut.vertexCount)*stride+Math.round(f*(stride-1)); best=delta; }
    }
    ties.push([fromVertex(wall,id),fromVertex(wall,id+stride),time]);
  }
  const rind={ position:inside,band:cut.band };
  const spot = new Vector3();
  const nx = Math.round(1/skin.uv[2]), stride = nx+1;
  const ny = skin.position.length/(stride*3)-1;
  for (const [s,q,time] of pulp) {
    const { point }=onRind(skin,s,q);
    let best=Infinity, id=0;
    // The strip retains every source vertex. Restrict the closest
    // point search to a small patch in the original latitude chart.
    const {u,v} = bandAt(s,q);
    let row = 0;
    while (row<ny && skin.uv[2*row*stride+1]<v) row++;
    const col = Math.round(u*nx);
    for(let j=max(0,row-5);j<=min(ny,row+5);j++) for(let k=col-6;k<=col+6;k++){
      const i=j*stride+(k+nx)%nx;
      if (Math.abs(cut.band[i*4]-s)>.012) continue;
      const dist=spot.fromArray(inside,i*3).distanceToSquared(point);
      if (dist<best) { best=dist; id=i; }
    }
    const a=fromVertex(rind,id);
    let w=0;
    best=Infinity;
    for (let j=0;j<sections.length;j++) {
      for (let row=0;row<bands-1;row++) for (let k=35;k<=ring-35;k++) {
        const n=1+row*ring+k;
        const dist=spot.fromArray(sections[j].position,n*3).distanceToSquared(a.point);
        if (dist<best) { best=dist; id=n; w=j; }
      }
    }
    ties.push([a,fromVertex(sections[w],id,w),time]);
  }
  const segment=(i,v,k) => fromVertex(sections[i],1+(Math.round(v*bands)-1)*ring+k,i);
  for (const [i,v,k,t] of septa) ties.push([segment(i,v,k),segment((i+9)%10,v,ring-k),t]);
  for (const [i,v,t] of vascular) {
    const a=segment(i,v,0);
    let best=Infinity, id=0;
    for (let j=0;j<core.position.length;j+=3) {
      const d=spot.fromArray(core.position,j).distanceToSquared(a.point);
      if(d<best) { best=d; id=j/3; }
    }
    ties.push([a,fromVertex(core,id),t]);
  }
  return ties;
}

function follow(anchor,time,rig) {
  const { point,band,wedge,frame,p }=anchor;
  p.copy(point);
  if (band) {
    rig.deform(p,...band).applyMatrix4(rig.carrier);
    rig.matrixAt(band[0],frame).premultiply(rig.carrier);
  } else if (wedge!=null) {
    openWedge(wedges[wedge],time,frame);
    p.addScaledVector(anchor.left,relax(wedge,0,time))
      .addScaledVector(anchor.rightSide,relax(wedge,1,time)).applyMatrix4(frame);
  } else {
    p.addScaledVector(anchor.left,coreRelease(0,time))
      .addScaledVector(anchor.rightSide,coreRelease(1,time));
  }
}

// Each half keeps its own attachment. At the break the two terminal
// points coincide exactly. Afterwards their directions are transported
// by the two local frames, independently of current camera/time step.
export function bridges(source,rig) {
  const links=contacts(source);
  const paths=[];
  const bend=new Vector3(), leg=new Vector3(), delta=new Vector3();
  for(let i=0;i<links.length;i++) {
    const [a,b,time]=links[i];
    rig.setTime(time);
    for (const root of [a,b]) {
      root.p=new Vector3();
      root.frame=new Matrix4();
      follow(root,time,rig);
      root.path=Array.from({length:13},()=>({ point:new Vector3(),width:0,rough:.17,flat:.79 }));
      paths.push(root.path);
    }
    const f=.51+.17*sin(7.7*i+1.01);
    const gap=a.p.distanceTo(b.p);
    const axis=new Vector3(cos(i*3.87),.41*sin(i*5.6),sin(i*3.19)).normalize();
    links[i]={ id:i,a,b,time,axis,gap,width:(i===0?.119:.111+.064*cos(i*4.82)**2) };
    for(const root of [a,b]){
      const vector=root===a ? delta.subVectors(b.p,a.p) : delta.subVectors(a.p,b.p);
      const inv=root.frame.clone().invert();
      root.share=root===a ? f:1-f;
      root.loose=vector.clone().transformDirection(inv);
      root.arc=axis.clone().transformDirection(inv);
    }
  }
  const mesh=strands(paths,6);
  rig.setTime(0);
  function update(t) {
    for(const {a,b,time,id,axis,gap,width} of links) {
      follow(a,t,rig);
      follow(b,t,rig);
      const d=a.p.distanceTo(b.p);
      const slack=1-smooth(d,.42*gap,.97*gap);
      const dt=max(0,t-time);
      const joined=t<=time;
      for(const end of [a,b]) {
        const other=end===a?b:a;
        let arc,thickness;
        const ratio=end.share;
        if(joined){
          leg.subVectors(other.p,end.p).multiplyScalar(ratio);
          bend.copy(axis);
          arc=.13*min(d,.0038)*slack*(1-smooth(t,time-.061,time));
          thickness=width*(.51+.49*slack)*smooth(d,0,.00039);
        } else {
          const tau=dt*(end===a?1.062:.923);
          const relax=ease(tau,0,.114);
          const bounce=sin(69*tau)*exp(-23*tau)*smooth(tau,0,.018)*(1-smooth(tau,.38,.62));
          const rest=min(.00231,gap*ratio*.58)*(.72+.21*cos(3*id));
          const length=(1-relax)*gap*ratio+relax*rest+.19*gap*ratio*bounce;
          leg.copy(end.loose).transformDirection(end.frame).multiplyScalar(length);
          bend.copy(end.arc).transformDirection(end.frame);
          arc=rest*(.46*relax+.51*bounce);
          thickness=width*(.51+.33*relax);
        }
        for(let k=0;k<end.path.length;k++){
          const sample=end.path[k], u=k/(end.path.length-1);
          const along=end===a ? u*ratio:1-u*ratio;
          const curl=joined ? sin(PI*along) : u*sin(4.23*u+.63*id);
          sample.point.copy(end.p).addScaledVector(leg,u).addScaledVector(bend,
            arc*curl*(1+.18*sin(17.4*along+id)));
          sample.width=thickness*(.69+.59*(1-u)**3+.065*sin(23*along+id))
            *(1-.976*smooth(dt,.001,.055)*smooth(u,.68,1));
        }
      }
    }
    mesh.update();
  }
  update(0);
  return { links,geometry:mesh.geometry,update };
}

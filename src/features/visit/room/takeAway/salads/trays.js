import { BufferGeometry, CircleGeometry, Float32BufferAttribute, MeshStandardMaterial } from 'three';
import { Model, plane, rounded } from '../../../model.js';
import { plastic, printed } from '../../saladBowls/packMaterials.js';
import { emboss } from '../../saladBowls/packGeometry.js';

const flat=[-Math.PI/2,0,0],zero=[0,0,0];
const mm=a=>a.map(v=>v/1000);
function geometry(position,uv,indices) {
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(position,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

// Sweep the side section on concentric rounded rectangles. The PET
// shader reads the degree of relief at each turn of the stamped rim.
function profile(size,rows,bottom=false){
  const p=[],uv=[],idx=[],stride=24;
  for(const [j,[inset,y,r,relief=0]] of rows.entries()) {
    const w=size.width*500-inset-r,d=size.depth*500-inset-r;
    for(let i=0;i<stride;i++){
      const corner=Math.floor(i/6),t=i%6/5,a=(corner+t)*Math.PI/2;
      const x=(corner<2?w:-w)+r*Math.sin(a), z=(corner===0||corner===3?d:-d)+r*Math.cos(a);
      p.push(x/1000,y/1000,z/1000);uv.push(i/stride,relief);
      if(!j)continue;
      const l=(j-1)*stride+i,b=(j-1)*stride+(i+1)%stride;
      idx.push(l,b,b+stride,l,b+stride,l+stride);
    }
  }
  const top=(rows.length-1)*stride;
  for(let i=1;i<stride-1;i++){
    if(bottom)idx.push(0,i+1,i);
    idx.push(top,top+i,top+i+1);
  }
  return geometry(p,uv,idx);
}

// UV distances accumulate across the real folds, including both sides
// of the locking flange. All label coordinates stay inside the stock box.
export function wrapper(path,position,across=14,turn=false) {
  const p=[],uv=[],idx=[],stride=across+1;
  const arc=[0];
  for(let j=1;j<path.length;j++){
    const a=position(path[j-1],.5,j-1),b=position(path[j],.5,j);
    arc.push(arc.at(-1)+Math.hypot(...b.map((v,k)=>v-a[k])));
  }
  for(let j=0;j<path.length;j++)for(let i=0;i<=across;i++){
    const u=i/across,t=arc[j]/arc.at(-1);
    p.push(...mm(position(path[j],u,j)));
    uv.push(...(turn?[t,u]:[u,1-t]));
    if(!j||!i)continue;
    const k=j*stride+i;
    idx.push(k-stride-1,k-1,k, k-stride-1,k,k-stride);
  }
  const g=geometry(p,uv,idx);
  g.userData.lengthMM=arc.at(-1);
  return g;
}

export function trayMould(size,keep) {
  const h=size.height*1000,d=size.depth*500,w=size.width*500;
  const base=profile(size,[
    [12,.8,4],[10,.75,3],[9,0,3],[6,0,4],[5.4,1.2,4],[4.6,3.6,4],
    [3,13,3.6],[2,13.8,4],[1.7,15,4],[3.2,15.4,3.7],[4.5,14,3.5],[6,5.9,3.2],[7.6,4.4,3.6],
  ],true);
  const lid=profile(size,[
    [1,9,4,.29],[.22,9.35,4.3,.42],[0,10.1,4.3,.24],[.4,10.8,4.2,.09],[.7,12.5,4,.05],
    [.28,13.7,4,.28],[.42,15.75,4,.16],[1.48,16.8,4,.19],[2.15,17,3,.08],
    [2.7,h-3,3,.015],[2.78,h-2,3,.09],[3.5,h-1.05,3.9,.26],[4.75,h-.72,4,.08],
    [6,h-.76,4,.03],[6.5,h,4,.13],[9,h,4,.08],[9.74,h-1.21,4,.07],[10.5,h-1.31,4,.0],
  ]);
  const width=size.support==='rolls'?48:57;
  const label=wrapper([
    [d-(size.support==='rolls'?32:54),h-1.17],[d-10.3,h-1.17],[d-9.2,h],[d-6.1,h],[d-5.2,h-.53],
    [d-3.3,h-.84],[d-2.47,h-1.9],[d-1.9,17.1],[d-.1,15.8],[d-.06,13],[d,9.6],
    [d-2,7],[d-4.35,1.9],[d-5.8,.15],[d-8.8,.12],[d-10,.46],[d-23,.41],
  ],([z,y],u,j)=>[(u-.5)*width,y,z-.19*Math.sin(u*8)**2*(j>7&&j<11?1:0)]);
  let ribbon=null;
  if(size.support==='avocado'){
    const first=-w+3.5, last=-d+3.5, middle=-104;
    const sidePath=[
      [-w+.16,11,0],[-w+.13,15,0],[-w+1.8,17,0],[-w+2.38,h-2,0],
      [first,h-.9,0],[-w+6.1,h,0],[-w+9.2,h,0],[-w+10.4,h-1.12,0],
    ];
    const back=sidePath.slice().reverse().map(([q,y])=>[q+w-d,y,1]);
    const path=[...sidePath,...back];
    ribbon=keep(wrapper(path,([q,y,axis],u)=>{
      const sum=middle+Math.SQRT2*16*(.5-u);
      return axis?[sum-q,y,q]:[q,y,sum-q];
    },16,true));
  }
  return {base:keep(base),lid:keep(lid),label:keep(label),ribbon};
}

// Clear PET over a mostly flat, slightly misted window. Derive the
// reflections from the shelf and the eye. The speckle stays on the lid.
export function trayWindow() {
  const m=plastic(),base=m.onBeforeCompile;
  m.customProgramCacheKey=()=> 'salad-window';
  m.onBeforeCompile=(shader,renderer)=>{
    base.call(m,shader,renderer);
    const v='varying vec3 windowPoint;\n';
    shader.vertexShader=v+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nwindowPoint=position*1000.;');
    shader.fragmentShader=v+shader.fragmentShader.replace('#include <opaque_fragment>',`
      {
        vec2 where=windowPoint.xz;
        float side=smoothstep(65.,87.,max(abs(where.x),abs(where.y)));
        float mist=.54+.19*cos(.083*where.x+.059*where.y)+.17*sin(.167*where.y-.043*where.x);
        vec2 grid=(where+windowPoint.y*vec2(.57,-.73))*1.6;
        vec2 tile=floor(grid);
        vec3 n=fract(tile.xyx*vec3(.1031,.1042,.1117));
        n+=dot(n,n.yzx+33.13);
        vec2 rnd=fract((n.xx+n.yz)*n.zy);
        float dist=length(fract(grid)-(.22+.56*rnd));
        float aa=min(.49,length(fwidth(grid))*.41);
        float dew=(1.-smoothstep(.12-aa,.13+aa,dist))*(1.-smoothstep(.24,.49,aa));
        float belt=(1.-smoothstep(.006,.059,abs(R.z+.54+.06*R.x)))*sky;
        float line=(1.-smoothstep(.02,.11,abs(R.z+.77-.10*R.x)))*sky;
        float lamp=.33*belt+.23*line+.10*pow(max(.0,cos(9.*R.x)),16.);
        float mark=mix(.013,.059,mist)+.46*dew*mist+.046*side;
        outgoingLight=mix(outgoingLight,vec3(.89,.93,1.),min(.93,.24+.57*dew+lamp));
        diffuseColor.a=min(.83,diffuseColor.a+mark+lamp*(1.-roll));
      }
      #include <opaque_fragment>`);
  };
  return m;
}

export function trayPrint(keep) {
  const stamp=keep(printed(1024,76,(c,w,h)=>{
    c.font='600 63px Arial';
    c.textAlign='center';
    c.fillStyle='#22212b';
    c.fillText('100% RECYCLABLE',w/2+3,h*.83+4,w*.96);
    c.fillStyle='#f8ffff';
    c.fillText('100% RECYCLABLE',w/2,h*.83,w*.96);
  },true));
  stamp.transparent=true;stamp.depthWrite=false;stamp.opacity=.57;stamp.userData.stockOrder=4;
  return {
    tray:keep(new MeshStandardMaterial({color:0x17171c,roughness:.37,metalness:.09})),
    latch:keep(new MeshStandardMaterial({color:0x76797c,roughness:.24,metalness:.54})),
    mark:keep(emboss()),circle:keep(new CircleGeometry(.016,48)),stamp,
  };
}

export function packTray(size,shape,art,materials,label) {
  const g=new Model(),{width:w,depth:d,height:h}=size;
  g.part('tray').put(shape.base,art.tray,zero);
  g.part('lid').put(shape.lid,materials.pet,zero);
  for(const side of [-1,1]){
    for(const x of [-1,1])g.part('tab').put(rounded,art.latch,
      [x*(w/2-.017),.0126,side*(d/2-.00049)],[.0085,.0028,.0009]);
  }
  const rolls=size.support==='rolls';
  const pos=rolls?0:.006;
  if(label)g.part('label').put(shape.label,label,[pos,0,0]);
  if(!rolls) {
    for(let j=0;j<4;j++) {
      const a=j*Math.PI/2;
      g.part('lid').put(art.mark,materials.pet,
        [.0098*(Math.sin(a)+Math.cos(a)),h-.00129,.0098*(Math.cos(a)-Math.sin(a))],
        [.81,.78,.81],[0,a,0]);
    }
    const count=size.support==='tray'?4:1;
    for(let i=0;i<count;i++){
      const a=i*Math.PI*.5, offset=d/2-.014;
      g.part('stamp').put(plane,art.stamp,[-offset*Math.sin(a),h-.0012,-offset*Math.cos(a)],
        [.055,.004,1],[-Math.PI/2,0,a]);
    }
  }
  if(rolls)for(const s of [-1,1])g.part('stamp').put(plane,art.stamp,[s*(w/2-.013),h-.0012,-.01],
    [.043,.0034,1],[-Math.PI/2,0,-s*Math.PI/2]);
  if(shape.ribbon) {
    g.part('band').put(shape.ribbon,materials.ink,zero);
    g.part('seal').put(art.circle,materials.seal,[-.052,h-.00101,-.052],undefined,flat);
  }
  return g;
}

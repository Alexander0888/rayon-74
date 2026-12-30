import { BufferGeometry, Float32BufferAttribute, DoubleSide, Vector3, Euler, Quaternion } from 'three';
import { randomSource, tau } from '../../../model.js';

const {abs,cos,sin,pow,min,max,PI} = Math;

// Front/back of each of the two pairs on the deck, then left/right
// for each hanging shelf. Basket positions stay in shelves.js.
export const basketContents=[
  ['caesar','curry','french','balsamico'],
  ['mustard','grandmere'],
  ['couvert','herbes'],
  ['cuillere'],
];
const prints={
  caesar:['Caesar Dressing','#f8e9c8'], curry:['Curry & Mango Dressing','#e89612'],
  french:['French Dressing','#fff3d4'], balsamico:['Balsamico Dressing','#9a4b16'],
  mustard:['Mustard & Honey Dressing','#eabe72'], grandmere:['Grand-mère','#fff1c7'],
  herbes:['Sauce à salade','#91710f'],
  couvert:['Fourchette et couteau','#c99556'], cuillere:['Cuillère en bois','#d7a369'],
};
const paper=key=>key==='couvert'||key==='cuillere';

// Inflated pouch with two heat seals and a crimp down the sides. Both
// faces occupy the same texture. The ink follows the film as it folds.
function packetGeometry(paper) {
  const xyz=[], uv=[], indices=[], nx=paper?18:10;
  const rows=[0,.024,.048,.067,.095,.146,.26,.37,.5,.61,.72,.836,.91,.937,.958,.98,1];
  for(const side of [1,-1]){
    for(const [j,v] of rows.entries()) {
      const near=min(v,1-v);
      const end=paper?min(1,near*17):max(.035,min(1,max(0,(near-.052)*12))**.58);
      for(let i=0;i<=nx;i++) {
        const u=i/nx, x=u*2-1;
        const cushion=pow(max(0,1-pow(abs(x),paper?8:2.8)),paper?.42:.6);
        const p=cushion*end;
        const crease=.029*cos(14*v+5*x)+.014*sin(v*31-3*x);
        const crimp=(i%2?1:-1)*.025*(1-end);
        const curl=.041*sin(x*2.7+v*6.2)*(.3+abs(x));
        const y=side*(.44*p+crease*p+.007)+curl+crimp;
        xyz.push(.5*x*(.984+.014*cos(v*15+.4))+.009*sin(v*12),y,v-.5+(i%2?(paper?.006:.003):0)*(1-end));
        uv.push(side===1?u*.5:1-u*.5,1-v);
        if(i===nx||j===rows.length-1)continue;
        const k=xyz.length/3-1,m=k+nx+1;
        if(side===1)indices.push(k,m,k+1,k+1,m,m+1);
        else indices.push(k,k+1,m,k+1,m+1,m);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function printFilm(c,key,reverse) {
  const [title,base]=prints[key], kraft=paper(key), light=key==='balsamico'||key==='herbes';
  const random=randomSource(key.length*317+67);
  const ink=kraft?'#52341b':light?'#fff9ed':'#473227';
  // Lettering in the longitudinal direction, 1024 by 256 per face.
  c.fillStyle=base;c.fillRect(0,0,1024,256);
  for(let i=0;i<(kraft?1700:360);i++){
    c.fillStyle=i%3?'#3f250d2a':'#fffbc837';
    const x=random()*1024,y=random()*256;
    if(kraft)c.fillRect(x,y,1+random()*9,1);
    else{c.beginPath();c.ellipse(x,y,1+2.8*random(),.8+1.2*random(),random()*PI,0,tau);c.fill()}
  }
  const text=(str,x,y,w,size,font='Arial',color=ink,weight=600)=>{
    c.fillStyle=color;c.font=weight+' '+size+'px '+font;
    c.fillText(str,x,y,w);
  };
  if(kraft){
    c.strokeStyle='#8f5c2d';c.lineWidth=2;
    for(let i=0;i<7;i++){c.beginPath();c.moveTo(12,115+i*3);c.bezierCurveTo(150,71+i*4,430,285-i*8,762,190+i*2);c.stroke()}
    text('naturesse',698,93,228,47,'Georgia');
    text('100% compostable',714,127,222,22,'Georgia');
    text(title,83,213,408,27,'Georgia');
    c.fillStyle='#5b3a2450';c.fillRect(0,219,1024,3);
    if(reverse){c.fillRect(0,35,1024,5);c.fillStyle='#efc08060';c.fillRect(0,41,1024,2)}
  } else if(reverse){
    // The reverse shows a narrow column of copy and a dark registration
    // pattern. Do not encode an invented item number.
    text(title,110,48,660,26);
    for(let i=0;i<10;i++){
      for(let x=112;x<690;x+=20+random()*16){
        c.fillStyle=light?'#fffce2a0':'#3d281596';
        c.fillRect(x,68+13*i,random()*16+5,3.5+random()*2);
      }
    }
    c.fillStyle='#fffced';c.fillRect(710,60,161,105);
    c.fillStyle='#352e27';
    for(let x=718;x<859;x+=4+random()*3)c.fillRect(x,65,1+3*random(),94);
    text(key==='grandmere'?'50 ml':'60 g',791,217,100,34);
  } else if(key==='grandmere') {
    c.fillStyle='#872c84';c.beginPath();c.ellipse(731,69,129,50,0,0,tau);c.fill();
    text('Sylvain & CO',629,82,202,33,'Georgia','#fff9db');
    text('Sauce',445,88,141,31,'Georgia','#8b4781',400);
    text('Grand-mère',371,184,458,77,'Georgia','#82277f',750);
    c.fillStyle='#812279';c.fillRect(20,28,63,203);
    text('L’ORIGINALE',106,224,218,23,'Arial','#812279');
    c.strokeStyle='#b66b8a';c.lineWidth=4;
    for(let k=0;k<4;k++){
      c.beginPath();c.ellipse(166+k*47,105+24*sin(k*3),20,35,k*.7,0,tau);c.stroke();
    }
  } else {
    c.fillStyle='#332f35';c.fillRect(0,42,1024,58);
    for (const x of [123,466]){
      text('MANOR',x,82,165,34,'Arial','#fffceb');
      text('RECETTE',x+184,67,117,22,'Arial','#a3c441');
      text('Chez Manor',x+187,88,114,16,'Georgia','#d4e390');
    }
    c.fillStyle='#29272a';c.fillRect(794,13,115,108);
    c.strokeStyle='#e5dfc5';c.lineWidth=3;c.strokeRect(801,20,101,94);
    c.fillStyle='#99b63e';
    for (const x of [840,864])for(const y of [39,60]){c.beginPath();c.arc(x,y,9,0,tau);c.fill()}
    text('RECETTE',805,96,94,19,'Arial','#fffcec');
    text(title,121,183,758,46,'Georgia');
  }
  for (const x of [0,958]){
    c.fillStyle=kraft?'#7b491e32':'#b8bcb985';c.fillRect(x,0,66,256);
    for(let j=0;j<66;j+=5){
      c.fillStyle=kraft?'#40251066':'#f8fafa75';c.fillRect(x+j,0,2,256);
    }
  }
}

export function sachetKit(stock,m) {
  const film=packetGeometry(false), kraft=packetGeometry(true), cache=new Map();
  function select(name){
    if(!cache.has(name)){
      const bag=paper(name);
      const mat=m.print?m.print(512,1024,(ctx)=>{
        for(const back of [false,true]){
          ctx.save();ctx.translate(back?512:256,0);ctx.rotate(PI/2);printFilm(ctx,name,back);ctx.restore();
        }
      }):stock.material({color:prints[name][1]});
      mat.transparent=false;mat.depthWrite=true;mat.alphaTest=0;mat.side=DoubleSide;
      mat.roughness=bag?.86:.25;mat.toneMapped=false;
      mat.customProgramCacheKey=()=>bag?'salad-paper-pouch':'salad-dressing';
      mat.onBeforeCompile=shader=>{
        const decl='varying vec2 seamUV;\n';
        shader.vertexShader=decl+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nseamUV=uv;');
        shader.fragmentShader=decl+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec2 pos=vec2(fract(2.*seamUV.x),seamUV.y);
          vec2 edge=min(pos,1.-pos);
          float seal=(1.-smoothstep(.052,.09,edge.y))+(1.-smoothstep(.025,.09,edge.x));
          float ridges=sin(1280.*pos.y) * (1.-smoothstep(.001,.004,fwidth(pos.y)));
          vec3 viewDir=normalize(vViewPosition);
          vec3 ray=reflect(-viewDir,normal)*mat3(viewMatrix);
          float line=1.-smoothstep(.04,.12,abs(ray.x+.26+.063*sin(35.*pos.y+2.*pos.x)));
          float rim=pow(1.-abs(dot(normal,viewDir)),2.);
          float sheen=(line*.32+.16*rim)*smoothstep(.02,.7,ray.y);
          vec3 base=.47*diffuseColor.rgb+.32*totalDiffuse;
          outgoingLight=base*mix(.95,.71+.14*ridges,clamp(seal,0.,1.))+${bag?'vec3(.012*rim)':'vec3(sheen+.04*seal)+.26*min(totalSpecular,vec3(.8))'};
          ${bag||name==='herbes'?`outgoingLight*=.32+.76*(1.-smoothstep(.02,.81,seamUV.y));`:''}
          #include <opaque_fragment>`);
      };
      cache.set(name,{geometry:bag?kraft:film,material:mat});
    }
    return cache.get(name);
  }
  return select;
}

// Seat packages on the actual domed faces of those beneath them.
// A local 1 mm height field is discarded immediately after assembly.
function supports(width,length) {
  const stride=Math.ceil(width)+2, h=Math.ceil(length)+2;
  const floor=new Float32Array(stride*h);
  const vertices=[];
  function scan(geometry,rotation,position,scale,raise=0,writing=false) {
    const attr=geometry.attributes.position,indices=geometry.index.array;
    for(let i=0;i<attr.count;i++){
      const p=vertices[i]??=new Vector3();
      p.fromBufferAttribute(attr,i).multiply(scale).applyQuaternion(rotation).add(position);
      if(abs(p.x)>=width/2-2.5 || abs(p.z)>=length/2-2.5)return Infinity;
      p.x+=stride/2; p.z+=h/2;
    }
    let top=0;
    for(let j=0;j<indices.length;j+=3){
      const a=vertices[indices[j]],b=vertices[indices[j+1]],c=vertices[indices[j+2]];
      const ux=b.x-a.x, uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z,det=ux*vz-uz*vx;
      if(abs(det)<1e-6)continue;
      const x0=Math.ceil(min(a.x,b.x,c.x)),x1=max(a.x,b.x,c.x);
      const z0=Math.ceil(min(a.z,b.z,c.z)),z1=max(a.z,b.z,c.z);
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        const u=((x-a.x)*vz-(z-a.z)*vx)/det, v=((z-a.z)*ux-(x-a.x)*uz)/det;
        if(u<0||v<0||u+v>1)continue;
        const i=z*stride+x;
        const y=a.y+u*(b.y-a.y)+v*(c.y-a.y);
        if(writing) floor[i]=max(floor[i],y+raise);
        else top=max(top,floor[i]-y);
      }
    }
    return top;
  }
  return (geometry,rotation,p,size,clearance)=>{
    const rise=scan(geometry,rotation,p,size);
    if(!Number.isFinite(rise))return false;
    let high=0;
    for(const vertex of vertices) {
      const r=max(0,1-(vertex.y+rise+2.5)/91.5)*28+2.53;
      if(abs(vertex.x-stride/2)+r>=width/2 || abs(vertex.z-h/2)+r>=length/2)return false;
      high=max(high,vertex.y+rise);
    }
    if(high>clearance)return false;
    // Packets rest on bars 5 mm above the shelf.
    scan(geometry,rotation,p,size,rise,true);
    p.y=rise+5;
    return true;
  };
}

export function stockBasket(model,kit,level,index,width,length) {
  const name=basketContents[level.index][index];
  const {geometry,material}=kit(name);
  const rand=randomSource(4419+level.index*4173+index*71);
  const chance=()=>rand()-.5;
  const W=width*1000,D=length*1000;
  const drop=supports(W,D), cutlery=paper(name), short=name==='grandmere'||name==='herbes';
  const thickness=short?13.6:15.6;
  const layers=short?6:5;
  const narrow=name==='cuillere';
  let placed=0;
  // Paper cutlery stands on its crimped end in three overlapping fans.
  // The lowest end crosses a wire. Place the front sleeve first so the
  // remaining envelopes rest against it instead of hanging from a corner.
  function fans(){
    // Shorter sleeves lie across the front under the leaning row.
    if(cutlery)for(let j=0;j<6;j++){
      const span=W-78+j*2.86;
      const height=j/6;
      const rot=new Quaternion().setFromEuler(new Euler(chance()*.098,
        (j%2?-.5:.5)*PI+chance()*.14,(j%2?PI:0)+height*.42,'YXZ'));
      const dim=new Vector3(38+rand()*4,5.96,span);
      const pos=new Vector3(chance()*8,0,D/2-61+4.38*j);
      if(!drop(geometry,rot,pos,dim,74))continue;
      const shade=Math.round((.61+height*.33)*255);
      model.part('salades-portion-'+name).put(geometry,material,pos.multiplyScalar(.001).toArray(),
        dim.multiplyScalar(.001).toArray(),rot,shade*0x010101);
      placed++;
    }
    const rows=cutlery?7:4, columns=3;
    for(let band=0;band<(cutlery?1:2);band++){
      for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
        const t=j/(rows-1), sign=i-1;
        const yaw=.135*sign+chance()*(cutlery?.272:.361)+.098*sin(j+band);
        const slope=(cutlery?.603:.98)+(cutlery?.132:.158)*t+chance()*(cutlery?.115:.249);
        const span=(cutlery?(narrow?153:158):116)+chance()*(cutlery?16:12);
        const thickness=cutlery?5.7:14.7;
        const x=sign*(W-56)*.292+chance()*6.83;
        const back=-D/2+35+band*94+(rows-1-j)*(cutlery?9.86:13.8);
        const pos=new Vector3(x+.5*span*cos(slope)*sin(yaw),0,
          back+.5*span*cos(slope)*cos(yaw));
        const rot=new Quaternion().setFromEuler(new Euler(-slope,yaw,
          (rand()<.33?PI:0)+chance()*.178,'YXZ'));
        const dim=new Vector3((cutlery?43:45)+chance()*4,thickness,span);
        if(!drop(geometry,rot,pos,dim,min(145,1000*level.clearance-12)))continue;
        const shade=Math.round(min(1,.906+.069*t+.105*chance())*255);
        model.part('salades-portion-'+name).put(geometry,material,pos.multiplyScalar(.001).toArray(),
          dim.multiplyScalar(.001).toArray(),rot,shade*0x010101);
        placed++;
      }
    }
    return placed;
  }
  if(cutlery||name==='herbes')return fans();
  for(let i=0;i<=layers;i++){
    const high=i===layers, tilt=high?(rand()<.5?-1:1)*(.48+rand()*.55):chance()*(.16+.24*i/layers);
    const cross=(i%4===2)||short&&i%2===1;
    const angle=cross?PI*.5+tilt:tilt;
    const reach=2*(4+28*max(0,1-i*thickness*.87/94));
    const w=(cross?D:W)-reach, d=(cross?W:D)-reach;
    const wide=short?53:42;
    const long=min(d-5,short?121:191);
    const count=high?1:max(2,Math.floor((w-abs(sin(tilt))*long*.46)/wide));
    const cols=short&&!high&&d>=212?2:1;
    for(let j=0;j<count;j++)for(let k=0;k<cols;k++){
      const a=angle+(rand()<.43?PI:0)+chance()*(high?.39:.097);
      const reverse=rand()<(high?.12:.29);
      const rot=new Quaternion().setFromEuler(new Euler(chance()*(high?.125:.079),a,
        (reverse?PI:0)+chance()*.33,'YXZ'));
      const side=(j-(count-1)/2)*wide+chance()*(high?45:5);
      const span=cols===2?min(104,(d-5)*.49):long;
      const shift=(k-(cols-1)*.5)*span+chance()*(cols===2?2:34);
      const p=new Vector3(side*cos(angle)+shift*sin(angle),0,shift*cos(angle)-side*sin(angle));
      const dim=new Vector3(wide*(.94+.05*rand()),thickness*(.93+.11*rand()),span);
      // Keep all corners inside the taper, even on a diagonal.
      const dx=abs(cos(a))*dim.x+abs(sin(a))*span;
      const dz=abs(sin(a))*dim.x+abs(cos(a))*span;
      const fit=min(1,(W-reach-3)/dx,(D-reach-3)/dz);
      dim.x*=fit;dim.z*=fit;
      const extentX=max(0,(W-reach-dx*fit-3)/2),extentZ=max(0,(D-reach-dz*fit-3)/2);
      p.x=min(extentX,max(-extentX,p.x));
      p.z=min(extentZ,max(-extentZ,p.z));
      if(!drop(geometry,rot,p,dim,min(125,1000*level.clearance-12)))continue;
      const shade=min(1,.455+.545*p.y/100+chance()*.095);
      const value=Math.round(255*shade);
      model.part('salades-portion-'+name).put(geometry,material,p.multiplyScalar(.001).toArray(),
        dim.multiplyScalar(.001).toArray(),rot,value*0x010101);
      placed++;
    }
  }
  return placed;
}

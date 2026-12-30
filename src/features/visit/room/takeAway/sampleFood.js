import * as THREE from 'three';
import { randomSource, tau } from '../../model.js';

// Provisional fillings for checking mixed formats. Each recipe/variant
// has one indexed mesh, including its grains, strips and individual pieces.
// Coordinates below are in mm. The approved Rampon and Bianca have their
// own geometry and never pass through this builder.
export function sampleFood(type, variant, size) {
  const rand = randomSource(443 + type.charCodeAt(2)*211 + variant*3709);
  const xyz = [], colors = [], indices = [], parts = [0];
  const surfaces = new Map();
  const color = new THREE.Color();
  const pick = values => values[Math.floor(rand()*values.length)];
  const n = () => xyz.length / 3;
  function vertex(x,y,z,shade) {
    xyz.push(x*.001,y*.001,z*.001);
    colors.push(color.r*shade,color.g*shade,color.b*shade);
  }
  function band(start,count) {
    for (let j=0; j<count; j++) {
      const a=start+j, b=start+(j+1)%count;
      indices.push(a,a+count,b, b,a+count,b+count);
    }
  }
  function mound(x,y,z,rx,ry,rz,tint,angle=0,segments=7) {
    parts.push(indices.length);
    color.setHex(tint);
    const c=Math.cos(angle), s=Math.sin(angle);
    const sides=segments>=12 ? 7 : 4;
    for (let j=0; j<=sides; j++) {
      const lat = Math.PI*j/sides, start=n();
      for (let k=0; k<segments; k++) {
        const p=tau*k/segments, a=rx*Math.cos(p)*Math.sin(lat), b=rz*Math.sin(p)*Math.sin(lat);
        vertex(x+c*a+s*b,y-ry*Math.cos(lat),z+c*b-s*a,.65+.31*j/sides+.06*rand());
      }
      if (j) band(start-segments,segments);
    }
  }
  function strand(x,y,z,angle,length,width,tint,rise=0) {
    parts.push(indices.length);
    color.setHex(tint);
    const c=Math.cos(angle),s=Math.sin(angle),curve=rand()*2-1;
    for(let k=0;k<=4;k++) {
      const t=k/4-.5, a=t*length;
      for(const side of [-.5,.5]) {
        const b=side*width+curve*(2-t*t*8);
        vertex(x+a*c-b*s,y+t*rise+Math.sin(t*4+curve)*.72,z+a*s+b*c,.85+side*.19);
      }
      const i=n()-4;
      if(k)indices.push(i,i+1,i+2, i+2,i+1,i+3);
    }
  }
  function scatter(count, radius, add) {
    for(let j=0;j<count;j++) {
      const p=tau*rand(),r=radius*Math.sqrt(rand());
      add(r*Math.cos(p),r*Math.sin(p),j);
    }
  }
  const greens=[0x49791b,0x689829,0x9fc240,0xc7d867,0x668b1f];
  const orange=[0xff881b,0xea610c,0xffb840,0xff7912,0xff9716];
  const grains=[0xebd494,0xd6b768,0xf9e2a1,0xc9a156,0xf8e3b8];
  const meat=[0xf2ce94,0xe5c089,0xd69b68,0xf4dcb3];
  // One continuous bed under the loose pieces. A rounded rectangle fits
  // a black tray, a circular bed fits below a rolled kraft rim.
  function bed(width,depth,y,low,palette,round=false) {
    parts.push(indices.length);
    const count=64;
    surfaces.set(indices.length, { start:n(), rows:12, count, top:true });
    for (let row=0; row<=12; row++) {
      const start=n(), t=row === 0 ? 1 : (12-row)/11;
      for (let k=0; k<count; k++) {
        const theta=tau*k/count, c=Math.cos(theta),s=Math.sin(theta);
        const reach = t / (round ? 1 : Math.pow(c**10+s**10,.1));
        color.setHex(pick(palette));
        const rough = t ? rand() : .5;
        vertex(width*reach*c,row ? y+rough*3-t*t*2 : low,depth*reach*s,
          row ? .52+.35*rough : .29);
      }
      if (row) band(start-count,count);
    }
  }
  function cherry(x,y,z) {
    mound(x,y,z,9,6,9,0xd71c19,0,12);
    mound(x,y+5.15,z,6.6,1.45,6.6,0xf04926,0,10);
    for (let k=0;k<5;k++) mound(x+Math.sin(k*1.257)*3.5,y+6.6,z+Math.cos(k*1.257)*3.5,1,.37,1.8,0xffbe6a,k*1.257,5);
  }
  if (type==='rolls') {
    for (const x of [-22,22]) for(const z of [-34,0,34]) {
      mound(x,24,z,21,20,16,0x282825,0,14);
      mound(x,36,z,18,9,14,0xf4ecce,0,12);
      mound(x,43,z,8,4,8,0xe78561,0,9);
      mound(x+5,44,z+4,5,3,3,0x7b9a28);
    }
  } else if (size.format === 'small') {
    const carrot = type.startsWith('carottes'), pasta = type==='fantaisie', greek = type==='grecque';
    const height=size.height*1000-10, radius=47;
    const sides=18, count=88;
    surfaces.set(indices.length, { start:n(), rows:sides, count });
    for(let j=0;j<=sides;j++) {
      const start=n(), t=j/sides;
      for(let i=0;i<count;i++) {
        const r=radius+6*t+rand()*.9, a=tau*i/count;
        color.setHex(pick(carrot ? orange : greek ? greens : grains));
        vertex(r*Math.cos(a),2+(height-4)*t,r*Math.sin(a),.61+.19*t);
      }
      if (j) band(start-count,count);
    }
    bed(53,53,height-1,height-5,carrot ? orange : greek ? greens : grains,true);
    for(let i=0;i<(carrot?680:265)*(height/61);i++) {
      const a=tau*rand(),t=rand(),r=47.35+6.6*t,y=5+t*(height-10);
      const x=r*Math.cos(a),z=r*Math.sin(a);
      if(carrot)strand(x,y,z,a+Math.PI/2,8+rand()*11,1.7,pick(orange),(rand()-.5)*8);
      else mound(x,y,z,1.6,1.45,1.7,pick(rand()<.12?[0x779326,0xb53b14]:greek?greens:grains),a,5);
    }
    if(carrot) {
      scatter(315,41,(x,z)=>strand(x,height+rand()*3,z,rand()*tau,7+rand()*14,1+rand()*1.55,pick(orange)));
    } else if(greek) {
      scatter(35,41,(x,z)=>mound(x,height-1+rand()*2,z,6,5,5,pick([0xe9dfbf,0x577735,0x8eb653,0x2a201a]),tau*rand()));
      for(let i=0;i<6;i++)cherry(34*Math.cos(i*1.05+variant),height-2,34*Math.sin(i*1.05+variant));
    } else if(pasta) {
      scatter(72,42,(x,z)=>mound(x,height-1+rand()*3,z,7,3,3,pick([0xefcf8b,0xf5dc9b,0x81a238,0xb73716]),tau*rand()));
    } else {
      scatter(320,48,(x,z)=>mound(x,height-1+rand()*3,z,1.7,1.35,1.9,pick(rand()<.1?[0x929833,0xcd3818]:grains),0,5));
    }
  } else if (size.diameter) {
    const recipe=type==='maison'?['estivale','fermiere','terre'][variant]:type;
    bed(78,78,32,9,greens,true);
    scatter(128,64,(x,z)=>mound(x,24+rand()*8,z,14,7,11,pick(greens),tau*rand()));
    if(recipe==='terre'){
      bed(69,68,40,30,[0x543a2b,0x6a4b2a,0x755338],true);
      scatter(380,68,(x,z)=>mound(x,38+rand()*6,z,3.7,2.3,3.4,pick([0x735235,0x856242,0x4b3723,0x4e4229]),tau*rand(),6));
      scatter(125,25,(x,z)=>strand(x-37,44+rand()*3,z-17,rand()*tau,16,2,pick(orange)));
    }else if(recipe==='estivale'){
      bed(68,66,36,31,greens,true);
      scatter(155,32,(x,z)=>mound(x+32,38+rand()*6,z-9,4.7,3.5,4.1,pick([0xfec125,0xffdf55,0xe79c0b]),rand()*tau));
      scatter(240,33,(x,z)=>strand(x-30,42+rand()*4,z-4,rand()*tau,15,2.4,pick(orange)));
      for(let i=0;i<5;i++) cherry(60*Math.sin(i*.38-.76),41,60*Math.cos(i*.38-.76));
    }else{
      bed(52,52,37,30,meat,true);
      scatter(50,47,(x,z)=>mound(x,36+rand()*6,z,10,5.3,7,pick(meat),tau*rand()));
      scatter(48,43,(x,z)=>strand(x,43+rand()*4,z,rand()*tau,17,5,0xffe7a3));
      for(let i=0;i<6;i++)cherry(63*Math.cos(i*.94),41,63*Math.sin(i*.94));
    }
  }else if(type==='avocado'){
    bed(74,76,25,6,greens);
    scatter(85,69,(x,z)=>mound(x,21+rand()*6,z,9,9,8,pick(greens),tau*rand()));
    for(const side of [-1,1]){
      const x=37*side, z=side*9;
      mound(x,28,z,31,11,53,0x304b16,-.15,20);
      mound(x,36,z,29,4,51,0xaabe40,-.15,20);
      mound(x,39,z,25,3,46,0xe3da79,-.15,18);
      mound(x,41,z,20,5,29,0xefae8e,-.15,16);
      scatter(54,18,(a,b)=>mound(x+a,42+4*rand(),z+1.6*b,6.5,3.3,5.5,pick([0xf2ab84,0xffdac5,0xea926d]),tau*rand()));
    }
  }else{
    const palettes=[[0x573e28,0x87593d,0xb79055,0xf17e0d],[0xf0c894,0xda8343,0xe9af58,0xf4d9b4],
      [0x517c28,0xb3ca55,0xe8ce9a,0xdccfaa],[0xeadd95,0x8cb45a,0xdf9757],[0xb99665,0xe2c68a,0xd2a460,0x577626]];
    bed(78,78,24,6,palettes[variant]);
    for(let j=0;j<290;j++) {
      const x=140*(rand()-.5),z=140*(rand()-.5),big=variant===1||variant===2||variant===3;
      mound(x,24+rand()*6,z,big?9:5,big?5:4,big?6:4,pick(palettes[variant]),tau*rand());
    }
    if (variant===0) for (const [x,z] of [[-31,17],[36,-26]]) {
      for(let i=0;i<19;i++) {
        const a=i*tau/19;
        mound(x+16*Math.cos(a),33,z+16*Math.sin(a),4,2.7,5,0xeee0bd,-a,6);
      }
    }
    if (variant===2 || variant===3) for(let i=0; i<5;i++) {
      mound(i*17-35,33,4,11,4,39,variant===2?0xdfc497:0xeddb99,-.42,12);
    }
    for(let i=0;i<32;i++)strand(126*(rand()-.5),34+rand()*3,126*(rand()-.5),tau*rand(),16,2.4,
      pick(variant===0?orange:greens));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  // Keep whole grains, slices and strands at lower detail, never a
  // fraction of their triangles. Preserve the bulk and the large cuts.
  parts.push(indices.length);
  function reduced(stride, step) {
    const out = [];
    for (let i=0; i+1<parts.length; i++) {
      const a=parts[i], b=parts[i+1];
      const surface = surfaces.get(a);
      if (surface) {
        // Re-index the same continuous surface. Retain the thin side of
        // the food bed even when a grain is less than one pixel wide.
        const { start, rows, count, top } = surface;
        for (let j=0; j<rows;) {
          const next = top && !j ? 1 : Math.min(rows,j+step);
          for (let k=0; k<count; k+=step) {
            const x=start+j*count+k, z=start+j*count+(k+step)%count;
            const d=(next-j)*count;
            out.push(x,x+d,z, z,x+d,z+d);
          }
          j=next;
        }
      } else if (b-a >= 400 || i%stride === 0) {
        for (let j=a; j<b; j++) out.push(indices[j]);
      }
    }
    return new Uint16Array(out);
  }
  geometry.userData.medium = reduced(3,2);
  geometry.userData.distant = reduced(10,4);
  geometry.computeVertexNormals();
  return geometry;
}

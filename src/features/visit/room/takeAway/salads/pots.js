import { BufferGeometry, Float32BufferAttribute } from 'three';
import { Model, lathe } from '../../../model.js';
import { labelArt } from '../../saladBowls/printing.js';
import { plastic, printed } from '../../saladBowls/packMaterials.js';
import { wrapper } from './trays.js';

const flat=[-Math.PI/2,0,Math.PI/2],zero=[0,0,0];
const clamp=x=>Math.max(0,Math.min(1,x));
const until='29.12.2026';
const labels={
  taboule:{
    title:'TABOULE 230G',price:'5.25 CHF',packed:'28.12.2026   09:35',
    description:['Salade de semoule de blé dur avec poivrons','et tomates'],
    ingredients:['Ingrédients: semoule de BLÉ DUR (France),','poivrons rouges 6%, tomates 6%, menthe'],
  },
  grecque:{
    title:'LA GRECE EN SALADE 225G',price:'6.50 CHF',packed:'28.12.2026   12:23',
    description:['Salade grecque'],
    ingredients:['Concombres, tomates, feta, olives,','persil et huile de tournesol'],
  },
  fantaisie:{
    title:'FANTAISIE 175G',price:'4.95 CHF',packed:'28.12.2026   11:03',
    description:['Salade avec pâtes, tomates, mozzarella et','le produit à base de viande de boeuf','Bresaola'],
  },
  carottes150:{
    title:'Carottes râpées 150g',price:'1.90 CHF',packed:'29.12.2026   10:46',until:'30.12.2026',
    description:['Carottes râpées'],
    ingredients:['Ingrédients: carottes'],
  },
  carottes250:{
    title:'CAROTTES RAPEES 250G',price:'2.80 CHF',packed:'28.12.2026   09:27',
    description:['Carottes râpées'],
    ingredients:['Ingrédients: carottes'],
    storage:['Conserver à max. 5°C.','Provenance des légumes: voir l’affichage'],
    address:['Manor Food','Avenue du Midi 3','CH-1951 Sion'],barcode:'2134900002807',
  },
};

// Use the same print process as the standard bowls. The short ticket
// continues below the curved side, with a narrow return under the base.
export function potTicket(shape,type){
  const h=Math.round(768*shape.label.userData.lengthMM/58);
  return printed(768,h,(c,w,height)=>{
    labelArt(c,w,height,{until,...labels[type]});
    // A faint glossy fold below the snap lip, with warmer paper lower down.
    const wash=c.createLinearGradient(0,0,0,196);
    for(const [t,alpha] of [[0,.19],[.07,.06],[.21,.17],[.38,.08],[.51,.16],[.58,.04],[.68,.12],[1,.045]]){
      wash.addColorStop(t,'rgba(116,83,46,'+alpha+')');
    }
    c.fillStyle=wash;c.fillRect(0,0,w,height);
    for(let y=2;y<119;y+=4) {
      c.fillStyle='rgba(255,255,240,'+(.15+.08*Math.cos(.9*y))+')';
      c.fillRect(0,y,w,2.2);
    }
  });
}

function shell(mm) {
  const h=mm;
  const profile=[
    [0,1.85,0],[34,1.85,.02],[44,1.65,.07],[46,.96,.19],
    [46.7,.1,.27],[47.3,0,.35],[48.4,0,.33],[49.2,.35,.17],[49.9,1.6,.08],
    [50.3,3,.07],[50.4,4.5,.02],[50.6,5.2,.105],[50.72,6,.035],
    [56.9,h-14,.028],[57.05,h-12,.12],[57.6,h-11.2,.085],[57.4,h-9.8,.04],
    [58.2,h-9.5,.26],[59.4,h-8.8,.42],[60,h-8.4,.55],[59.95,h-7.68,.17],
    [58.75,h-7.23,.09],[58.42,h-6,.03],[58.96,h-4.6,.21],[58.77,h-3.5,.11],
    [58.04,h-2.8,.16],[57.93,h-1.6,.18],[57.3,h-.7,.33],[56.7,h,.29],[55.6,h,.11],
    [54.85,h-.45,.28],[54.37,h-1.71,.07],[53.95,h-2.63,.16],[53.25,h-3,.18],
    [50,h-3,.04],[45,h-3,.06],[44,h-3.76,.09],[42,h-4.27,.035],[0,h-4.27,0],
  ];
  const geometry=lathe(profile.map(([r,y])=>[r/1000,y/1000]),80);
  const attr=geometry.attributes.uv;
  for(let i=0;i<attr.count;i++)attr.setY(i,profile[i%profile.length][2]);
  function range(step,ring){
    const out=[];
    for(let u=0;u<80;u+=step)for(let i=1;i<ring.length;i++){
      const a=u*profile.length+ring[i-1],b=u*profile.length+ring[i],n=step*profile.length;
      out.push(a,a+n,b,b,a+n,b+n);
    }
    return new Uint16Array(out);
  }
  geometry.userData.medium=range(2,[0,2,4,6,8,10,12,13,15,16,17,19,20,22,24,26,28,29,31,33,35,37,38]);
  geometry.userData.distant=range(4,[0,2,4,6,9,13,16,19,20,24,28,29,33,35,38]);
  return geometry;
}

function sideLabel(h) {
  const path=[[57.43,h-11],[57.3,h-12],[57.16,h-14],[53.66,(h-8)*.5],
    [51.03,6],[50.65,3],[50.2,1.4],[49.4,.28],[48.8,0],[46.4,0],[45.6,.6],[43.5,1.4],[29,1.52]];
  if(h>100) path.splice(4,path.length-4,[51.1,11.6]);
  return wrapper(path,([r,y],u,i)=>{
    const v=2*u-1,angle=v*28.9/54;
    const bow=(1-clamp((y-6)/15))*v*v;
    const radius=r+.32+.054*Math.sin(12*u+.47*i)+(1.41+.66*v)*bow+.16*Math.sin(11*u+2*i);
    const flat=clamp((i-8)/4);
    return [radius*Math.sin(angle)*(1-flat)+v*23*flat,y,
      radius*Math.cos(angle)*(1-flat)+r*flat];
  },32);
}

function tape(h) {
  const half=[
    [0,h-3.17],[17,h-3.82],[40,h-4.06],[44.5,h-3.3],[45.4,h-3],[49.9,h-3],
    [52,h-2.6],[53.8,h-.9],[55,h],[56.9,h],[57.8,h-.71],[58.72,h-2.9],
    [59.3,h-4.7],[59.41,h-6.8],[60,h-7.9],[59.8,h-9],[58,h-9.9],[57.48,h-11],[57.18,h-14],
    [54.64,h-34],[54.22,h-38],
  ];
  const path=[...half.slice(1).reverse().map(([x,y])=>[-x,y]),...half];
  return wrapper(path,([x,y],u)=>{
    const z=(.5-u)*15.6, t=clamp((Math.abs(x)-35)/15);
    return [Math.sign(x)*Math.sqrt(Math.max(0,x*x-t*z*z)),y,z];
  },12,true);
}

function raisedLetters(h) {
  const xyz=[],uv=[],indices=[];
  for(let i=0;i<=36;i++){
    const u=i/36,a=(u-.5)*1.13;
    for(const side of [0,1]){
      const r=41.9-side*4;
      xyz.push(r*Math.sin(a)*.001,(h-4.1)*.001,-r*Math.cos(a)*.001);
      uv.push(u,1-side);
    }
    const j=i*2;
    if(i)indices.push(j-2,j-1,j,j,j-1,j+1);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

// Condensation and glints are anchored on the transparent plastic in
// local space, so they follow turns, copies and shelf moves.
export function clearPotMaterial(){
  const mat=plastic(),base=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=> 'salad-snap';
  mat.onBeforeCompile=(shader,renderer)=>{
    base.call(mat,shader,renderer);
    const varying='varying vec3 wrapMM;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nwrapMM=position*1000.;');
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <opaque_fragment>',`
      {
      float dist=length(wrapMM.xz);
      float isSide=smoothstep(48.,54.,dist);
      vec2 beadCoord=wrapMM.xz*1.63;
      if(dist>48.)beadCoord=vec2(53.*atan(wrapMM.x,wrapMM.z),wrapMM.y)*1.79;
      vec2 cell=floor(beadCoord);
      vec3 a=fract(vec3(cell.xyx)*vec3(.1031,.1077,.0973));
      a+=dot(a,a.yzx+33.33);
      vec2 rnd=fract((a.xx+a.yz)*a.zy);
      vec2 offset=fract(beadCoord)-mix(vec2(.18),vec2(.82),rnd);
      float radius=.075+.26*pow(rnd.y,2.7);
      float aa=min(.5,.54*length(fwidth(beadCoord)));
      float dew=(1.-smoothstep(radius-aa,radius+aa+.001,length(offset)))*(1.-smoothstep(.12,.7,aa));
      float direct=smoothstep(.26,.62,normal.z);
      float gloss=smoothstep(.92,.998,cos(8.7*R.x-1.2*R.z))*(.3+.7*sky);
      float streak=smoothstep(.78,1.,sin(12.*R.z+R.y*3.));
      float fog=(1.-isSide)*(.62+.34*sin(.10*wrapMM.x+.057*wrapMM.z))
        *(.71+.23*sin(.34*wrapMM.z+.07*wrapMM.x));
      float shadow=(1.-smoothstep(.02,.16,abs(length(offset)-radius)))*smoothstep(.04,.22,offset.y);
      float drop=dew*(.38+.19*direct+.28*fog)+fog*(.061+.11*rnd.x);
      drop+=isSide*.021*(1.+cos(.14*wrapMM.y));
      outgoingLight*=1.-.55*shadow*(1.-smoothstep(.19,.47,aa));
      float sideGlint=.34*isSide*gloss+.046*streak;
      outgoingLight=mix(outgoingLight,vec3(.91,.94,.98),.21+.38*dew+.19*gloss+.15*fog);
      diffuseColor.a=min(.86,diffuseColor.a+sideGlint+drop+.028);
      }
      #include <opaque_fragment>`);
  };
  return mat;
}

export function potMould(size,keep) {
  const h=size.height*1000;
  return {plastic:keep(shell(h)),label:keep(sideLabel(h)),text:keep(raisedLetters(h)),
    strip:size.support==='pot'?keep(tape(h)):null};
}

export function packPot(size,shape,art,materials,label,piece) {
  const pack=new Model(),h=size.height;
  pack.part('lid').put(shape.plastic,materials.shell,zero);
  pack.part('label').put(shape.label,label,zero);
  pack.part('stamp').put(shape.text,art.stamp,zero);
  for(let j=0;j<4;j++){
    const angle=j*Math.PI/2;
    pack.part('lid').put(art.mark,materials.pet,[.008*(Math.sin(angle)+Math.cos(angle)),h-.00424,
      .008*(Math.cos(angle)-Math.sin(angle))],[.69,.64,.69],[0,angle,0]);
  }
  if(!piece.type.startsWith('carottes')) {
    const turn=piece.type==='fantaisie'&&piece.variant===2?1.01:[-.038,.12,-.20][piece.variant];
    const rot=pack.child(zero,[0,turn,0]);
    rot.part('band').put(shape.strip,materials.ink,zero);
    rot.part('seal').put(art.circle,materials.seal,[0,h-.00298,0],undefined,flat);
  }
  return pack;
}

import { Box3, Matrix4, Mesh, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Model, plane } from '../../../model.js';
import { caseProfile, saladShelves } from '../shelves.js';
import { mould, pose } from './shapes.js';
import { starters } from './appetizers.js';
import { dishes } from './dishes.js';
import { preparedMeals } from './front.js';
import { desserts, sweets } from './desserts.js';
import { drinks, fan, fruitDrinks } from './drinks.js';
import { snacks, atTurn, convenience } from './snacks.js';
import { casserole } from './casserole.js';
import { leftCorner, seatPitch, shortRun, shortSide } from './shortSide.js';
import { hotTypes, roast } from './roasts.js';
import { shelfFrame } from './heated.js';
import { ornaments } from './attachments.js';

const products = { ...Object.fromEntries(hotTypes.map(type=>[type,roast])), casserole, ...shortSide, ...starters, ...dishes, ...desserts, ...drinks, ...snacks };

// Distinct label, crimp and food geometry share the same two draw calls.
// The distant cut is also the opaque ray obstruction. Never ray-test the
// individual crumbs or the clear lids, and never register a movable piece.
function combine(near,far) {
  if (!near) return null;
  if (!far) return near;
  const both=mergeGeometries([near,far]);
  both.userData.detailOffsets=[0,near.index.count];
  both.setDrawRange(0,near.index.count);
  both.computeBoundingBox();
  return both;
}

function template(type,variant=0) {
  const seed = [...type].reduce((acc,c)=>acc*31+c.charCodeAt(0)|0,174);
  function make(coarse) {
    const g=mould(seed+977*variant,coarse);
    products[type](g,type,variant);
    return {solid:g.solid.finish(),clear:g.clear.finish()};
  }
  const a=make(false), b=make(true);
  const solid=combine(a.solid,b.solid), clear=combine(a.clear,b.clear);
  const box=solid.boundingBox.clone();
  if(clear)box.union(clear.boundingBox);
  return {solid,clear,box,blocker:b.solid};
}

// The rear piles are too far back to support the upright packets. A
// folded acrylic easel sits behind each one, clear of the next stack.
function easel(root,pack,spec,item,y) {
  const id='emporter-appui-'+item.index;
  const stand=root.part(id);
  pack.part(id).box(spec.stand,[0,-.00125,-.004],[.064,.0025,.074]);
  const joint=new Vector3(0,-.002,-.026).applyMatrix4(pack.matrix);
  const height=joint.y-y-.002;
  stand.box(spec.stand,[joint.x,y+.002+height/2,joint.z],[.046,height,.002],[0,item.yaw,0]);
  stand.box(spec.stand,[joint.x,y+.001,joint.z],[.064,.002,.018],[0,item.yaw,0]);
}

// One template per shape across returns, with no dependence on the salad
// editor, its order of IDs or its current layout.
export function fixedStock(materials) {
  const catalogue=new Map();
  function dress(node,proxy,section,items) {
    const prop=section.id==='emporter-conveniences'?ornaments[section.id]:null;
    if(!items.length&&!prop)return;
    const list=prop?[...items,{...prop,top:true,yaw:0,tilt:0,count:1,tone:1}]:items;
    const model=new Model(), blocks=new Map();
    const { offset,shift,span }=section;
    const heated=section.id==='emporter-vitrine-chaude';
    const spec=heated?materials.hot:materials;
    for(const item of list){
      const {type,tier,x,depth,yaw,tilt}=item;
      const key=type+(item.variant??'');
      if (!catalogue.has(key)) catalogue.set(key,template(type,item.variant));
      const part=catalogue.get(key);
      const rotation=pose(0,0,0,[tilt,yaw,0,'YXZ']);
      const bounds=new Box3();
      const v=new Vector3();
      // A leaning packet rests on its real bottom corner, not the
      // corner of its enclosing rectangle.
      if (tilt) {
        for (const g of [part.solid,part.clear]) if(g) {
          const p=g.attributes.position;
          for(let i=0;i<p.count;i++)bounds.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(rotation));
        }
      } else bounds.copy(part.box).applyMatrix4(rotation);
      const {min,max}=bounds;
      const shelf=heated?shelfFrame(model,section,tier):model;
      const foot=heated?0:item.top?caseProfile.height:saladShelves[tier].y;
      const px=heated?x:x-span/2-shift, pz=heated?-depth:offset-depth;
      const h=seatPitch(type)??max.y-min.y;
      const width=part.box.max.x-part.box.min.x, length=part.box.max.z-part.box.min.z;
      const isPot = Math.abs(width-length)<.0005;
      const shade=shelf.part('emporter-contact');
      shade.put(plane,spec.contact,[px,foot+.00032,pz],
        [item.top?.287:width*.957,tilt?max.z-min.z:length*.957,1],[-Math.PI/2,isPot?0:yaw,0,'YXZ']);
      for(let layer=0;layer<item.count;layer++) {
        const py=foot-min.y+layer*h;
        const z=pz-(max.z+min.z)/2;
        const mat=rotation.clone().setPosition(px,py,z).premultiply(shelf.matrix);
        const name=item.top?'emporter-'+type:'vitrine-'+type+'-'+item.index+'-'+layer;
        const pack=new Model(model.batches,mat,name);
        if(tilt)easel(model,pack,spec,item,foot);
        const light=item.tone*(layer<item.count-1?.88:1);
        const value=Math.round(light*255)*0x010101;
        pack.put(part.solid,spec.solid,[0,0,0],undefined,undefined,value);
        if(part.clear) pack.put(part.clear,spec.clear,[0,0,0]);
        blocks.set(part.solid,part.blocker);
      }
    }
    const batch=model.finish('emporter-assortiment',false);
    const eye=new Vector3(), vSize=new Vector3(), inverse=new Matrix4();
    for(const mesh of [...batch.children]) {
      const g=mesh.geometry, cut=g.userData.detailOffsets?.[1];
      mesh.computeBoundingBox();
      if(cut)mesh.onBeforeRender=(_renderer,_scene,camera)=>{
        eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
        // Preserve the detailed cut for close-ups even when zooming from
        // the aisle. Avoid drawing millimetre crimping at a few pixels.
        const metres=g.boundingBox.getSize(vSize).length();
        const distance=mesh.boundingBox.distanceToPoint(eye);
        const pixels=metres*camera.projectionMatrix.elements[5]*_renderer.domElement.height*.5;
        const fine=distance<.86||pixels>distance*107;
        g.setDrawRange(fine?0:cut,fine?cut:g.index.count-cut);
      };
      if(mesh.material.transparent)mesh.renderOrder=mesh.material===spec.contact?3:7;
      if(!blocks.has(g)||!proxy)continue;
      const body=new Mesh(blocks.get(g),mesh.material);
      const ray=new Matrix4();
      mesh.raycast=(caster,hits)=>{
        if(!mesh.boundingSphere)mesh.computeBoundingSphere();
        eye.copy(mesh.boundingSphere.center).applyMatrix4(mesh.matrixWorld);
        if(caster.ray.distanceSqToPoint(eye)>mesh.boundingSphere.radius**2)return;
        for(let i=0;i<mesh.count;i++) {
          mesh.getMatrixAt(i,ray);
          body.matrixWorld.multiplyMatrices(mesh.matrixWorld,ray);
          body.raycast(caster,hits);
        }
      };
      proxy.add(mesh);
    }
    node.add(batch);
  }
  return dress;
}

// The axis is local to the run. The row depth is the centre of the
// footprint, even on the upright trays. Arrays give stack heights by row.
export function coldStock(section) {
  const items=[];
  function stack(type,tier,x,depth,count=1,yaw=0,tilt=0) {
    if(!count)return;
    const index=items.length;
    items.push({type,tier,x,depth,count,yaw,tilt,index,tone:.881+.119*Math.cos(index*2.91)**2});
  }
  if(section.id==='traiteur') {
    // Seven original anchor points. The last lane includes the pink Blini
    // pack. Leave the ventilation slots and the basket flare exposed.
    for(let i=0;i<7;i++){
      const x=2.196+i*.130;
      for(const [row,d] of [.142,.314,.485,.656].entries()) {
        const pink=i===6 && row===1;
        const n=[[1,1,2,1,2,1,1],[2,2,2,2,2,2,1],[2,1,2,2,1,2,2],[1,1,0,1,1,1,0]][row][i];
        stack(pink?'blini':i<4?'chestnut':'truffle',0,x,d+(row?.003*Math.cos(i*7+row):0),pink?2:n,
          row?.016*Math.sin(i+row):0);
      }
    }
    for(const [i,x] of [2.127,2.272,2.396,2.521,2.646,2.771,2.896,3.021,3.146].entries()) {
      for(const [j,d] of [.467,.588,.714,.840].entries()) {
        const n=j===0?[3,2,2,3,2,2,1,1,1][i]:j===1?2:j===2?1+i%2:i%3?0:1;
        stack(i===0?'shrimp':i<5?'salmon':'scallop',1,x,d+.004*Math.sin(i*5+j),n,.037*Math.sin(i+j));
      }
    }
    for(let i=0;i<4;i++){
      stack('mini',2,2.208+i*.199,.604+.007*Math.cos(i),2,.06*Math.cos(i*2));
      stack('mini',2,2.208+i*.199,.792,i===2?1:2,.055*Math.cos(i*3));
    }
    for(let i=0;i<3;i++) {
      stack('canape',2,3.053+i*.272,.604+.007*Math.cos(i),i===1?4:3,.06*Math.sin(i*3));
      stack('canape',2,3.053+i*.272,.797,i===0?3:2,.028*Math.sin(i));
    }
    for (const [i,x] of [2.243,2.411,2.58,2.703,2.848,2.976].entries()){
      const kind=i<4?'cheese':'rossini';
      stack(kind,3,x,.672+.003*Math.sin(i),1,.018*Math.sin(i*6),1.342+.036*Math.cos(i));
      stack(kind,3,x,.822,i%3===1?2:3,0);
    }
    for(let i=0;i<6;i++){
      stack('bio',3,3.116+i*.126,.664+.006*Math.cos(i),1,.009*Math.cos(i*5),1.361+.044*Math.cos(i));
      stack('bio',3,3.116+i*.126,.819,i%2?3:4);
    }
    stack('bio',3,3.886,.717,5,.036);
    preparedMeals(stack);
    sweets(stack);
    fruitDrinks(stack);
  } else if(section.id==='emporter-angle-desserts') {
    fan(stack);
    atTurn(stack);
  } else if(section.id==='emporter-conveniences')convenience(stack);
  else if(section.id==='emporter-angle-salades')leftCorner(stack);
  else if(section.id==='emporter-plats-cote')shortRun(stack);
  return items;
}

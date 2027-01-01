import { Vector3 } from 'three';
import { freshRecipe } from '../../saladBowls/accepted/recipe.js';
import { filling } from '../../saladBowls/accepted/filling.js';
import { drape } from '../../saladBowls/contact.js';

// Select cuts *before* the accepted shelf builder runs. This keeps the
// same lettuce, ribs, radicchio, seeds and cut surfaces as La Bianca
// without importing any egg or curd into another recipe.
export function biancaBase(g,layout) {
  const original=freshRecipe({type:'bianca',id:g.type,variant:g.variant%3});
  const halves=original.items.filter(item=>item.kind==='cherry' && item.cutUp);
  const items=layout.map(([x,z,tilt],i)=>{
    const part=halves[i%halves.length];
    const [w,h,l]=part.size;
    const yaw=part.rotation[1],roll=part.rotation[2]*.67;
    const y=.0478-.5*Math.hypot(Math.sin(tilt)*l,Math.sin(roll)*w);
    return {...part,position:[x*.001,y,z*.001],rotation:[tilt,yaw,roll],support:-1};
  });
  const source=filling({...original,items});
  const {position,color,salad}=source.attributes;
  const floor=source.userData.spans[items.length].start;
  const offset=g.positions.length/3, base=g.full.length;
  const ceiling=drape(g), point=new Vector3();
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i).multiplyScalar(1000);
    if(i>=floor){
      // Compress the last half millimetre smoothly. Clamping every leaf
      // to the same plane left overlapping patches under the toppings.
      const limit=ceiling(point)-.42;
      const excess=point.y-(limit-.5);
      if(excess>0)point.y=limit-.5/(1+excess/.5);
      point.y=Math.max(8.45,point.y);
    }
    g.positions.push(point.x,point.y,point.z);
    g.colors.push(color.getX(i),color.getY(i),color.getZ(i));
    g.detail.push(salad.getX(i),salad.getY(i),salad.getZ(i),1);
  }
  for(const [dest,indices] of [[g.full,source.index.array],[g.medium,source.userData.medium],[g.distant,source.userData.distant]]){
    for(const index of indices)dest.push(offset+index);
  }
  for(const {kind,start,index} of source.userData.spans)g.spans.push({kind,start:start+offset,index:index+base});
  source.dispose();
}

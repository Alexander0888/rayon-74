// Measured from the beginning of each return, in metres. The front rail
// is at d=.598 and the kitchen face is at d=.980. These local boxes only
// extend the camera obstruction where something projects above the ledge.
export const ornaments={
  'emporter-plats-cote': {type:'menu',x:.314,depth:.711,w:.227,d:.133,h:.345},
  'emporter-conveniences': {type:'casserole', x:1.312,depth:.787, w:.422,d:.302,h:.412},
};

export function attachments(id,span,shift,offset,height) {
  const obstacles=[];
  const onCap=ornaments[id];
  if(onCap)obstacles.push({x:onCap.x-span/2-shift,z:offset-onCap.depth,w:onCap.w,d:onCap.d,
    base:height,height:height+onCap.h});
  // On the open base a bottle can rise above the low glass. There is
  // still headroom everywhere else, including the salad retrieval path.
  const bottles=id==='traiteur'?[5.785,6.016,.781]:id==='emporter-conveniences'?[.05,1.768,.763]:null;
  if(bottles) {
    const [l,r,top]=bottles;
    obstacles.push({x:(l+r-span)/2-shift,z:offset-.195,w:r-l,d:.366,base:.72,height:top});
  }
  return obstacles;
}

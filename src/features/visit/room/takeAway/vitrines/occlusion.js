import { caseProfile, saladShelves } from '../shelves.js';

// Register only inscribed planes with the existing room occlusion test.
// It drops a complete batch only when all eight corners of its bounds
// are hidden. Never count a clear guard or an item as part of a wall.
export function solidPanels(s) {
  if(s.id==='emporter-vitrine-chaude') {
    const x=s.w/2-.035, z=.014-s.d/2;
    return [[[-x,.233,z],[x,.233,z],[x,1.915,z],[-x,1.915,z]]];
  }
  const {a,b,span,shift,offset}=s;
  const line=(d,y)=>[[a*d-span/2-shift+.003,y,offset-d],[span/2-b*d-shift-.003,y,offset-d]];
  const vertical=(d,y1,y2)=>[...line(d,y1),...line(d,y2).reverse()];
  const back=caseProfile.rear-.001;
  const planes=[vertical(back,.003,caseProfile.height-.003),vertical(.004,.005,.55)];
  for(const {lip,y} of saladShelves) {
    planes.push([...line(lip+.004,y-.002),...line(back,y-.002).reverse()]);
  }
  planes.push([...line(caseProfile.fascia+.002,caseProfile.height-.002),
    ...line(back,caseProfile.height-.002).reverse()]);
  return planes;
}

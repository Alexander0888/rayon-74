import { Vector3 } from 'three';
import { bands, ring } from './wedges.js';

// Light enters a shared septum from the top first. Measure the actual
// opening at the foot, equator and shoulder, including both shape keys.
// Interpreted in mm by the film. Reversing to rest is history-free.
export function measureGaps(segments, gaps) {
  const a=new Vector3(), b=new Vector3();
  function distance(left, right, row) {
    const k=1+(row-1)*ring;
    left.getVertexPosition(k+ring-26,a).applyMatrix4(left.matrix);
    right.getVertexPosition(k+26,b).applyMatrix4(right.matrix);
    return 1000*a.distanceTo(b);
  }

  const rows=[1/6,.5,5/6].map(v=>Math.round(v*bands));
  const seams=segments.map((right,i)=>{
    const left=segments[(i+segments.length-1)%segments.length];
    return { left, right, widths:rows.map(row=>distance(left,right,row)) };
  });
  return () => {
    for(let i=0;i<seams.length;i++) {
      const { left, right, widths }=seams[i];
      for(let j=0;j<rows.length;j++){
        gaps[i].setComponent(j,Math.max(0,distance(left,right,rows[j])-widths[j]));
      }
    }
  };
}

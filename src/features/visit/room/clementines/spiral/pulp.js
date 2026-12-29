import { randomSource } from '../../../model.js';

const { PI, sin, cos, sqrt, floor, min, max } = Math;
const clamp = x => max(0,min(1,x));
const ease = x => (x=clamp(x))*x*(3-2*x);
const mix = (a,b,t) => a+(b-a)*t;
const byte = x => Math.round(255*clamp(x));

// A side of a segment is a fan of juice sacs, pressed together under
// one membrane. The fan starts at the vascular bundle and opens towards
// the outer shoulder. The t coordinate follows that path. Rows run
// from one end of the segment to the other. RGBA carries surface
// height, pale veins, colour of the juice and thickness of the film.
function flanks(data, width, height, layer) {
  const random = randomSource(31967+layer*721);
  const count = 12+floor(random()*5);
  const ribs = [], phase = random()*2*PI;
  let length = 0;
  for (let i=0;i<=count;i++) {
    ribs.push({
      start:length, offset:random()-.5, phase:random()*2*PI,
      vein:.125+.178*random()**2, end:.418+.669*random(),
      fork:.101+.437*random(), split:.412+.418*random(), forkSide:random()>.5 ? 1:-1,
      branch:.262+.182*random(), strong:random(), amber:random(),
    });
    length+=.65+.7*random();
  }
  const range = ribs[count].start;
  // Vary width without crossing neighbours. Give each chamber a
  // smaller lobe which diverges from one of its walls as it fills.
  for (let i=0;i<=count;i++) ribs[i].start/=range;
  for (let col=0;col<width;col++) {
    const t=(col+.5)/width, flow=ease((t-.07)/.93);
    let bottom=0;
    for (let i=0;i<count;i++) {
      const a=ribs[i], b=ribs[i+1];
      const fan=sin(2*PI*b.start)*(.094-.116*flow);
      const wiggle=sin(13*b.start+phase+3*t)*.012+sin(18*b.start+phase-2*t)*.0057;
      const drift=.019*b.offset*flow+.0074*sin(b.phase+7*t)+.0022*sin(b.phase*3+16*t);
      const top=i===count-1 ? 1 : b.start+fan+sin(PI*b.start)*(wiggle+drift);
      const grow=ease((t-a.fork+.025)/.293);
      const grow2=ease((t-a.split+.037)/.212);
      const firstSide=(a.forkSide>0 ? grow : grow2)*ease((a.strong+.14)/.29);
      const lastSide=(a.forkSide>0 ? grow2 : grow)*ease((b.strong-.022)/.32);
      const x=.003+(.041*sin(a.phase+9.7*t)+a.branch)*firstSide;
      const y=.997-(.471-a.branch*.515+.052*sin(b.phase+7.9*t))*lastSide;
      const curve=.044+.082*a.strong, bridge=.493+.378*a.amber;
      const knots=ease((b.strong+.113)/.554);
      const tilt=.63+.31*sin(t*4.56+a.phase)+.061*cos(t*19+a.phase);
      const first=mix(.126,.817,a.amber)+.15*tilt;
      const second=mix(.11,.921,b.amber)-.09*tilt;
      const extent=(top-bottom)*(48+43*t);
      function fibre(rib) {
        const fray=.72+.23*cos(6*t+rib.phase)+.093*sin(t*21+rib.start*65);
        const taper=(1-.87*ease((t-rib.end+.117)/.23));
        return rib.vein*taper*fray*(.7+2.47*(1-ease(t/.31))+1.04*ease((t-.68)/.29));
      }
      const widthA=fibre(a), widthB=fibre(b);
      for(let j=max(0,Math.ceil(bottom*height-.5));j<Math.ceil(top*height-.5);j++) {
        const u=clamp(((j+.5)/height-bottom)/(top-bottom));
        const within=u<x ? u/x : u<y ? (u-x)/(y-x) : (1-u)/(1-y);
        const bulge=sqrt(4*u*(1-u));
        const secondary=sqrt(max(0,4*within*(1-within)));
        const da=u*extent/(widthA+.061), db=(1-u)*extent/(widthB+.061);
        const f=Math.abs(u-x)*extent, g=Math.abs(u-y)*extent;
        const vein=ease(1.285-da)*(.46+.52*a.strong)+ease(1.285-db)*(.46+.52*b.strong);
        const wisp=ease(1.22-f/(.12+.096*tilt))*firstSide+ease(1.28-g/.174)*lastSide;
        const bone=ease(1.36-min(da,db)*.47);
        const join=ease(1.23-f/.309)*firstSide+ease(1.23-g/.295)*lastSide;
        const filling=mix(first,second,ease((u-x+.078)/.156)*firstSide)*(1-.31*lastSide*ease((u-y+.06)/.12));
        // Round off individual sacs at staggered depths. A shorter
        // second tier fills the gap between their tips and the peel.
        const cap=bridge+curve*secondary+.06*(2*u-1)+.074*(b.amber-.5)*ease((u-y+.03)/.06);
        const cap2=1.005-.093*(1-secondary)-.071*(1-b.strong);
        const union=ease(1-Math.abs(t-cap)/.014)*knots*(.42+.65*tilt)
          +.75*ease(1-Math.abs(t-cap2)/.014)*ease((t-cap)/.203);
        const k=((height*layer+j)*width+col)*4;
        data[k]=byte(.36*bulge+.592*secondary+.057*tilt-.035*bone-.037*join-.069*union);
        data[k+1]=byte(vein+(.51+.38*b.strong)*wisp+.73*union);
        data[k+2]=byte(.52*filling+.18*bulge+.22*secondary+.061*tilt+.052*ease((t-cap+.031)/.062));
        data[k+3]=byte(.426*bone+.37*join+.18*vein+.28*union);
      }
      bottom=top;
    }
  }
}

// One stable layer on each side, including during pressure release.
export function pulpMap(count, width=192, height=576) {
  const depth=count*2, data=new Uint8Array(width*height*depth*4);
  for(let i=0;i<depth;i++) flanks(data,width,height,i);
  return { data,width,height,depth };
}

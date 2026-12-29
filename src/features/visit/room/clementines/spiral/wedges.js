import { surface } from '../macro/surface.js';

const { PI, sin, cos, max, min, hypot, sqrt } = Math;
const smooth = t => (t = min(1, max(0, t))) * t * (3 - 2*t);
const tau = 2*PI;

// The two sides of a septum look up the same angle at each depth and
// latitude. There is one seam near the camera at the start of opening.
const widths = [1.037, .958, 1.107, .937, .896, 1.079, .998, 1.102, .955, .931];
const total = widths.reduce((a, b) => a+b, 0);
let start = -.839;
export const wedges = widths.map((width, i) => {
  const span = tau*width/total;
  const wedge = { id: 'Calabre / ' + String(i+1).padStart(2,'0'), index: i,
    angle: start + span/2, span, seed: (i*7+13.7)%17/17 };
  start += span;
  return wedge;
});

export function septum(i, v, b) {
  const wedge = wedges[i%wedges.length];
  const a = wedge.angle - wedge.span/2;
  return a + .041*sin(5.9*v+2*a+.48*b) + .018*sin(10*v-3*a+b*2.3)
    + .009*sin(21*v+4*a+b*3.4) + .003*cos(46*v+3*a-6*b)
    + .012*cos(7.2*b+3*a+v*4.3) + .005*sin(15*b+7*a+v*8.7);
}

// Coordinates of the central vascular bundle. End points follow the
// two dimples, which do not have a common axis on this fruit.
export function cord(v) {
  const h = PI*(v-.5), w = cos(h);
  const off = v < .5 ? .37 * sin(h)**2 : 0;
  return {
    x: off+.196*w*sin(6.1*v), z: -.65*off+.207*w*cos(7.3*v),
    radius: 1.91-.51*w+.108*sin(15.8*v)+.075*cos(24*v),
    y: (.767*sin(h)+.233*(2*v-1))*(v<.5?25.29:24.73),
  };
}

// At each latitude trace a continuous rounded triangle. x is the
// signed distance across the wedge (-1..1), b runs from axis to back.
// We close on a single pole at either end, not on two flat lids.
export const halfRing = 58, bands = 152, ring = halfRing*2;
export function contour(q) {
  const k = q<=halfRing ? q : ring-q, sign = q<=halfRing ? -1 : 1;
  if (k<=5) {
    const a = k*PI/10;
    return { x: sign*sin(a), b: .036*(1-cos(a)), back: 0 };
  }
  if (k<=36) return { x:sign, b:.036+.901*(k-5)/31, back:0 };
  if (k<44) {
    const a = (k-36)*PI/16;
    return { x:sign*(.792+.208*cos(a)), b:.937+.063*sin(a), back:sin(a)**2 };
  }
  return { x:sign*.792*(halfRing-k)/(halfRing-44), b:1, back:1 };
}

export function membrane(wedge, v, shape, radii) {
  const { x, b } = shape, { index, seed } = wedge;
  const c = cord(v);
  const m=min(v,1-v), fade=sin(PI*v), end=sqrt(smooth(21*m));
  const pole=1-smooth((m-.068)/.127), sign=v<.5?-1:1;
  const apex=(v<.5?25.03:24.34);
  const coreY=c.y-sign*pole*((v<.5?.26:.39)+.77*(1-Math.exp(-42*m)));
  const l = septum(index,v,b), right = septum(index+1,v,b)+(index===9?tau:0);
  const middle = .5*(l+right);
  const radius = c.radius + b*28*fade;
  const seal = (.062+.111*(1-fade)+.009*sin(23*b+14*v+index)) / radius;
  const swell = .019*sin(v*16+seed*32+5*b)*sin(17*b+index)+.011*sin(50*b-31*v+seed*49);
  const angle = middle + x*(.5*(right-l) - seal + swell/radius)*end;
  const sn = sin(angle), cs = cos(angle);
  if (v === 0 || v === 1) {
    return [(c.x+sn*c.radius)*.001,coreY*.001,(c.z+cs*c.radius)*.001];
  }
  const length = .0216+.9567*v;
  const [px,py,pz] = surface(angle/tau,length,radii);
  const r = 1000*hypot(px,py,pz);
  // The back presses up against the pith. A gently rolled shoulder
  // creates narrow vertical contact grooves rather than radial holes.
  const plump = .083*cos(v*17+index+2*x)+.054*sin(v*26-4*x+13*seed);
  const rumple = .034*sin(48*x+11*v+2*sin(v*38))*sin(63*v-2.73*x+index)
    + .026*sin(82*v+26*x+11*seed) + .027*cos(137*v-11*x+7*seed);
  const taper = .56*(1-smooth(8*min(v,1-v)));
  const depth = 2.568 + taper + x*x*(.61+.32*seed) - plump - rumple;
  const skin = 1000*(1-depth/r);
  const inner = .167*(1-Math.abs(x))*sin(4*v+index)*fade;
  const run = c.radius+inner;
  const reach=89*m;
  const roll=sign<0 ? .157-.019*reach : .318-.024*reach;
  const h=apex+reach*(roll-.042*x*x);
  const rx=run+b*reach;
  const a=1-pole;
  return [
    ((1-b)*(c.x+sn*run) + b*skin*px)*.001*a+(c.x+sn*rx)*.001*pole,
    ((1-b)*coreY + b*(skin*py*a+sign*h*pole))*.001,
    ((1-b)*(c.z+cs*run) + b*skin*pz)*.001*a+(c.z+cs*rx)*.001*pole,
  ];
}

function curve(x,a,b,c,d) {
  const y=1-x;
  return a*y*y*y+3*x*y*(b*y+c*x)+d*x*x*x;
}

// A closed segment fits the axial dimple. As its membranes separate,
// the compressed end recovers a rounded contour. Its inner and outer
// profiles meet with opposite tangents at the same vertex.
function roundEnd(wedge, v, {x,b,back}, position, left, right, k) {
  const near=min(v,1-v);
  if(near>=.246) return;
  const t=near/.246, blend=1-smooth((t-.29)/.71);
  const sign=v<.5?-1:1;
  const phase=wedge.index*3.8+sign*1.72;
  const radius=5.92+.62*cos(phase);
  const height=23.36+.79*sin(phase);
  const ir=curve(t,radius,radius-3.22,2.52,5.12);
  const outerR=curve(t,radius,radius+3.22,15.49,21.41);
  const iy=curve(t,height,height-2.24,19.72,16.36);
  const oy=curve(t,height,height+2.24,27.56,19.12);
  const lip=sqrt(sin(t*PI*.5));
  const rim=x*x*lip*lip;
  const r=ir+(outerR-ir)*b-rim*(.22+.69*back);
  const y=sign*(iy+(oy-iy)*b-rim*.39);
  const sn=sin(wedge.angle), cs=cos(wedge.angle);
  const breadth=lip*(.47+4.09*b+1.71*sin(PI*b)*(.51+.49*t))*wedge.span/.628;
  const side=x*breadth+cos(phase+t*5.64)*.47;
  const goal=[r*sn+side*cs,y,r*cs-side*sn];
  for(let j=0;j<3;j++) {
    const delta=.5*blend*(goal[j]*.001-position[k+j]-left[k+j]-right[k+j]);
    left[k+j]+=delta;
    right[k+j]+=delta;
  }
}

// Six times the signed volume of a closed surface, using its oriented
// faces. Ratios are independent of winding and of the choice of origin.
function volume6(p, index) {
  let volume=0;
  for (let k=0;k<index.length;k+=3) {
    const i=3*index[k], j=3*index[k+1], l=3*index[k+2];
    volume+=p[i]*(p[j+1]*p[l+2]-p[j+2]*p[l+1])
      +p[i+1]*(p[j+2]*p[l]-p[j]*p[l+2])
      +p[i+2]*(p[j]*p[l+1]-p[j+1]*p[l]);
  }
  return volume;
}

// The two faces regain their convexity at the expense of the broad
// shoulders. Redistribute the excess before creating normals or fibres.
// The three principal stretches multiply to the measured volume ratio.
function balance(wedge, position, index, left, right) {
  const free=position.slice();
  for (let k=0;k<free.length;k++) free[k]+=left[k]+right[k];
  const ratio=volume6(position,index)/volume6(free,index);
  const sn=sin(wedge.angle), cs=cos(wedge.angle);
  const depth=.5*(ratio**.19-1), breadth=.5*(ratio**.61-1), height=.5*(ratio**.20-1);
  for(let k=0;k<free.length;k+=3) {
    const radial=depth*(free[k]*sn+free[k+2]*cs-.008);
    const tangent=breadth*(free[k]*cs-free[k+2]*sn);
    const dx=radial*sn+tangent*cs, dy=height*free[k+1], dz=radial*cs-tangent*sn;
    left[k]+=dx; left[k+1]+=dy; left[k+2]+=dz;
    right[k]+=dx; right[k+1]+=dy; right[k+2]+=dz;
  }
}

export function wedgeGrid(wedge, radii, count = bands) {
  const size = (count-1)*ring + 2;
  const position = new Float32Array(size*3), uv = new Float32Array(size*2);
  const flank = new Float32Array(size*2);
  const index = new Uint16Array(6*(count-1)*ring);
  const section = Array.from({ length:ring }, (_,i) => contour(i));
  const left = new Float32Array(size*3), rightSide = new Float32Array(size*3);
  let j = 0, n = 0;
  for (let row=0; row<=count; row++) {
    const v = row/count;
    for (let k=0; k<(row>0 && row<count ? ring : 1); k++) {
      const shape = section[k];
      position.set(membrane(wedge,v,shape,radii),3*j);
      uv[2*j] = shape.x;
      uv[2*j+1] = v;
      flank[2*j] = shape.b;
      flank[2*j+1] = shape.back;
      {
        const { x, b, back } = shape;
        const yieldAt = (x<0 ? left : rightSide);
        const a = wedge.angle + x*(.5*wedge.span-.033);
        const grain = .097*cos(35*v+7*wedge.seed)+.066*sin(21*b+34*v+13*wedge.seed)
          + .045*cos(49*v+17*b+5*wedge.index);
        const travel = smooth(20*min(v,1-v));
        // The membrane is held flat while it touches its neighbour.
        // Pressure rounds the exposed flank, including the ends and
        // the roll where it turns onto the outer shoulder.
        const belly = sin(v*PI)**.54;
        // Leave the lower hinge compressed where the first two
        // segments slide past one another.
        const foot = .58 + .42*smooth((v-.126)*4.68);
        const height = x*.001*(1-back)*travel*belly*foot*sin(b*PI)**.57*
          (2.54+.29*cos(wedge.index*4+v*6.3)+.17*sin(13*v+.55*b+wedge.index)+grain);
        yieldAt[3*j] = height*cos(a);
        yieldAt[3*j+2] = -height*sin(a);
        // Pressure at the vascular bundle eases too. The inner rim
        // retains its white ridge and regains a shallow concavity.
        const f = b*travel;
        const tip = (1-smooth(6.6*min(v,1-v)));
        const phase = 5.9*wedge.index+v*4;
        const inward = .0005*((6.42+.924*cos(wedge.index*2.54)+.56*sin(11*v+wedge.index)
          +.119*cos(47*v+phase))*belly**3.91*(1-f)**2.08
          +tip*(.962+.48*cos(phase))*(1-.64*f));
        // Each tip retains a slight curl from the pedicel. Neither
        // twist nor shortening is applied to a closed membrane.
        const curl = .0005*(.81*cos(v*8.2+phase)+.46*sin(23*v+7*wedge.seed)+.087*sin(49*v+phase))*(1-.68*f);
        const end = .0005*tip*(v<.5 ? 1 : -1)*(1.36+.43*cos(phase))*(1-.27*f);
        for (const side of [left,rightSide]) {
          side[3*j] += inward*sin(wedge.angle)+curl*cos(wedge.angle);
          side[3*j+1] += end;
          side[3*j+2] += inward*cos(wedge.angle)-curl*sin(wedge.angle);
        }
      }
      roundEnd(wedge,v,shape,position,left,rightSide,3*j);
      if (row>0 && row<count) {
        const right = k+1===ring ? j+1-ring : j+1;
        if (row===1) {
          index[n++] = 0; index[n++] = right; index[n++] = j;
        } else {
          index[n++] = j-ring; index[n++] = right-ring; index[n++] = j;
          index[n++] = j; index[n++] = right-ring; index[n++] = right;
        }
        if (row===count-1) {
          index[n++] = j; index[n++] = right; index[n++] = size-1;
        }
      }
      j++;
    }
  }
  balance(wedge,position,index,left,rightSide);
  return { position, uv, flank, index, left, rightSide };
}

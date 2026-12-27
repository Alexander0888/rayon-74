import { MathUtils } from 'three';
import { bowls } from '../layout.js';
import { sizes } from '../profiles.js';
import { piles } from '../piles.js';

const { smootherstep: ease, clamp } = MathUtils;

// A bearing moves once, regardless of how many boxes support it. The
// close rear rows are opened in plan before fruit can cross a neighbour.
export function openingFor(bowl) {
  const { x, z, crate, raised, type } = bowl;
  const row = crate ? (raised ? 0 : 1) : raised ? 2 : 3;
  const lane = type === 'xxl' ? -.38 : type === 'cassava' ? .177
    : [-.878, -.294, .261, .836][row];
  const column = (x+.85) / 1.7;
  const wave = row * .093 + column * .102;
  return {
    dx: .69 * x, dz: lane - z, row, wave,
    cup: 1.803 + .085*(3-row),
    first: .955 + wave,
    lift: 2.315 + (3-row) * .089 + column * .096,
  };
}

// Millimetres of lateral play at the tightest points in the photographed
// piles. The carton corners, net sleeve and calyx skim the top wire here.
// Corrections belong to the fruit, including all of its package parts.
const clearances = {
  kiwano: { 4: [1,2.4], 7: [.23,1.60] },
  yellow: { 4: [.32,.14] },
  granadilla: { 12: [4.78,3.62] },
  coconut: { 3: [.34,-.08] },
};

export function produceTracks(add, nodes) {
  for (const bowl of bowls) {
    const { type, x, y, z, raised, base } = bowl;
    const key = 'bowl/' + type;
    const { dx, dz, cup, row, first, lift } = openingFor(bowl);
    const gain = cup - y - .058;
    // The foot first clears the raised oak lip. Basket, foot, ticket and
    // load then translate as one parent; no interpolation through a rim.
    add(key, .67, 1.53, (t, m, _, {wide}) => {
      const open = ease(t,.86,1.53);
      m.makeTranslation((dx+.164*wide*x)*open, .058*ease(t,.67,1.075), dz*open);
    });
    add(key+'/wire', lift, lift+.888, (t,m,_,{rise}) =>
      m.makeTranslation(0,(gain+.455*rise)*ease(t,lift,lift+.888),0));
    if (raised) add(key+'/stand', lift+.161, lift+.972, (t,m,_,layout) => {
      const rise = 1.555 + .325*layout.rise + (bowl.crate ? .046 : 0) - base - .058;
      m.makeTranslation(0,rise*ease(t,lift+.161,lift+.972),0);
    });
    const price = key + '/price';
    const [px,py,pz] = nodes.get(price).anchor;
    add(price, first-.127, lift+.934, (t,m,turn,layout) => {
      const tip = ease(t,first-.127,first+.132);
      const peel = ease(t,lift-.087,lift+.34);
      const climb = ease(t,lift+.056,lift+.934);
      const side = x < 0 ? -1 : 1;
      const offset = (px-x)/.161;
      const height = (gain+.385*layout.rise) * climb - (.113 + .031*row) * ease(t,lift+.24,lift+.934);
      // Keep each bracket with its slate, folded toward the outer rim.
      turn(px,py,pz, -.42*peel, .19*side*peel, -.065*side*peel,
        (.047*side + .061*offset)*peel + (type === 'starfruit' ? .043 : .031*offset)*tip, height, .036*tip + (.023+.028*Math.abs(offset))*peel);
    });

    const batch = piles[type];
    const low = Math.min(...batch.map(p => p[1])) / 1e4;
    const high = Math.max(...batch.map(p => p[1])) / 1e4;
    const [rx,ry,rz] = sizes[type];
    const radius = Math.cbrt(rx*ry*rz);
    const spread = clamp(.142 + 1.67*radius,.165,.235);
    for (const [i, [a,b,c]] of batch.entries()) {
      const u = a/1e4, v = b/1e4, w = c/1e4;
      const height = (v-low)/(high-low || 1);
      // The upper crown loosens before the load-bearing courses. Pieces
      // interlocked in the lower courses leave together until clear.
      const crown = type === 'kiwano' ? (i === 8 || i === 10 ? 1 : 0)
        : type === 'kumquat' ? ease(height,.906,.964) : ease(height,.811,.898);
      const [gx,gz] = clearances[type]?.[i] ?? [0,0];
      const start = first + .102*(1-crown);
      const clear = first + .821;
      // Expanding only after the bottom passes the lip keeps nets,
      // labels, trays and stalks attached during the vertical exit.
      const radiusGain = Math.min(spread, .040 / Math.max(.001,Math.hypot(u,w)));
      const headroom = .488 + .046*(3-row);
      add(key+'/fruit/'+i, first-.063, lift+.888, (t,m,turn,layout) => {
        const free = ease(t, first+.495, first+.958);
        const early = ease(t,start,clear);
        const flight = early + (ease(t,first,clear)-early)*ease(t,first+.076,first+.303);
        const guide = .001*ease(t,first-.063,first+.049)*(1-ease(t,first+.182,first+.437));
        const carry = ease(t,lift-.036,lift+.845);
        const dx = u*radiusGain*free + gx*guide, dz = w*radiusGain*free + gz*guide;
        const dy = headroom*flight + (v-low)*spread*free + gain*carry
          + layout.rise*(.293*ease(t,first+.334,first+.936) + .455*carry);
        // Roll the high coconut past the scallop where its long fibres catch.
        if (type === 'coconut' && i === 5) {
          const k = ease(t,first-.0125,first+.0565)*(1-ease(t,first+.18,first+.47));
          turn(x+u,y+v,z+w,.105*k,.1064*k,.0185*k,dx+.00586*k,dy,dz-.00582*k);
        } else m.makeTranslation(dx,dy,dz);
      });
    }
  }

  for (let i=1; i<=4; i++) {
    const id = 'edge/tamarind/' + i;
    const [x,y,z] = nodes.get(id).anchor;
    add(id,.67,3.43, (t,m,turn,layout) => {
      const open = ease(t,.86,1.53), rise = ease(t,2.42+.045*i,3.18+.06*i);
      turn(x,y,z,0,.035*(i-2.5)*rise,-.068*rise,
        -(.626+.158*layout.wide)*open-.08*rise,.058*ease(t,.67,1.075)+(1.01+.025*i+.525*layout.rise)*rise,z*.95*open);
    });
  }
  for (let i=1; i<=5; i++) {
    const id = 'edge/lemongrass/' + i;
    const [x,y,z] = nodes.get(id).anchor;
    add(id,.67,3.58, (t,m,turn,layout) => {
      const open = ease(t,.86,1.53), top = i===5;
      const rise = ease(t,top ? 2.30 : 2.462+.033*i,top ? 3.21 : 3.342+.057*i);
      turn(x,y,z, .05*rise, (top ? .19 : .05*(i-2.5))*rise, .065*rise,
        (.69+.164*layout.wide)*x*open + .071*rise, .058*ease(t,.67,1.075)+((top ? 1.275 : 1.134)+.521*layout.rise)*rise, .46*open);
    });
  }
  add('edge/lemongrass/price',.67,3.41,(t,m,_,layout) => {
    const open = ease(t,.86,1.53);
    m.makeTranslation((.665+.158*layout.wide)*open,.058*ease(t,.67,1.075)+(.80+.394*layout.rise)*ease(t,2.36,3.41),.54*open);
  });
}

import { MathUtils } from 'three';
import { wheels } from '../assembly.js';
import { plateTracks } from '../plateMount.js';
import { deck } from '../layout.js';
import { boardStarts, wheelStarts } from './score.js';

const { smootherstep: ease, smoothstep } = MathUtils;

// A short positive acceleration with a longer coast, zero velocities at
// both ends. Unlike a generic bounce it never inverts a guided slide.
function coast(t, a, b) {
  const u = MathUtils.clamp((t-a)/(b-a),0,1);
  return u*u*(6 + u*(3*u-8));
}

export function wheelOrder(selected) {
  const start = wheels.findIndex(w => w.id === selected);
  return [0, 2, 1, 3].map(i => wheels[start ^ i].id);
}

export function mechanismTracks(add, nodes, selected, momentum, bearing, drive) {
  plateTracks(add,deck);
  for (const [i,side] of ['left','right'].entries()) {
    const sign = i ? 1 : -1;
    const id = 'crate/'+side;
    const [x,y,z] = nodes.get(id).anchor;
    add(id,3.585,4.884,(t,m,turn,layout) => {
      const rise = ease(t,3.585+.075*i,4.61+.074*i);
      const split = ease(t,3.79+.072*i,4.80+.084*i);
      turn(x,y,z,0,sign*.124*split,sign*.029*split,sign*(.341+.079*layout.wide)*split,(.427+.211*layout.rise)*rise,.207*split);
    });
    add('side/'+side,3.99,4.883,(t,m,_,layout) => {
      const shift = ease(t,3.997,4.883);
      m.makeTranslation(sign*(.265+.112*layout.wide)*shift,(.062+.045*layout.rise)*shift,0);
    });
    // Both spindles and the four wheels descend together until the
    // running surface is clear of the long rails under the deck.
    add('axle/'+side,4.43,9.14,(t,m,_,layout) => {
      const seat = ease(t,7.95+.115*i,9.025+.115*i);
      m.makeTranslation(sign*.117*seat,-drop(t,layout.rise)-.134*seat,0);
    });
  }
  for (const [i,side] of ['rear','front'].entries()) {
    const sign = i ? 1 : -1;
    for (const [k,end] of ['left','right'].entries()) {
      add('corner/'+side+'-'+end,3.528,4.86,(t,m,_,layout) => {
        const lead = 3.528+.048*(k+i);
        const withdraw = ease(t,lead,lead+.426);
        const slide = ease(t,lead+.072,4.755+.028*(k+i));
        m.makeTranslation((k ? 1 : -1)*(.46+.175*layout.wide)*slide,(.119+.045*layout.rise)*withdraw,sign*(.066*withdraw+.617*slide));
      });
    }
    add('side/'+side,3.87,4.767,(t,m,_,layout) => {
      const step = ease(t,3.87,4.767);
      m.makeTranslation(0,(.044+.045*layout.rise)*step,sign*.57*step);
    });
    // The two saddle clamps and centre stay belong to the leaf pack.
    // Keep the pack outboard of the wheel plane, including in reverse.
    add('spring/'+side,3.94,4.901,(t,m,turn,layout) => {
      const free = ease(t,4.202+.018*i,4.854+.018*i);
      const unseat = .096*ease(t,4.022,4.223);
      // Pivot about the top shackle to disengage the spindle before
      // lowering the leaves; the stay clears its bolt in the same motion.
      const tip = ease(t,3.94,4.021)*(1-ease(t,4.217,4.52));
      turn(0,.793,sign*.446,-sign*.033*tip,0,0,0,-unseat-(.219+.205*layout.rise)*ease(t,4.175,4.90),sign*(.916+.137*layout.wide)*free);
    });
    add('rail/'+side,7.89,9.076,(t,m,_,layout) => {
      const slide = ease(t,7.89,8.507);
      m.makeTranslation(0,-(.168+.048*layout.rise)*ease(t,8.349,9.076),sign*.232*slide);
    });
  }

  const order = wheelOrder(selected);
  for (const { id,x,y,z } of wheels) {
    const sign = Math.sign(z), index = order.indexOf(id);
    const start = wheelStarts[index];
    add(id,0,start+.745,(t,m,turn,layout) => {
      const clear = ease(t,start,start+.633);
      const roll = coast(t,start+.027,start+.745);
      const follow = momentum * (1 - (1-Math.min(1,t/.46))**3) * .46/3;
      const angle = drive(id, follow + (.59+.055*(index%2))*roll);
      turn(x,y+bearing,z,0,0,angle,
        0, -drop(t,layout.rise), sign*(.694+.137*layout.wide)*clear);
    });
    // The axial locking set is detached as a unit. It must not inherit
    // the translation of the wheel that it is releasing.
    add(id+'/fastener',0,4.90,(t,m,turn,layout) => {
      const unlock = ease(t,3.65+.036*index,4.471+.036*index);
      const click = selected===id ? Math.sin(Math.PI*smoothstep(t,0,.445))**2 : 0;
      const follow = momentum * (1 - (1-Math.min(1,t/.46))**3) * .46/3;
      turn(x,y+bearing,z,0,0,follow+sign*(.21*click+.722*unlock),
        0,-drop(t,layout.rise),sign*(.007*click+(1.115+.137*layout.wide)*unlock));
    }, false);
  }
  for (let i=0;i<7;i++) {
    const start = boardStarts[i], rank = i-3;
    add('deck/'+(i+1),start,start+.538,(t,m,turn,layout) => {
      const up = ease(t,start,start+.486);
      const fan = ease(t,start+.182,start+.538);
      turn(0,deck-.022,-.45+.15*i,(-.079+rank*.018)*fan,rank*.018*fan,0,
        0, (.243-.0405*rank+.107*layout.rise)*up, rank*.129*fan);
    });
  }
  for (let i=0; i<3; i++) {
    add('cross/'+(i+1),7.93,9.2,(t,m,_,layout) => {
      const free = ease(t,8.45+.052*i,9.096+.052*i);
      m.makeTranslation((i-1)*.155*free,(.066+.028*layout.rise)*ease(t,8.196+.076*i,8.83+.076*i),0);
    });
  }
}

// The four sections and the two end saddles slide in their guide only
// after clearing the three 84 mm mortises. No scaling of the steel.
export function railShift(section, t) {
  return (.126 - .084*section) * ease(t,8.337,8.993);
}

function drop(t,rise) {
  return (.163+.205*rise)*ease(t,4.43,4.895);
}

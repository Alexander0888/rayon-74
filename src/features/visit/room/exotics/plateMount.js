import { MathUtils } from 'three';

// Dimensions along the local +Z normal. The bevelled plaque beds on
// the oak at 544 mm. The shoulder of each screw rests on a brass seat.
export const plateZ = .547;
export const oakFace = .544;
export const seatZ = plateZ + .0013;
export const bore = .00158;
export const pitch = .00156;
export const turns = 3.375;
export const bite = turns * pitch;
export const shank = seatZ - oakFace + bite;
export const plateLift = .586;

export const screws = ['left','right'].map((side,i) => {
  const sign = i ? 1 : -1;
  const start = .136 + i*.078;
  const free = start + .206;
  return {
    id: 'plate/screw/' + side, sign, x: .0285*sign,
    slot: .16 + sign*.58, start, free,
    clear: free + .054, parked: free + .124,
  };
});

const { smootherstep: ease, clamp } = MathUtils;
const edge = .19;

// Integrate a velocity with short smooth ramps and a long constant run.
// The positive, right-handed helix advances by exactly one pitch per
// revolution while timber and thread are in contact.
export function screwTurns(t, screw) {
  const u = clamp((t-screw.start)/(screw.free-screw.start),0,1);
  const ramp = x => x*x*x*(1 - x*.5);
  const run = u < edge ? edge*ramp(u/edge) : u > 1-edge
    ? 1-edge-edge*ramp((1-u)/edge) : u-edge*.5;
  return turns * run / (1-edge);
}

// In the constant-speed section one pass over the same grain of
// wood per turn. Use the inverse of screwTurns, not a looping sound.
export function threadContacts(screw) {
  return [.72,1.72,2.72].map(n =>
    screw.start + (screw.free-screw.start)*(edge*.5+n*(1-edge)/turns));
}

export function plateTracks(add, deck) {
  add('plate',plateLift,4.78,(t,m,turn,layout) => {
    const out = ease(t,plateLift,.796), away = ease(t,3.61,4.78);
    // Pull squarely off the rail. The plaque can only tip towards the
    // observer when both heads are parked and the back has cleared.
    const tilt = ease(t,.62,.735)*(1-ease(t,.74,.986));
    turn(0,deck,plateZ,-.117*tilt-.096*away,.252*tilt,0,
      0,.041*layout.rise*away,.172*out+.608*away);
  });

  for (const screw of screws) {
    const {id,x,sign,start,free,clear,parked} = screw;
    add(id,start,4.661,(t,m,turn,layout) => {
      const n = screwTurns(t,screw);
      const draw = ease(t,free,free+.107);
      const drift = ease(t,clear,parked);
      const ahead = ease(t,3.545,4.661);
      // Axial travel first. No side force or tilt until the point has
      // passed through the front lip. Leave space for the plaque between
      // the parked screws, then lead the front rail out of the frame.
      const dz = pitch*n + .0156*draw + .681*ahead;
      const dx = sign*(.028*drift + .025*ahead);
      const dy = (.014+.0016*sign)*drift + (.021+.042*layout.rise)*ahead;
      const coast = .19 * (1-(1-draw)**2);
      turn(x,deck,seatZ,.265*drift,-.442*drift+sign*.31*ahead,Math.PI*2*(n+coast),dx,dy,dz);
    },false);
  }
}

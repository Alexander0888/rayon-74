import * as THREE from 'three';
import { plateLift, screws, threadContacts } from '../plateMount.js';

// The mechanism knows only stroke in [0,1]. The two performances of
// this score have different durations; none of the poses need a clock.
export const beats = Object.freeze([0, .80, 2.30, 3.60, 4.90, 6.30, 7.90, 9.20]);
export const seconds = beats.at(-1);
export const boundaries = Object.freeze(beats.map(t => t / seconds));
export const boardStarts = Array.from({ length: 7 }, (_, i) => 6.29 + i * .178);
export const wheelStarts = [4.91, 5.125, 5.34, 5.555];
// Only the final return interval gives extra time to the screws.
// Outbound motion keeps the original, uninterrupted 9.20 second pace.
const lengths = [2.04, .85, .76, .86, 1.16, 1.42, .78];
const clock = [0];
for (const length of lengths) clock.push(clock.at(-1) + length);
export const returnSeconds = clock.at(-1);
export const settleSeconds = .13;
export { seconds as openingSeconds };
export const openingTime = stroke => stroke*seconds;
export const opening = elapsed => THREE.MathUtils.clamp(elapsed/seconds,0,1);

// Seven equal intervals on the rim, seven unequal intervals in time.
export const spokeAngle = Math.PI / 7;
export function gapAtStroke(stroke) {
  const u = THREE.MathUtils.clamp(stroke,0,1);
  const i = beatAt(u);
  return i + (u-boundaries[i])/(boundaries[i+1]-boundaries[i]);
}

export function strokeAtGap(gap) {
  const i = THREE.MathUtils.clamp(Math.floor(gap), 0, 6);
  return THREE.MathUtils.lerp(boundaries[i], boundaries[i+1], THREE.MathUtils.clamp(gap-i, 0, 1));
}

export function beatAt(stroke) {
  let i = 0;
  while (i < 6 && stroke >= boundaries[i+1]) i++;
  return i;
}

// Monotone cubic Hermite clock: no velocity steps at beat boundaries.
// Invert numerically only once, when the operator requests a partial return.
const speeds = lengths.map((s,i) => (beats[i+1]-beats[i])/s);
const tangent = beats.map((_,i) => i === 0 ? speeds[0] : i === 7 ? speeds[6]
  : 2 * speeds[i-1] * speeds[i] / (speeds[i-1] + speeds[i]));

export function returning(timeLeft) {
  if (timeLeft <= 0) return 0;
  if (timeLeft >= returnSeconds) return 1;
  let i = 0;
  while (timeLeft > clock[i+1]) i++;
  const t = (timeLeft - clock[i]) / lengths[i], u = 1-t;
  return (beats[i] * (1+2*t)*u*u + beats[i+1] * (1+2*u)*t*t
    + lengths[i] * t*u*(u*tangent[i] - t*tangent[i+1])) / seconds;
}

export function timeToSeat(stroke) {
  if (stroke <= 0) return 0;
  if (stroke >= 1) return returnSeconds;
  let l = 0, r = returnSeconds;
  for (let j=0; j<34; j++) {
    const t = (l+r)/2;
    if (returning(t) < stroke) l=t;
    else r=t;
  }
  return (l+r)/2;
}

// The sound is attached to the actual instant a part comes home. A
// crossing belongs to just one interval even if frames land on the cue.
const spindle = screws.flatMap((s,i) => [
  [s.free+.042,'collar',i],
  ...threadContacts(s).map(at=>[at,'thread',i]),
]);
const liftScrews = spindle.concat(screws.map((s,i)=>[s.start,'loosen',i])).sort((a,b)=>a[0]-b[0]);
const seatScrews = spindle.concat(screws.map((s,i)=>[s.start,i ? 'tighten' : 'seal',i])).sort((a,b)=>b[0]-a[0]);

export const cues = {
  out: [
    ...liftScrews, [plateLift,'release'], [.86,'brush'], [1.28,'fruit'], [2.39,'wire',0], [2.88,'wire',1],
    [3.63,'unlock'], [4.04,'spring'], [4.60,'ratchet'],
    ...wheelStarts.map((s,i) => [s+.105,'roll',i]),
    ...boardStarts.map((s,i) => [s+.045,'lift',i]),
    [7.96,'spring'], [8.74,'release'],
  ],
  back: [
    [8.08,'ratchet'],
    ...boardStarts.map((s,i) => [s,'board',i]).reverse(),
    ...wheelStarts.map((s,i) => [s,'wheel',i]).reverse(),
    [4.04,'spring'], [3.65,'unlock'], [2.91,'wire',1], [2.38,'wire',0],
    [1.47,'fruit'], [.89,'brush'], [plateLift,'press'], ...seatScrews,
  ],
};

export function crossCues(from, to, emit) {
  if (from === to) return;
  const forward = to > from;
  for (const [at, kind, variation = 0] of forward ? cues.out : cues.back) {
    const point = at / seconds;
    if (forward ? from < point && to >= point : from > point && to <= point) emit(kind, variation);
  }
}

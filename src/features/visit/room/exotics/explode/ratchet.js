import { crossCues, gapAtStroke } from './score.js';

const joints = new Set(['board','wheel','seal','unlock','wire','spring','release','lift','roll','fruit','brush',
  'press','loosen','tighten','collar','thread']);

// No timers and no queue. A detent only arms again once the hand moves
// clear of it. A single event crossing several joints gets one voice.
export function ratchet(strike) {
  const contacts = new Map();
  let last = -Infinity, blocked = -1;
  function play(kind, index, now) {
    if (now-last < 54) return;
    last = now;
    strike(kind,index);
  }

  function travel(from,to,now) {
    if (from === to) return;
    const a = gapAtStroke(from), b = gapAtStroke(to);
    if (Math.abs(a-blocked) > .076) blocked = -1;
    for (const [id,gap] of contacts) {
      if (Math.abs(a-gap) > .055) contacts.delete(id);
    }
    const boundary = a < b ? Math.floor(b) : Math.ceil(b);
    const crossed = a < b ? boundary>a : boundary<a;
    if (crossed && boundary !== blocked) {
      blocked = boundary;
      play(b === 0 || b === 7 ? 'stop' : 'notch',boundary,now);
      return;
    }
    // Keep the actual seats audible when lowering the bed carefully.
    // At speed pass over the fine contacts, retaining the larger beats.
    if (Math.abs(b-a) >= .13) return;
    crossCues(from,to,(kind,index) => {
      if (!joints.has(kind) || contacts.has(kind+index)) return;
      contacts.set(kind+index,b);
      play(kind,index,now);
    });
  }
  return {
    travel,
    grip(now) { play('grip',0,now); },
    reset() { blocked = -1; contacts.clear(); },
  };
}

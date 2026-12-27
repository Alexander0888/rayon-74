// Horizontal travel is absolute by default. A finger lifted away from
// the track while still touching the screen acts like a fine adjustment
// on the thumb. Changing the gain alone can never change the position.
export function scalePointer(event, rect, gap) {
  const { clientX, clientY, pointerId: id } = event;
  const { left, width } = rect;
  const dx = clientX - left - gap/7*width;
  const thumb = Math.abs(dx) <= 9;
  let value = gap, previous = clientX, relative = false, divisor = 1;

  function move(x,y) {
    const distance = Math.max(0, Math.abs(y-clientY)-36);
    if (thumb && distance > 0) relative = true;
    if (relative) {
      divisor = 2 ** Math.min(6,distance/19);
      value += (x-previous)*7/(width*divisor);
    } else value = (x-left-(thumb ? dx : 0))*7/width;
    previous = x;
    value = Math.max(0, Math.min(7,value));
    return value;
  }
  return { id, move, get fine() { return divisor >= 2; } };
}

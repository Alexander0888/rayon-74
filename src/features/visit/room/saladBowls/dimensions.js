// Metres, Y up, front +Z. Nominal profile estimated from 26/185510,
// 27/185449 and 28/101120. The moulded rails nest INSIDE the recessed base.
export function bowlDimensions({ diameter = .186, bodyHeight = .050 } = {}) {
  if (![diameter, bodyHeight].every((n) => Number.isFinite(n) && n > 0)) {
    throw new RangeError('Expected positive bowl dimensions in metres');
  }
  const radial = diameter / 186, vertical = bodyHeight / 50;
  return Object.freeze({
    diameter, width: diameter, depth: diameter, bodyHeight,
    baseDiameter: 163 * radial, supportRadius: 80.6 * radial,
    footInner: 80 * radial, footOuter: 81.2 * radial,
    underside: 7.6 * vertical, floor: 8.4 * vertical,
    lidRise: 8.6 * vertical, lidHeight: 19.6 * vertical, lidBottom: 39 * vertical,
    seatInner: 79 * radial, seatOuter: 82.5 * radial,
    stackStep: 52 * vertical, height: 58.6 * vertical,
    scale: Object.freeze([radial * 1000, vertical * 1000, radial * 1000]),
  });
}

export const bowlSize = bowlDimensions();

export function stackHeight(count, size = bowlSize) {
  if (!Number.isInteger(count) || count < 1) throw new RangeError('Expected a positive stack count');
  return size.height + (count - 1) * size.stackStep;
}

// Conservative envelope. Leave the shaped rails, lid logo and curled rim free.
export function insideRadius(y, size = bowlSize) {
  const [sx, sy] = size.scale;
  return sx * (.08025 + .088 * Math.min(.043, y / sy));
}

export function lidClearance(size = bowlSize) {
  return .05045 * size.scale[1];
}

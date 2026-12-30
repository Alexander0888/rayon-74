// All distances are in metres in the island frame. Depth increases towards
// the kitchen. The storage limit is independent of the physical shelf depth.
export const caseProfile = {
  rear: .98, bumper: .088, fascia: .598, underside: 1.409, height: 1.565,
  diffuser: 1.339, glass: { front: -.078, back: -.068, top: .713 },
  grille: [-.034, .007], shelfThickness: .0335, priceRail: .034, nose: .0091,
};

export const wireRadius = .0025;
export const panelJoints = [.55, 1.80, 3.05, 4.30, 5.55];

// A standard bowl is Ø186. The squares and avocado trays use the same
// space. Both heights of carrot pot and small salads share a Ø120 lane.
export const formats = {
  large: { width: .192, pitch: .190 },
  small: { width: .124, pitch: .124 },
};

// 30 December: keep two complete bowls exposed on the deck, then
// about 70% and 90% of a pot. The roof covers the whole top shelf.
export const saladShelves = [
  { y: .555, lip: -.080, front: .010, left: .500, right: 1.875, back: .960, liner: .977,
    rows: { large: 3, small: 3 }, maxLarge: 2,
    frames: [[.250, .490], [1.882, 2.122]], runs: [[.020, .270], [.284, .534]] },
  { y: .741, lip: .391, front: .399, left: .575, right: 1.775, back: .969, liner: .977,
    rows: { large: 3, small: 4 }, maxLarge: 3,
    frames: [[.345, .560], [1.790, 2.030]], runs: [[.409, .684]] },
  { y: .969, lip: .492, front: .500, left: .575, right: 1.843, back: .890, liner: .906,
    rows: { large: 2, small: 3 }, maxLarge: 2,
    frames: [[.370, .560], [1.858, 2.098]], runs: [[.510, .765]] },
  { y: 1.179, lip: .617, front: .625, left: .575, right: 2.100, back: .904, liner: .921,
    rows: { large: 1, small: 2 }, maxLarge: 2,
    frames: [[.370, .560]], runs: [[.635, .866]] },
].map((level, index, levels) => {
  const above = levels[index + 1];
  const limit = above ? above.y - caseProfile.priceRail : caseProfile.diffuser;
  return {
    ...level, index, slope: 0, width: level.right - level.left,
    depth: level.back - level.front, clearance: limit - level.y,
    exposed: Math.max(0, (above ? above.lip - caseProfile.nose : caseProfile.fascia) - level.front),
    light: [above ? above.lip + .037 : caseProfile.fascia + .056, limit],
  };
});

// Keep the material shaders tied to the same lights as the physical shelf.
export function shelfValue(height, expression) {
  return saladShelves.reduceRight((next, level, i) => {
    const value = expression(level);
    return next ? '(' + height + ' < ' + (saladShelves[i+1].y - .010).toFixed(4) + ' ? ' + value + ' : ' + next + ')' : value;
  }, '');
}

// Wire centre lines, at the widest rim. 18:55:31 / 37 show both pairs.
export function sideBaskets({ frames, runs }) {
  return frames.flatMap(([left, right]) => runs.map(([front, end]) => ({ left, right, front, end })));
}

// The five heated trays tilt down towards the customer (local +Z).
// Heights refer to the front of each support, including the bottom deck.
export const heatedShelves = {
  frontHeights: [.28, .58, .91, 1.25, 1.585],
  slope: 4.5 * Math.PI / 180,
};

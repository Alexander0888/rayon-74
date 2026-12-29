// Metres from the left change of direction of the long plinth. u runs
// towards Desserts, depth into the case (opposite the label's local +Z).
export const caseProfile = {
  rear: .98, bumper: .088, fascia: .64, underside: 1.47, lightDrop: .012, height: 1.565,
  glass: { front: -.044, back: -.034, top: .713 },
  grille: [.004, .045], shelfThickness: .026, priceRail: .034,
};

// The six positions occupy one bay, not the whole run under "Salades".
// Keep the strips for side baskets separate from the clear rectangle.
export const saladBay = {
  left: .575, right: 1.775, back: .887,
  baskets: [[.305, .56], [1.79, 2.045]],
};

// 18:50:51 / 55 / 57 and the opposite return at 17:07:12. Most of the
// setback is at the first rail. The deck continues under all three shelves.
export const saladShelves = [
  { y: .555, lip: -.065, front: .052 },
  { y: .798, lip: .465, front: .492 },
  { y: 1.031, lip: .565, front: .592 },
  { y: 1.264, lip: .655, front: .682 },
].map((level, index, levels) => {
  const { left, right, back } = saladBay;
  const above = levels[index + 1];
  const limit = above ? above.y - caseProfile.priceRail : caseProfile.underside - caseProfile.lightDrop;
  return {
    ...level, left, right, back, slope: 0,
    width: right - left, depth: back - level.front, clearance: limit - level.y,
  };
});

// Keep the wire inside the mitred edge even where the shelf is only one
// bowl deep. The reserve on the left follows the slant of the joint.
export function sideBaskets({ front, back }) {
  const end = Math.min(front + .308, back - .010);
  const edge = end * Math.tan(Math.PI / 8);
  return saladBay.baskets.map(([l, right]) => ({
    left: Math.max(l, edge + .006), right, front, end,
  }));
}

// The five heated trays tilt down towards the customer (local +Z).
// Heights refer to the front of each support, including the bottom deck.
export const heatedShelves = {
  frontHeights: [.28, .58, .91, 1.25, 1.585],
  slope: 4.5 * Math.PI / 180,
};

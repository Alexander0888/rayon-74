// Metres from the left change of direction of the long plinth. u runs
// towards Desserts, depth into the case (opposite the label's local +Z).
export const caseProfile = {
  rear: .98, bumper: .088, fascia: .36, underside: 1.47, lightDrop: .012, height: 1.565,
  glass: { front: -.044, back: -.034, top: .713 },
  grille: [.004, .045], shelfThickness: .026, priceRail: .034,
};

// The six positions occupy one bay, not the whole run under "Salades".
// Keep the strips for side baskets separate from the clear rectangle.
export const saladBay = {
  left: .575, right: 1.775, back: .887,
  baskets: [[.305, .56], [1.79, 2.045]],
};

export const saladShelves = [
  { y: .555, lip: -.065, front: .052 },
  { y: .798, lip: .075, front: .107 },
  { y: 1.031, lip: .175, front: .207 },
  { y: 1.264, lip: .275, front: .307 },
].map((level, index, levels) => {
  const { left, right, back } = saladBay;
  const above = levels[index + 1];
  const limit = above ? above.y - caseProfile.priceRail : caseProfile.underside - caseProfile.lightDrop;
  return {
    ...level, left, right, back, slope: 0,
    width: right - left, depth: back - level.front, clearance: limit - level.y,
  };
});

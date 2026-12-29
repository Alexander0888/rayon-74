// Metres from the left change of direction of the long plinth. u runs
// towards Desserts, depth into the case (opposite the label's local +Z).
export const caseProfile = {
  rear: .98, bumper: .088, fascia: .64, underside: 1.47, lightDrop: .012, height: 1.565,
  glass: { front: -.044, back: -.034, top: .713 },
  grille: [.004, .045], shelfThickness: .026, priceRail: .034, liner: .907,
};

// Only the six positions on the deck. The next strip is for the black trays.
export const saladBay = { left: .50, right: 1.70, columns: 6 };
export const wireRadius = .0025;
export const panelJoints = [.55, 1.80, 3.05, 4.30, 5.55];

// 11:37:38: two stacks behind the square trays. A thinner liner inside
// this one bay gives them room without moving any of the projecting lips.
export const trayRecess = { left: panelJoints[0], right: panelJoints[1], liner: .967 };

// left/right delimit the mixed display between the wires. The last shelf
// runs past the panel joint, up to the next group of packages.
export const saladShelves = [
  { y: .555, lip: -.065, front: .052, left: saladBay.left, right: 1.875, back: .887,
    frames: [[.250, .490], [1.882, 2.122]], runs: [[.058, .308], [.322, .572]] },
  { y: .798, lip: .465, front: .492, left: .575, right: 1.695, back: .887,
    frames: [[.345, .560], [1.710, 1.950]], runs: [[.500, .775]] },
  { y: 1.031, lip: .565, front: .592, left: .575, right: 1.790, back: trayRecess.liner - .010,
    frames: [[.370, .560], [1.805, 2.045]], runs: [[.600, .855]] },
  { y: 1.264, lip: .655, front: .682, left: .575, right: 2.100, back: .887,
    frames: [[.370, .560]], runs: [[.690, .871]] },
].map((level, index, levels) => {
  const above = levels[index + 1];
  const limit = above ? above.y - caseProfile.priceRail : caseProfile.underside - caseProfile.lightDrop;
  return {
    ...level, slope: 0, width: level.right - level.left,
    depth: level.back - level.front, clearance: limit - level.y,
  };
});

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

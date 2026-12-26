// Looking at the cabinet from the aisle: coffee at the left, the stockroom
// at the right. The central six-door plinth spans ~6.25 tiles (11:16:11).
// Use three nominal 3.75 m runs. A change to the floor pitch must not stretch
// the doors or the merchandise. The guard stays at the original right limit.
export const bayWidth = 1.25;
export const run = 3 * bayWidth;
const width = 3 * run + 0.20;
export const dairy = {
  id: 'cremerie', x: -2.22 - width / 2, z: 0.55, width, depth: 1.06, height: 2.16,
};
export const bayX = (bay) => (bay - 4) * bayWidth;

// Shelf surface, front of deck. Bottom bin extends past the adjustable shelves.
export const back = -0.313;
export const levels = [1.686, 1.486, 1.251, 1.023, 0.795, 0.560, 0.290].map((y, i) => ({
  y, front: i === 6 ? 0.333 : 0.263,
}));

export function dairyViews(view) {
  const { x, z, id } = dairy;
  function shot(eye, target, fov, frameWidth) {
    const pose = view(x + eye[0], z + eye[2], eye[1],
      x + target[0], z + target[2], target[1], fov, id);
    return { ...pose, frameWidth };
  }
  return {
    cremerieReserve: shot([7.06, 1.57, 3.15], [4.82, 1.40, 0.16], 60, 4.16),
    cremerieAllee: shot([5.76, 1.54, 2.28], [2.03, 1.35, 0.18], 37, 3.51),
    cremerieRetour: shot([-6.11, 1.54, 1.94], [-2.85, 1.14, 0.15], 50, 4.1),
    cremerieBoissons: shot([-4.14, 1.50, 2.26], [-3.98, 1.08, 0.16], 57, 3.56),
    cafesFroids: shot([-5.08, 1.50, 1.015], [-5.23, 1.35, 0.237], 44, 0.78),
    laitsFrais: shot([-3.48, 0.72, 1.24], [-3.76, 0.57, 0.27], 42, 1.22),
    cremesEtBeurres: shot([-2.44, 1.23, 1.89], [-2.5, 1.06, 0.21], 58, 1.74),
    dessertsFrais: shot([-1.43, 1.35, 1.38], [-1.255, 1.18, 0.21], 55, 1.48),
    specialitesVegetales: shot([-0.02, 1.59, 1.075], [0.081, 1.5, 0.225], 43, 1.05),
    yogourtsGrecs: shot([1.52, 1.19, 1.04], [1.31, 1.087, 0.23], 41, 1.14),
    yogourtsLocaux: shot([2.25, 1.04, 0.98], [2.34, 1.01, 0.23], 44, 0.94),
    yogourtsFruits: shot([3.03, 1.75, 1.17], [2.86, 1.713, 0.23], 34, 0.86),
    cremerieYogourts: shot([4.86, 1.33, 2.18], [4.22, 1.11, 0.21], 56, 2.70),
    yogourtsDetail: shot([5.32, 1.27, 0.97], [5.16, 1.22, 0.23], 38, 0.79),
  };
}

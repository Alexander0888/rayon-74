// Dimensions are in metres in the 3.75 m case, measured from its centre.
// Three removable bays, a deep well and two high shelves over the tall bottles.
export const bayWidth = 1.25;
export const caseWidth = bayWidth * 3;
export const caseBack = -0.482;
export const capFront = -0.148;
export const capHeight = 1.56;
export const shelves = [
  { y: 0.578, z: 0.384, bays: 3 },
  { y: 0.832, z: 0.039, bays: 2 },
  { y: 1.049, z: -0.072, bays: 3 },
  { y: 1.256, z: -0.165, bays: 3 },
];

// Film artwork and the visible cut of the produce have separate atlas indices.
// The order follows the fronts of the photographed products, including repeats.
export const salads = {
  oak: [0, 0], mesclun: [1, 1], rocket: [2, 2], batavia: [3, 3], spinach: [4, 4], baby: [5, 5],
  mixed: [6, 6], fine: [7, 7], treviso: [8, 8], frisee: [9, 9], winter: [10, 10], hearts: [11, 11],
  iceberg: [12, 12], evasion: [13, 13], carrot: [14, 14], celery: [15, 15],
  bioRocket: [16, 16], bioIceberg: [17, 21], bioSpinach: [18, 17], bioBaby: [19, 18],
  bioRampon: [20, 19], bioMixed: [21, 20],
  beans: [22, 24], vegetables: [23, 25], julienne: [24, 26], stirFry: [25, 27],
};

export const well = ['oak', 'oak', 'mesclun', 'rocket', 'rocket', 'batavia',
  'batavia', 'spinach', 'spinach', 'baby', 'baby', 'baby'];
export const middle = ['mixed', 'mixed', 'fine', 'treviso', 'frisee', 'frisee',
  'winter', 'winter', 'hearts', 'iceberg', 'iceberg', 'iceberg'];
export const organic = ['bioRocket', 'bioBaby', 'bioSpinach', 'bioIceberg', 'bioIceberg', 'bioRocket'];
export const upper = ['vegetables', 'stirFry', 'bioMixed', 'bioMixed', 'bioRampon', 'bioRampon'];

export function saladLanes() {
  const lanes = [];
  function span(tier, start, end, products, count, step, tilt, height, thickness) {
    const pitch = (end - start) / products.length;
    for (const [i, product] of products.entries()) {
      lanes.push({
        tier, x: start + pitch * (i + 0.5), width: pitch - 0.004, height, thickness,
        divider: tier > 0 && product !== products[i - 1] ? start + i * pitch : null,
        step, count, tilt, product, sheet: salads[product][0], filling: salads[product][1],
      });
    }
  }
  const right = caseWidth / 2 - 0.017;
  const start = -bayWidth / 2 + 0.009;
  // Tilts from horizontal. Under the overhang the packets recline further.
  span(0, start, right, well, 6, 0.137, 1.024, 0.226, 0.103);
  span(1, start, right, middle, 3, 0.153, 0.744, 0.216, 0.094);
  span(2, 0.028, bayWidth / 2 - 0.004, ['celery', 'carrot', 'evasion'], 2, 0.193, 0.685, 0.221, 0.093);
  span(2, bayWidth / 2 + 0.004, right, organic, 2, 0.193, 0.696, 0.224, 0.094);
  span(3, 0.23, bayWidth / 2 - 0.004, ['beans', 'julienne'], 2, 0.129, 0.728, 0.202, 0.074);
  span(3, bayWidth / 2 + 0.004, right, upper, 2, 0.129, 0.728, 0.204, 0.078);
  return lanes;
}

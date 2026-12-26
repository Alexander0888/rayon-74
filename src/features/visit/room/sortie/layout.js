import { worldOffset } from '../../floorGeometry.js';
import { bakeryCounter, breadStand, cakeCounter } from '../../bakery/layout.js';

const diagonal = Math.PI / 4;
const across = -Math.PI / 2;

// The 11:12:49 and 11:13:12 views connect the end of the bread run to the
// travelators. All lengths here are estimates. The walls follow the bakery,
// the chamfer and the coffee terminal follow the existing oak threshold.
export function exitPlan({ turn, face, bakeryExtension, woodEdge, north }) {
  const run = cakeCounter.w + bakeryCounter.w + .24 + bakeryExtension + breadStand.w;
  const corner = { x: turn, z: face, yaw: diagonal };
  const end = worldOffset(corner, run, 0);
  const rack = { ...worldOffset(corner, run + .644, -.39), yaw: diagonal };
  const elbow = worldOffset(corner, run + 1.27, 0);
  const biscuits = { x: elbow.x + .65, z: elbow.z - .357, yaw: 0 };
  const pedestal = { x: elbow.x + 1.702, z: elbow.z - .252, yaw: 0 };
  const x = elbow.x + 7.02;
  const z = elbow.z + 2.61;
  const ramp = { x, z, yaw: across, width: 3.72, halfLane: .737, slope: .216, run: 12.2 };
  const left = z - ramp.width / 2, right = z + ramp.width / 2;
  const back = left - 2.944;
  const rear = { x: x - 2.174, z: back + 1.456, yaw: -diagonal };
  const island = { x: x - 3.98, z: z - 1.92, yaw: -diagonal };
  const barrel = { x: x - 3.337, z: right - .396, yaw: across };
  const post = { x: woodEdge + 1.53, z: z + 1.426 };
  const coffee = { x: woodEdge + .49, z: north + 1.96, yaw: across };
  const oak = { x: woodEdge, z: right + 3.12, bevel: 3.12, end: north + 8.404 };
  return { ramp, left, right, end, back, rear, island, barrel, rack, biscuits, pedestal, post, coffee, oak };
}

export function exitViews(plan, view) {
  const { ramp, rack, biscuits, island, barrel, oak, coffee, post } = plan.exit;
  function shot(pose, eye, target, fov, frameWidth, id, walk = [eye[0], eye[2]]) {
    const a = worldOffset(pose, eye[0], eye[2]);
    const b = worldOffset(pose, target[0], target[2]);
    const c = worldOffset(pose, ...walk);
    const args = [b.x, b.z, target[1], fov, id];
    return { ...view(a.x, a.z, eye[1], ...args), frameWidth, followYaw: !!id,
      start: view(c.x, c.z, 1.57, ...args).start };
  }
  const threshold = { ...oak, yaw: across };
  return {
    sortie: shot(ramp, [1.46, 1.643, ramp.x - post.x - .541], [.791, .986, .65], 67, 6.3),
    tapisRoulants: shot(ramp, [-.204, 1.571, 4.311], [0, 1.144, -.85], 64, 4.35),
    descente: shot(ramp, [.742, 1.58, .93], [.43, .27, -3.01], 52, 3.12),
    tonneau: shot(barrel, [-1.14, 1.45, 1.57], [0, .711, 0], 51, 1.47, 'sortie-tonneau'),
    entreeFnac: shot(threshold, [-1.254, 1.58, 2.28], [.946, 1.17, -1.08], 53, 4.88),
    librairie: shot(threshold, [-1.52, 1.61, .751], [-.69, .871, -1.96], 50, 2.926),
    coteManor: shot(threshold, [-.283, 1.59, -1.138], [4.17, 1.01, -.925], 51, 4.13),
    nespresso: shot(coffee, [.094, 1.56, 2.52], [0, 1.148, 0], 57.6, 1.71, 'nespresso'),
    borneCafe: shot(coffee, [1.54, 1.586, 2.061], [0, 1.175, -.255], 63, 2.105, 'nespresso'),
    ecranCafe: shot(coffee, [.048, 1.53, 1.18], [0, 1.065, .186], 45, 1.19, 'nespresso'),
    capsules: shot(coffee, [-.12, 1.015, .81], [-.05, .797, .214], 29, .69, 'nespresso', [0, 1.11]),
    finBoulangerie: shot(rack, [-.55, 1.715, 3.39], [.43, .94, .152], 48, 3.672, 'sortie-four'),
    viennoiseries: shot(rack, [-.111, 1.816, 1.988], [0, 1.053, .19], 55.8, 1.612, 'sortie-four'),
    croissants: shot(rack, [.235, 1.043, .951], [.089, .616, .093], 29, .84, 'sortie-four', [0, 1.33]),
    biscuits: shot(biscuits, [-.513, 1.507, 2.374], [.182, .993, .057], 49.5, 2.001, 'sortie-biscuits'),
    coffrets: shot(island, [-.432, 1.662, 3.08], [0, 1.106, -.859], 58, 3.771, 'sortie-cadeaux'),
  };
}

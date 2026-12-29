import { worldOffset } from '../../floorGeometry.js';
import { mushroomStand } from '../../salads/layout.js';

const quarter = Math.PI / 2;

// 28 December, photos 18:52:57–18:53:31. The rack backs onto the
// courgettes, the four baskets occupy the other half of the end cap.
// Offsets are measured from the inside corner of the two oak cheeks.
export const floorBaskets = [
  { id: 'gift-baskets', x: .337, z: .331, r: .292, h: .849, level: -.092, radius: .318, height: 1.06 },
  { id: 'pumpkin-baskets', x: .276, z: .926, r: .242, h: .624, level: -.091, radius: .267, height: .85 },
  { id: 'basket-morilles', x: .748, z: .758, r: .200, h: .561, level: -.053, radius: .214, height: .69 },
  { id: 'basket-bolets', x: .929, z: .274, r: .244, h: .659, level: -.054, radius: .260, height: .76 },
];

export function endCaps(market, end, vegetablesZ) {
  const mushrooms = { x: end + .022 + mushroomStand.d / 2, z: vegetablesZ, yaw: quarter };
  const baskets = Object.fromEntries(floorBaskets.map(({ id, x, z }) =>
    [id, { x: end + x, z: vegetablesZ + mushroomStand.w / 2 + z, yaw: 0 }]));
  // Long edge towards the fruit aisle. Angle the end towards the salads,
  // clearing the fixed herb column and scale (18:53:39 and 18:53:51).
  const gift = { x: market.x + 5.314, z: market.z - .273, yaw: quarter + .177, size: [.81, 1, .824] };
  return { mushrooms, baskets, gift };
}

// Keep the old URL keys for bookmarks. Each close-up follows the actual
// fixture, even if just one of the four baskets is rotated or moved.
export function basketViews(plan, view) {
  function shot(id, eye, aim, fov, frameWidth) {
    const { x, z } = plan.baskets[id];
    const [dx, y, dz] = eye, [tx, ty, tz] = aim;
    const args = [x + tx, z + tz, ty, fov, id];
    const pose = view(x + dx, z + dz, y, ...args);
    const step = view(plan.mushrooms.x + 1.154, plan.mushrooms.z + 1.906, 1.57, ...args);
    return { ...pose, frameWidth, followYaw: true, start: step.start };
  }
  return {
    courges: shot('pumpkin-baskets', [1.756, 1.621, 1.151], [.284, .553, -.264], 43, 1.891),
    champignonsSecs: shot('basket-morilles', [.694, 1.391, .081], [.068, .645, -.205], 42, 1.187),
    potimarrons: shot('pumpkin-baskets', [.314, 1.313, .65], [0, .65, -.025], 43, .747),
    butternut: shot('basket-bolets', [.452, 1.252, .412], [0, .654, 0], 42, .666),
    paniersDeChoux: shot('gift-baskets', [1.334, 1.98, 1.206], [.182, .709, .231], 43, 1.866),
    cimeDiRapa: shot('gift-baskets', [.553, 1.52, .621], [0, .861, 0], 39, .875),
  };
}

export function bakeryCartViews({ gift }, view) {
  function shot(eye, aim, fov, frameWidth, walkX = aim[0]) {
    const a = worldOffset(gift, eye[0], eye[2]);
    const b = worldOffset(gift, aim[0], aim[2]);
    const foot = worldOffset(gift, walkX, 1.11);
    const args = [b.x, b.z, aim[1], fov, 'gift-cart'];
    const pose = view(a.x, a.z, eye[1], ...args);
    return { ...pose, followYaw: true, frameWidth, start: view(foot.x, foot.z, 1.57, ...args).start };
  }
  return {
    gifts: shot([.119, 1.563, 2.10], [0, .878, 0], 51, 2.251),
    bocalCardons: shot([-.051, 1.986, 1.31], [-.028, 1.168, -.006], 48, 1.997),
    dosCardons: shot([-.361, 1.592, .472], [-.474, 1.343, -.254], 45, .645),
    galetteDesRois: shot([.078, 1.567, .566], [-.081, 1.132, .19], 37, .475),
    couronnesDesRois: shot([-.284, 1.642, .934], [-.535, 1.04, .185], 38, .739),
    painsDuFournil: shot([.661, 1.816, .906], [.482, 1.129, -.008], 45, .898),
    painsPaysans: shot([.563, 1.882, .093], [.494, 1.384, -.209], 37.5, .461),
    charretteCoteSalades: shot([1.819, 1.636, 1.542], [.133, .81, -.049], 55, 2.64, 1),
  };
}

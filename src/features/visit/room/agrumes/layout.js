import { rackCells } from '../../carrot/layout.js';
import { worldOffset } from '../../floorGeometry.js';

// Shopper order from the clementine end to the scale. Photos 17:56:27–54
// show the two rows separately. A net belongs to its own front crate.
const rear = [
  'navelBio', 'chocolat', 'navelFeuilles', 'grapefruit', 'navel', 'orangePremium',
  'tarocco', 'citronFeuilles', 'lime', 'citron', 'citronBio', 'bergamote',
];
const front = [
  'navelBio', 'chocolat', 'navelFeuilles', 'moro', 'navel', 'orangePremium',
  'tarocco', 'orangeFilet', 'limeFilet', 'citron', 'citronFilet', 'cedrat',
];
const stock = [...rear, ...front];
// Repeatable full piles with a low crown and clear edges. The three
// netted products use individual bag patterns instead.
const seeds = [
  4425943, 10413081, 5170881, 14903604, 3275367, 7749437,
  12460851, 6907137, 1561099, 3609810, 13446371, 8856867,
  13852950, 12118991, 15740106, 11053918, 9980335, 14298648,
  9338294, 201, 202, 9958762, 203, 2978424,
];

export const positions = rackCells(rear.length).map(({ id, x, z }, index) => {
  const type = stock[index];
  const slot = 'agrumes:' + id;
  return { id: slot, productId: type + '-' + slot, type, x, z, index,
    priced: index < rear.length || type !== rear[index - rear.length], seed: seeds[index] };
});

export function citrusViews(plan, view) {
  const [x, z, yaw] = plan.stands.citrus;
  function camera(eye, aim, fov, frameWidth, walk = [aim[0], 1.42]) {
    const offset = ([a, , b]) => worldOffset({ x, z, yaw }, a, b);
    const from = offset(eye), to = offset(aim);
    const step = worldOffset({ x, z, yaw }, ...walk);
    const args = [to.x, to.z, aim[1], fov, 'citrus'];
    const shot = view(from.x, from.z, eye[1], ...args);
    shot.start = view(step.x, step.z, 1.57, ...args).start;
    return { ...shot, frameWidth, followYaw: true };
  }
  return {
    agrumes: camera([-0.03, 2.32, 2.98], [0, 0.684, 0.055], 36, 5.76, [0, 2.08]),
    agrumesDepuisFnac: camera([-3.56, 1.71, 2.82], [-0.79, 0.73, 0.011], 45, 4.74, [-3.14, 2.01]),
    agrumesDepuisBalance: camera([3.154, 1.63, 1.929], [1.02, 0.686, 0.09], 48, 4.05, [2.67, 1.74]),
    oranges: camera([-1.102, 1.968, 1.775], [-1.013, 0.789, 0.053], 43, 3.339),
    orangesChocolat: camera([-1.79, 1.917, 0.605], [-1.792, 0.82, 0.039], 56, 1.35),
    navelFeuilles: camera([-1.552, 1.217, 0.623], [-1.412, 0.766, 0.331], 37, 0.469),
    pamplemoussesMoro: camera([-0.928, 1.97, 0.544], [-1.001, 0.83, 0.005], 55, 0.975),
    navelTarocco: camera([-0.251, 1.91, 0.805], [-0.21, 0.795, 0.065], 56, 1.36),
    citrons: camera([1.62, 1.921, 1.409], [1.389, 0.774, 0.046], 48.3, 2.46),
    citronsFeuilles: camera([0.491, 1.451, 0.091], [0.602, 0.985, -0.304], 41, 0.515),
    filetsOranges: camera([0.728, 1.244, 0.686], [0.617, 0.791, 0.42], 39, 0.475),
    limes: camera([0.944, 1.538, 0.077], [0.982, 0.99, -0.33], 43, 0.544),
    filetsLimes: camera([1.125, 1.189, 0.656], [1.016, 0.735, 0.354], 39, 0.461),
    citronsBio: camera([1.603, 1.629, 0.176], [1.612, 0.94, -0.284], 43, 0.904),
    filetsCitrons: camera([1.75, 1.233, 0.642], [1.801, 0.749, 0.412], 39, 0.47),
    bergamotesEtCedrats: camera([2.046, 1.967, 0.547], [2.088, 0.838, 0.009], 56, 0.98),
  };
}

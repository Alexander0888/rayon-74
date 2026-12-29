import { worldOffset } from '../../floorGeometry.js';

// The three wide views (18:51:44, :47 and 18:52:51) give 3.05–3.10 tiles
// to the outer tables, ~0.92 tile per module and a recessed middle pair.
// The two faces of the pine stack turn by ~26° around the cooler corner.
export const tables = [-.831, -.277, .277, .831];
export const wings = [-1, 1].map(side => {
  const yaw = -side * .222;
  const front = { x: side * .003, z: .117, yaw };
  return { ...worldOffset(front, side * .30, -.18), yaw, side };
});
export const bridge = { x: 0, z: -.031, yaw: 0 };
export const woodLevels = { base: .342, deck: .706, top: 1.070, board: .012 };
export const giftLevels = { foot: .024, middle: .198, low: .404, table: .774, top: 1.122 };

export function sushiCorner({ fruitEnd, appleFace, tile, sushi }) {
  const front = appleFace + 3.08 * tile;
  const wine = { id: 'wine-shelf', w: 2.212, d: .56, height: 1.46,
    x: fruitEnd - 1.2 * tile - 1.106, z: front + .28, yaw: Math.PI };
  const end = wine.x - wine.w / 2;
  const juice = { id: 'juice-shelf', w: 1.34, d: .526, height: 1.35,
    x: end - .762, z: front + 1.055, yaw: Math.PI + .64 };
  const cooler = { id: 'boissons', w: 2.16, d: 1.046, height: 1.565,
    x: end - .858, z: front + 1.70 + 1.08, yaw: -Math.PI / 2 };
  const baskets = [
    { id: 'sushi-baskets', w: .355, d: .536, height: .785, x: wine.x + 1.499, z: front + .307, yaw: Math.PI },
    { id: 'sushi-trolleys', w: .401, d: .571, height: .925, x: wine.x + 1.915, z: front + .291, yaw: Math.PI },
  ];
  // A fascia in front of the existing kiosk, and its return behind Boissons.
  // Keep both clear of the original Sushizen counter and its walk obstacle.
  const edge = fruitEnd + .406;
  const side = end - .036;
  const face = front + .59;
  const depth = sushi.z - 1.738 - face;
  const fascia = { id: 'sushi-fascia', x: (edge + side) / 2, z: face + depth / 2, yaw: Math.PI,
    w: edge - side, d: depth, height: 1.946 };
  const left = cooler.x + cooler.d / 2 + .002, right = sushi.x - 1.69;
  const start = front + 1.18, finish = cooler.z + cooler.w / 2;
  const partition = { id: 'sushi-return', x: (left + right) / 2, z: (start + finish) / 2,
    yaw: -Math.PI / 2, w: finish - start, d: right - left, height: 1.542 };
  return { wine, juice, cooler, baskets, fascia, partition };
}

export function sushiViews(plan, view) {
  const { wine, juice, sushiFixtures: { baskets, cooler } } = plan;
  function shot(stand, eye, focus, fov, frameWidth, step = [0, 1.09]) {
    const a = worldOffset(stand, eye[0], eye[2]);
    const b = worldOffset(stand, focus[0], focus[2]);
    const p = worldOffset(stand, ...step);
    const pose = view(a.x, a.z, eye[1], b.x, b.z, focus[1], fov, stand.id);
    return { ...pose, followYaw: true, frameWidth, start: {
      x: p.x, z: p.z, yaw: Math.atan2(p.x - b.x, p.z - b.z),
      pitch: Math.atan2(focus[1] - 1.57, Math.hypot(p.x - b.x, p.z - b.z)),
    } };
  }
  return {
    coinSushizen: shot(wine, [3.44, 1.78, 1.91], [.78, .91, -.13], 48, 5.12, [1.91, 1.25]),
    faceAuVerger: shot(wine, [1.88, 1.72, 1.69], [-.27, .97, .18], 79, 6.05, [1.33, 1.42]),
    paniersClients: shot(baskets[0], [-.02, 1.45, 1.21], [-.21, .585, .04], 51, 1.18),
    vinsEtChocolats: shot(wine, [.17, 1.16, 1.79], [0, .79, -.016], 63, 2.67),
    coffretsDessus: shot(wine, [1.456, 2.29, 1.07], [.12, .746, -.03], 62, 2.50, [.96, 1.28]),
    champagnes: shot(wine, [-.88, 1.46, 1.17], [-.555, 1.083, -.064], 40, 1.22, [-.57, 1.1]),
    truffes: shot(wine, [.40, 1.31, .85], [.128, 1.037, .006], 47, .964),
    vinsDoux: shot(wine, [1.16, .87, 1.15], [.83, .72, .009], 43, .846, [.83, 1.05]),
    jusLocaux: shot(juice, [-.13, 1.37, 1.835], [0, .776, .055], 54, 1.60, [0, 1.34]),
    jusDessus: shot(juice, [-.064, 2.16, .503], [.004, 1.03, 0], 38, 1.45),
    nectarsAbricots: shot(juice, [.125, 1.336, .654], [0, 1.195, .02], 34, .717),
    nectarsPoires: shot(juice, [-.085, .94, .635], [0, .852, .034], 36, .621),
    jusDePommes: shot(juice, [.595, 1.104, .682], [.451, .838, .059], 34, .442, [.34, 1.22]),
    cartonsDeJus: shot(juice, [-.45, .662, .856], [-.292, .48, .047], 36, .81),
    vitrineBoissons: shot(cooler, [-.746, 1.552, 2.55], [0, .83, .186], 52, 2.83, [0, 1.502]),
    boissonsFraiches: shot(cooler, [-.55, 1.24, 1.235], [.03, .981, .284], 44, 1.20, [-.3, 1.28]),
    angleDesJus: shot(juice, [1.145, 1.866, 1.836], [.142, .91, -.15], 54, 3.40, [.78, 1.53]),
  };
}

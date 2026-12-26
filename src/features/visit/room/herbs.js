import { herbStand } from '../groceries/layout.js';

// Snapshot of the public “Noel” plan applied on 24 December 2026.
// Read left to right, from the top of the steel plate towards the customer.
export const noelHerbs = [
  'laurier laurier thym thym thym-citron basilic-thai',
  'mix-herbes-grill romarin estragon estragon sauge origan',
  'menthe menthe menthe basilic basilic basilic',
  'ciboulette ciboulette ciboulette ciboulette ciboulette ciboulette',
  'aneth aneth aneth aneth aneth aneth',
  'persil-plat persil-plat persil-plat persil-plat persil-plat persil-plat',
  'persil-frise persil-frise persil-frise persil-frise persil-frise persil-frise',
  'coriandre coriandre coriandre coriandre coriandre coriandre',
].flatMap((row) => row.split(' '));

export function herbViews({ x, z }, view) {
  function shot([dx, y, dz], [tx, ty, tz], fov, frameWidth) {
    const aim = [x + tx, z + tz, ty, fov, herbStand.id];
    return {
      ...view(x + dx, z + dz, y, ...aim), frameWidth, followYaw: true,
      start: view(x + tx, z + 1.09, 1.57, ...aim).start,
    };
  }
  return {
    herbes: shot([0, 2.307, 1.164], [0, .948, .047], 47.2, 1.635),
    coteHerbes: shot([-1.026, 1.599, 1.318], [-.053, .917, .056], 47, 1.791),
    herbesBalance: shot([.846, 1.617, 1.328], [.044, .908, .073], 49, 1.775),
    persils: shot([-.202, 1.271, .748], [-.104, .878, .321], 31.8, .339),
    aneth: shot([-.159, 1.444, .429], [-.091, .996, .022], 31, .295),
    coriandre: shot([.251, 1.074, .876], [.19, .8, .461], 30.2, .351),
    basilics: shot([.073, 1.499, .154], [.005, 1.104, -.194], 31, .412),
    aromates: shot([-.357, 1.555, .009], [-.285, 1.153, -.409], 35, .558),
    thymCitron: shot([.305, 1.603, -.094], [.321, 1.157, -.404], 36, .473),
  };
}

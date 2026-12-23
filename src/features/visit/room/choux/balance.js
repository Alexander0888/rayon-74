import { Model, plane, rounded, tubes } from '../../model.js';
import { batch, print } from './surfaces.js';

export function cabbageScale(m, stock) {
  const root = new Model(), paint = batch(stock);
  root.box(m.frame, [0, 0.038, 0], [0.348, 0.075, 0.336]);
  root.box(m.charcoal, [0, 0.451, 0], [0.362, 0.818, 0.354]);
  root.box(m.frame, [0, 0.868, 0], [0.381, 0.039, 0.366]);
  const tray = root.child([0, 0.897, 0.036]);
  tray.put(rounded, m.steel, [0, 0, 0], [0.391, 0.022, 0.322]);
  for (const s of [-1, 1]) {
    tray.box(m.satin, [s * 0.193, 0.023, 0], [0.006, 0.047, 0.319], [0, 0, -0.17 * s]);
    tray.box(m.satin, [0, 0.023, s * 0.159], [0.387, 0.047, 0.006], [s * 0.17, 0, 0]);
    tray.rod(m.steel, [s * 0.197, 0.046, -0.161], [s * 0.197, 0.046, 0.161], 0.004);
    tray.rod(m.steel, [-0.197, 0.046, s * 0.163], [0.197, 0.046, s * 0.163], 0.004);
  }
  root.box(m.dark, [0, 1.059, -0.164], [0.058, 0.389, 0.045]);
  const panel = root.child([-0.049, 1.202, -0.144], [-0.124, 0, 0]);
  panel.put(rounded, m.frame, [0, 0, 0], [0.375, 0.248, 0.046]);
  paint.goods(panel, plane, print.scale, [0, 0, 0.0234], [0.348, 0.217, 1]);
  const printer = root.child([0.193, 1.144, -0.126]);
  printer.put(rounded, m.frame, [0, 0, 0], [0.105, 0.249, 0.132]);
  printer.box(m.dark, [0, 0.041, 0.065], [0.097, 0.166, 0.023]);
  paint.goods(printer, plane, print.ticket, [0, 0.045, 0.077], [0.072, 0.119, 1]);
  printer.box(m.satin, [0, -0.061, 0.067], [0.081, 0.021, 0.008]);
  printer.box(m.dark, [0, -0.06, 0.072], [0.07, 0.007, 0.002]);
  printer.box(m.pack, [0.033, 0.125, 0.03], [0.005, 0.002, 0.006], undefined, 0xa1ed74);
  root.put(tubes([[[0.157, 0.057, -0.136], [0.192, 0.018, -0.128], [0.208, 0.01, -0.145],
    [0.223, 0.009, -0.198], [0.219, 0.013, -0.211]]], 0.004), m.dark, [0, 0, 0]);
  paint.finish();
  return root;
}

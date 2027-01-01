import * as THREE from 'three';
import { Model, box, cylinder, randomSource, printFace } from '../../model.js';
import { atlasBatch } from '../fourM/surface.js';
import { bridge, giftLevels, tables, wings, woodLevels } from './layout.js';
import { riser, riserDepth, riserWidth } from './stock.js';
import { tile } from './shapes.js';

const gusset = new THREE.ExtrudeGeometry(new THREE.Shape([
  new THREE.Vector2(0, 0), new THREE.Vector2(.029, 0), new THREE.Vector2(0, .029),
]), { depth: 1, bevelEnabled: false });
const vertical = [0, 0, Math.PI / 2];
const across = [0, Math.PI / 2, 0];

export function juiceRack(m) {
  const model = new Model();
  const planks = atlasBatch();
  const random = randomSource(185218);
  const { base, deck, top, board } = woodLevels;
  function slat(group, pos, size, orient) {
    const index = Math.floor(random() * 6);
    const tint = [0xfff0e4, 0xfff8ee, 0xfff7e9, 0xf4dfcb][Math.floor(random() * 4)];
    planks.put(group, box, m.pine, index, pos, size, orient, tint);
  }
  function nail(group, x, y, z, r = .0023) {
    group.put(cylinder, m.nail, [x, y, z], [r, .001, r], [Math.PI / 2, 0, 0]);
  }
  function crate(placement, y0, y1, depth) {
    const c = model.child([placement.x, y0, placement.z], [0, placement.yaw, 0]);
    const h = y1 - y0, step = depth / 3;
    for (const side of [-1, 1]) {
      for (let j = -1; j <= 1; j++) {
        const z = j * (step + .003);
        slat(c, [0, side < 0 ? board / 2 : h - board / 2, z], [.6, board, step - .006]);
        slat(c, [side * .294, h / 2, z], [h - 2 * board, board, step - .006], j === 0 ? vertical : [0, 0, -Math.PI / 2]);
      }
      for (const t of [-1, 1]) {
        const corner = c.child([side * .288, t < 0 ? board : h - board, 0], [0, 0, t < 0 ? 0 : Math.PI]);
        const brace = corner.child([0, 0, -(depth - board) / 2 + .006], [0, side === t ? 0 : Math.PI, 0]);
        brace.put(gusset, m.edge, [0, 0, side === t ? 0 : board - depth], [1, 1, depth - board]);
        nail(c, side * .294, t < 0 ? .026 : h - .026, depth / 2);
      }
    }
    for (let j = 0; j < 4; j++) {
      const rise = (h - 2 * board) / 4;
      slat(c, [0, board + (j + .5) * rise, (board - depth) / 2], [.508, rise - .014, board]);
    }
    for (const side of [-1, 1]) slat(c, [side * .271, h / 2, (board - depth) / 2], [h - 2 * board, .034, board], vertical);
  }
  for (const wing of wings) {
    const foot = model.child([wing.x, 0, wing.z], [0, wing.yaw, 0]);
    const h = base + .005;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const y = -.005 + h * (i + .5) / 4;
        const width = h / 4 - .014;
        slat(foot, [0, y, s * .161], [.572, width, .014], i % 2 ? [0, 0, Math.PI] : undefined);
        slat(foot, [s * .293, y, 0], [.336, width, .014], across);
      }
      for (const t of [-1, 1]) {
        slat(foot, [s * .277, h / 2 - .005, t * .174], [h, .041, .012], vertical);
      }
      for (const y of [.027, .124, .219, .309]) nail(foot, s * .279, y, .1802);
    }
    nail(foot, .218, .3, .1682, .0094);
    crate(wing, base, deck, .36);
  }
  crate(bridge, deck, top, .306);
  planks.finish();
  function localTag(x, y, z, id) {
    const tag = model.child([x, y, z]);
    tag.box(m.black, [0, .063, 0], [.158, .126, .004]);
    tag.put(tile(id), m.print, [0, .063, printFace(.004)], [.155, .123, 1]);
    tag.box(m.black, [0, .003, -.0045], [.154, .006, .005]);
  }
  localTag(-.139, top, .119, 4);
  localTag(-.169, deck + board, .122, 5);
  const price = model.child([wings[0].x, 0, wings[0].z], [0, wings[0].yaw, 0]);
  price.box(m.black, [.063, base + .074, .177], [.146, .124, .004]);
  price.put(tile(6), m.print, [.063, base + .074, .177 + printFace(.004)], [.144, .122, 1]);
  return model;
}

export function giftRack(m) {
  const rack = new Model();
  const { foot, middle, low, table, top } = giftLevels;
  tables.forEach((x, i) => {
    const outer = i === 0 || i === 3;
    const y = outer ? low : table;
    const w = .548, d = outer ? .55 : .398, z = outer ? 0 : -.076;
    const unit = rack.child([x, 0, z]);
    unit.box(m.black, [0, y - .017, 0], [w - .004, .013, d - .004]);
    unit.box(m.ivory, [0, y - .00525, 0], [w, .0105, d]);
    for (const s of [-1, 1]) {
      unit.box(m.black, [s * (w / 2 - .012), .005, 0], [.02, .020, d - .004]);
      unit.box(m.black, [0, .005, s * (d / 2 - .012)], [w - .044, .020, .020]);
      for (const t of [-1, 1]) {
        const post = y - .0235 - .015;
        unit.box(m.black, [s * (w / 2 - .012), .015 + post / 2, t * (d / 2 - .012)], [.02, post, .02]);
      }
    }
    if (outer) {
      unit.box(m.black, [0, (foot + .015) / 2, 0], [w - .047, foot - .015, d - .004]);
      if (i === 3) unit.box(m.black, [0, middle - .003, 0], [w - .044, .006, d - .012]);
    } else {
      unit.box(m.trim, [-.121, y - .012, d / 2 + .009], [.079, .003, .024]);
      unit.put(tile(39), m.print, [-.121, y - .0104, d / 2 + .009], [.076, .024, 1], [-Math.PI / 2, 0, 0]);
    }
    const tier = riser(i);
    const up = rack.child([tier.x, y, tier.z]);
    const height = (outer ? table : top) - y;
    up.box(m.ivory, [0, height - .005, 0], [riserWidth, .01, riserDepth]);
    const post = height - .01;
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        up.box(m.black, [s * .181, post / 2, t * .182], [.012, post, .012]);
      }
      up.box(m.black, [s * .181, .005, 0], [.012, .01, .352]);
    }
  });
  return rack;
}

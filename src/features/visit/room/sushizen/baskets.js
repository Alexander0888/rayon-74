import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Model, box, cylinder, tubes, printFace } from '../../model.js';
import { tile } from './shapes.js';

// The small hand baskets sit on a steel dolly. The tall tapered stack has
// integrated wheels. Side panels are open, including the handholds in the lip.
export function basketStack(tall) {
  return tall
    ? { w: .395, d: .563, r: .074, h: .426, taper: .046, step: .054, count: 9, y: .047 }
    : { w: .323, d: .486, r: .049, h: .237, taper: .028, step: .041, count: 12, y: .063 };
}

function roundPath(path, w, d, r, x = 0, y = 0) {
  const l = x - w / 2, b = y - d / 2, t = b + d, a = l + w;
  path.moveTo(l + r, b);
  path.lineTo(a - r, b); path.absarc(a - r, b + r, r, -Math.PI / 2, 0);
  path.lineTo(a, t - r); path.absarc(a - r, t - r, r, 0, Math.PI / 2);
  path.lineTo(l + r, t); path.absarc(l + r, t - r, r, Math.PI / 2, Math.PI);
  path.lineTo(l, b + r); path.absarc(l + r, b + r, r, Math.PI, 1.5 * Math.PI);
  return path;
}

function walls({ w, d, r, taper, h }, tall) {
  const panels = [];
  for (let i = 0; i < 4; i++) {
    const width = (i % 2 ? d : w) - r * 2;
    const z = (i % 2 ? w : d) / 2 - .011;
    const face = new THREE.Shape();
    face.moveTo(-width / 2, 0); face.lineTo(width / 2, 0);
    face.lineTo(width / 2, h); face.lineTo(-width / 2, h);
    const rows = tall ? 3 : 2, cols = i % 2 ? (tall ? 10 : 12) : (tall ? 6 : 8);
    const dh = (h - (tall ? .123 : .067)) / rows;
    for (let j = 0; j < rows; j++) for (let k = 0; k < cols; k++) {
      const x = ((k + .5) / cols - .5) * (width - .023);
      const y = .02 + dh * (j + .5);
      face.holes.push(roundPath(new THREE.Path(), tall ? .017 : .013, dh - .018, .005, x, y));
    }
    if (tall) {
      const n = i % 2 ? 5 : 3;
      for (let k = 0; k < n; k++) {
        const x = (k + .5 - n / 2) * .072;
        face.holes.push(roundPath(new THREE.Path(), .054, .024, .011, x, h - .064));
      }
    }
    const surface = new THREE.ShapeGeometry(face, 1);
    const pos = surface.attributes.position;
    for (let j = 0; j < pos.count; j++) pos.setZ(j, z - taper * (1 - pos.getY(j) / h));
    surface.computeVertexNormals();
    panels.push(surface.rotateY(i * Math.PI / 2));
    const corner = new THREE.CylinderGeometry(r - .011, r - .011 - taper, h, 5, 1, true, i * Math.PI / 2, Math.PI / 2);
    panels.push(corner.translate((i < 2 ? 1 : -1) * (w / 2 - r), h / 2, (i === 0 || i === 3 ? 1 : -1) * (d / 2 - r)));
  }
  return mergeGeometries(panels);
}

function basketFloor({ w, d, r, taper }) {
  const floor = roundPath(new THREE.Shape(), w - 2 * (taper + .011), d - 2 * (taper + .011), r - taper - .011);
  for (let i = -4; i <= 4; i++) for (let j = -6; j <= 6; j++) {
    floor.holes.push(roundPath(new THREE.Path(), .017, .018, .003, i * .024, j * .027));
  }
  return new THREE.ShapeGeometry(floor, 1).rotateX(-Math.PI / 2);
}

// One instance per rim. The two folded handles and clips are fitted before
// instancing, not redrawn separately for each basket in the pile.
function rimAssembly(cfg) {
  const parts = [
    lip(cfg, 0, .014, .013).translate(0, -.012, 0),
    lip(cfg, .003, .009, .011).translate(0, -.032, 0),
  ];
  const grip = handles(cfg).translate(0, .0074, 0).toNonIndexed();
  grip.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(grip.attributes.position.count * 2), 2));
  parts.push(grip);
  for (const s of [-1, 1]) {
    parts.push(box.toNonIndexed().scale(.014, .021, .032).translate(s * (cfg.w / 2 - .007), .0005, 0));
  }
  return mergeGeometries(parts);
}

function lip({ w, d, r }, inset, width, depth) {
  const shape = roundPath(new THREE.Shape(), w - 2 * inset, d - 2 * inset, r - inset);
  const q = inset + width;
  shape.holes.push(roundPath(new THREE.Path(), w - 2 * q, d - 2 * q, Math.max(.004, r - q)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 }).rotateX(-Math.PI / 2);
}

function handles({ w, d, r }) {
  const x = w / 2 - .007, z = d / 2 - .007;
  const paths = [];
  for (const side of [-1, 1]) {
    const points = [];
    for (const s of [-1, 1]) {
      const curve = [[s * x, 0, side * .008], [s * x, 0, side * (z - r)]];
      for (let i = 1; i <= 5; i++) {
        const a = i * Math.PI / 10;
        curve.push([s * (x - r + .007 + (r - .007) * Math.cos(a)), 0, side * (z - r + .007 + (r - .007) * Math.sin(a))]);
      }
      points.push(...(s === 1 ? curve.reverse() : curve));
    }
    paths.push(points);
  }
  return tubes(paths, .0064, 7);
}

function castors(model, m, cfg, tall) {
  const { y, w, d, h, step, count } = cfg;
  const x = w / 2 - (tall ? .09 : .014), z = d / 2 - (tall ? .115 : .014);
  const r = tall ? .022 : .021;
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const mount = model.child([s * x, -.005, t * z], [0, t * s * .12, 0]);
    mount.put(cylinder, m.plastic, [0, r, 0], [r, .022, r], [0, 0, Math.PI / 2]);
    mount.put(cylinder, m.trim, [0, r, 0], [.008, .029, .008], [0, 0, Math.PI / 2]);
    for (const a of [-1, 1]) mount.box(tall ? m.plastic : m.trim, [a * .013, (r + y) / 2, 0], [.004, y - r + .011, .022]);
  }
  if (tall) return;
  model.put(lip({ w: .345, d: .508, r: .029 }, 0, .015, .01), m.trim, [0, y - .01, 0]);
  for (const s of [-1, 1]) {
    model.box(m.trim, [s * .086, y - .005, 0], [.019, .01, d - .015]);
    const top = y + h + (count - 1) * step + .015;
    const depth = d / 2 + .014;
    model.rod(m.trim, [s * .171, y - .006, -depth], [s * .171, top, -depth], .005);
    model.rod(m.trim, [s * .171, y - .006, -depth], [s * .171, y - .004, .197], .005);
  }
  model.rod(m.trim, [-.171, y + h + (count - 1) * step + .015, -.257], [.171, y + h + (count - 1) * step + .015, -.257], .006);
}

export function baskets(m, tall) {
  const cfg = basketStack(tall);
  const { d, h, count, step } = cfg;
  const model = new Model();
  const shell = walls(cfg, tall), rim = rimAssembly(cfg), floor = basketFloor(cfg);
  castors(model, m, cfg, tall);
  for (let i = 0; i < count; i++) {
    const item = model.child([0, cfg.y + i * step, 0]);
    item.put(shell, m.perforated, [0, 0, 0]);
    // Only the two ends of the nested stack expose the perforated bottom.
    if (!i || i === count - 1) item.put(floor, m.perforated, [0, .001, 0]);
    item.put(rim, m.plastic, [0, h, 0], undefined, undefined, i === count - 1 ? 0xffffff : 0xd4d4d4);
    if (i > 0) for (const s of [-1, 1]) {
      const x = s * (cfg.w / 2 - .007);
      const rise = step - .021;
      item.box(m.plastic, [x, h - .010 - rise / 2, 0], [.013, rise, .029]);
    }
    if (!tall) {
      item.box(m.plastic, [0, h - .019, d / 2 - .002], [.264, .032, .005]);
      if (i === 0 || i >= count - 3) item.put(tile(i === count - 3 ? 38 : 37), m.print, [0, h - .019, d / 2 - .002 + printFace(.005)], [.221, .029, 1]);
    }
  }
  return model;
}

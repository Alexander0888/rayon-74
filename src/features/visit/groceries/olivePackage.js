import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tau } from '../model.js';

// All distances in this file are fractions of the corresponding box dimension.
// A row of the section is [radius, height, optical thickness of the rolled edge].
const sections = {
  tray: { power: 2.57, foot: 0.80, shoulder: 0.765, lid: 0.219 },
  pot: { power: 2.39, foot: 0.627, shoulder: 0.852, lid: 0.139 },
  cup: { power: 2, foot: 0.68, shoulder: 0.767, lid: 0.215 },
  jar: { power: 2, foot: 0.856, shoulder: 0.716, lid: 0.256 },
};

function section(shape) {
  const { foot, shoulder: h, lid } = sections[shape];
  return [
    [0, .019, .15], [foot - .048, .019, .2], [foot - .027, .003, .66], [foot, .003, .94],
    [foot + .03, .065, .35], [.946, h - .036, 0], [.95, h, .32],
    [.988, h + .013, .7], [.997, h + lid * .19, 1], [.993, h + lid * .31, .86],
    [.965, h + lid * .34, .52], [.97, h + lid * .54, .62], [.961, h + lid * .84, .15],
    [.936, .983, .67], [.913, .995, .91], [.873, .995, .22],
    [.849, .956, .64], [.799, .956, .45], [.778, .976, .18], [0, .976, 0],
  ];
}

function mesh(points, uv, indices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Same cross section for the cup and the paper strip that follows its outline.
export function wallRadius(shape, y) {
  const { foot, shoulder } = sections[shape];
  return THREE.MathUtils.lerp(foot + .03, .946, THREE.MathUtils.clamp((y - .065) / (shoulder - .101), 0, 1));
}

// Compress only the last fraction of the soft skin at the tapered wall.
// The small inset also clears the chords of the polygonal plastic shell.
export function confine(point, { shape, width, height, depth }) {
  const { power } = sections[shape];
  point.y = THREE.MathUtils.clamp(point.y, height * .038, height * .946);
  const r = (Math.abs(2 * point.x / width) ** power + Math.abs(2 * point.z / depth) ** power) ** (1 / power);
  const edge = wallRadius(shape, point.y / height) - .01;
  if (r > edge) {
    point.x *= edge / r;
    point.z *= edge / r;
  }
}

export function packageBody(shape) {
  return revolve(shape, section(shape), 60, [0, 3, 6, 9, 14, 18, 19]);
}

export function marinade(shape) {
  const { foot } = sections[shape];
  return revolve(shape, [[0, .026, 0], [foot - .028, .026, .07], [foot + .018, .048, .23],
    [foot + .027, .123, .32], [foot - .018, .103, .67], [0, .098, 1]], 40, [0, 1, 3, 5]);
}

function revolve(shape, profile, steps, distantRows) {
  const { power } = sections[shape];
  const points = [], uv = [], indices = [];
  for (const [j, [radius, height, edge]] of profile.entries()) {
    for (let i = 0; i < steps; i++) {
      const x = Math.sin(tau * i / steps), z = Math.cos(tau * i / steps);
      const r = .5 * radius / (Math.abs(x) ** power + Math.abs(z) ** power) ** (1 / power);
      points.push(r * x, height, r * z);
      uv.push(radius, edge);
      if (j === 0) continue;
      const a = (j - 1) * steps + i, b = (j - 1) * steps + (i + 1) % steps;
      if (j > 1) indices.push(a, b, b + steps);
      if (j < profile.length - 1) indices.push(a, b + steps, a + steps);
    }
  }
  const result = mesh(points, uv, indices);
  function subset(rows, stride) {
    const list = [];
    for (let k = 1; k < rows.length; k++) {
      for (let i = 0; i < steps; i += stride) {
        const a = rows[k - 1] * steps, b = rows[k] * steps;
        const next = (i + stride) % steps;
        if (k > 1) list.push(a + i, a + next, b + next);
        if (k < rows.length - 1) list.push(a + i, b + next, b + i);
      }
    }
    return new Uint16Array(list);
  }
  // On the shelf keep the lip and omit the submillimetre grooves.
  result.userData.medium = subset(profile.map((_, i) => i), 2);
  result.userData.distant = subset(distantRows, steps / 20);
  return result;
}

const printing = {
  tray: [[24, 8, 336, 574], [90, 596, 204, 196]],
  cup: [[8, 8, 368, 368], [70, 396, 244, 384]],
  pot: [[8, 8, 368, 368], [83, 393, 218, 399]],
  jar: [[8, 8, 368, 368], [8, 436, 368, 155]],
};

// Only ink and foil are in the atlas. The windows expose the actual contents.
// Each patch runs left to right, from the back of the lid down the front.
function patch(tile, rect, rows, columns, point) {
  const [x, y, w, h] = rect;
  const points = [], uv = [], indices = [];
  for (const [j, row] of rows.entries()) {
    for (let i = 0; i <= columns; i++) {
      const [a, b, c, u, v] = point(row, i / columns);
      points.push(a, b, c);
      uv.push((tile % 6 + (x + w * u) / 384) / 6, 1 - (Math.floor(tile / 6) + (y + h * v) / 800) / 3);
      if (i && j) {
        const d = (columns + 1) * j + i, start = d - columns - 2;
        indices.push(start, d - 1, d, start, d, start + 1);
      }
    }
  }
  return mesh(points, uv, indices);
}

function roundPrint(tile, shape) {
  const [rx, rz] = shape === 'pot' ? [.394, .353] : shape === 'cup' ? [.353, .365] : [.32, .247];
  return patch(tile, printing[shape][0], [0, 1], 48, (r, t) => {
    const a = tau * t;
    const x = r * Math.sin(a), z = r * Math.cos(a);
    return [rx * x, .98, rz * z, .5 + .5 * x, .5 + .5 * z];
  });
}

function trayPrint(tile, round, half) {
  const k = round ? 1.915 : 1.525;
  const rows = [[0, 1]];
  if (round) {
    for (let i = -9; i <= 9; i++) {
      const t = i / 9;
      rows.push([.523 + .218 * t, k * Math.sqrt(1 - (.218 * t / .255) ** 2)]);
    }
  } else {
    rows.push([.27, 1], [.27, k], [.681, k], [.681, 1]);
  }
  rows.push([1, 1]);
  return patch(tile, printing.tray[0], rows, 4, ([v, span], u) => {
    const x = (2 * u - 1) * span;
    return [half * x, .998, (v - .5) * .94, .5 + .5 * x / k, v];
  });
}

function ribbon({ tile, shape }, half, back = false) {
  const { power, shoulder, lid } = sections[shape];
  const tray = shape === 'tray';
  const end = tray ? .257 : shape === 'pot' ? .296 : .195;
  const lip = tray ? .207 : .166;
  const rows = [
    [1.00, tray ? .939 : .659, 0], [1.00, .956, .035],
    [.971, .976, lip * .44], [shoulder + .328 * lid, 1, lip * .79],
    [shoulder + .066 * lid, 1, lip], [shoulder - .06, .96, lip + .087],
    [end, wallRadius(shape, end) + .01, 1],
  ];
  // The seal on a tray goes all the way round. Maxi and BIO have just a tab.
  if (!tray) rows.splice(1, 0, [.998, .936, lip * .18]);
  if (back) rows.reverse();
  return patch(tile, printing[shape][1], rows, 8, ([y, r, v], t) => {
    const x = half * (2 * t - 1);
    const z = .5 * (r ** power - Math.abs(2 * x) ** power) ** (1 / power);
    return [x, y, back ? -z : z, back ? .032 : t, back ? .072 : v];
  });
}

function jarBand(tile) {
  return patch(tile, printing.jar[1], [.704, .165], 24, (y, u) => {
    const angle = 2.63 * (u - .5), r = .5 * wallRadius('jar', y) + .003;
    return [Math.sin(angle) * r, y, Math.cos(angle) * r, u, (.704 - y) / .539];
  });
}

function openingTab() {
  // The small "Agitez avant ouverture" seal is printed under the top rim.
  return patch(0, [8, 608, 74, 168], [0, 1], 1, (v, u) => {
    const x = (u - .5) * .168, z = (v - .5) * .089;
    return [-.308 + .707 * (x + z), .949, -.291 + .707 * (z - x), 1 - v, u];
  });
}

export function packageLabel(spec) {
  const { shape, tile, medallion, clearLid } = spec;
  const parts = [];
  if (shape === 'tray') {
    const half = .134;
    parts.push(trayPrint(tile, medallion, half), ribbon(spec, half), ribbon(spec, half, true));
  } else {
    if (!clearLid) parts.push(roundPrint(tile, shape));
    parts.push(shape === 'jar' ? jarBand(tile) : ribbon(spec, shape === 'cup' ? .112 : .132));
  }
  if (shape === 'tray' || shape === 'pot') parts.push(openingTab());
  return mergeGeometries(parts);
}

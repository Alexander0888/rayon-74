import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { plane, tau } from '../model.js';
import { paintedTexture } from '../texture.js';

const { lerp, smoothstep } = THREE.MathUtils;
const around = 64;
const along = 40;
const gussets = [[16, 20], [44, 48]];
const panelCuts = [0, ...gussets.flat(), around];
const neckZ = -0.074;
const printBottom = 0.075;

// The gussets narrow into the sealed heel and the gathered neck.
function bagAngle(u, v, phase) {
  const edge = 1.24 + 0.08 * Math.sin(9 * v + phase);
  const width = 0.13 + 0.33 * Math.sin(Math.PI * v) ** 0.8;
  const left = -edge + 0.09 * Math.sin(v * 13 + phase);
  const right = edge + 0.08 * Math.cos(v * 11 + phase);
  const angles = [-Math.PI, left - width / 2, left + width / 2,
    right - width / 2, right + width / 2, Math.PI];
  const col = u * around;
  const section = panelCuts.findIndex((cut, index) => index > 0 && col <= cut) - 1;
  return lerp(angles[section], angles[section + 1],
    (col - panelCuts[section]) / (panelCuts[section + 1] - panelCuts[section]));
}

function bell(x) {
  return Math.exp(-x * x);
}

function bagShape(seed) {
  const random = randomFrom(seed);
  const phase = random() * tau;
  const sway = (random() - 0.5) * 0.025;
  const neckX = (random() - 0.5) * 0.028;
  const neckY = 0.053 + (random() - 0.5) * 0.012;
  const turn = (random() - 0.5) * 1.9;
  const tailLean = (random() - 0.5) * 0.045;
  const folds = Array.from({ length: 12 }, (_, index) => ({
    angle: index * tau / 12 + (random() - 0.5) * 0.37,
    sweep: (random() - 0.5) * 2.8,
    center: 0.16 + random() * 0.65,
    length: 0.10 + random() * 0.26,
    sharpness: 9 + random() * 8,
    height: 0.0023 + random() * 0.0052,
  }));

  function body(u, v) {
    const angle = bagAngle(u, v, phase), sx = Math.sin(angle), sy = Math.cos(angle);
    const heel = smoothstep(v, 0, 0.16);
    const shoulder = smoothstep(v, 0.58, 1);
    const filled = heel * (1 - shoulder);
    const bulge = Math.sin(Math.PI * v) ** 0.76;
    const round = (Math.abs(sx) ** 3 + Math.abs(sy) ** 3) ** (-1 / 3);
    const halfWidth = lerp(0.043, 0.0052, shoulder) + 0.039 * filled;
    const halfHeight = 0.0018 + 0.049 * bulge * (1 - 0.51 * shoulder) + 0.0027 * shoulder;
    const tension = 0.0021 * (Math.sin(angle * 9 + 5 * v + phase) + 0.46 * Math.cos(angle * 17 - 8 * v))
      * (0.42 + shoulder + (1 - heel) * 0.65);
    let crease = tension + 0.0045 * filled * Math.sin(angle * 3 + 7 * v + phase);
    for (const fold of folds) {
      const path = fold.angle + fold.sweep * (v - fold.center) + 0.06 * Math.sin(v * 19 + phase);
      const offset = Math.sin((angle - path) / 2) * 2 * fold.sharpness;
      crease += (bell(offset) - 0.71 * bell((offset - 1.2) * 0.75))
        * bell((v - fold.center) / fold.length) * fold.height * filled;
    }
    const centerY = lerp(0.030 + 0.021 * bulge, neckY, shoulder);
    const crush = (1 - heel) * (0.004 * Math.sin(angle * 3 + phase) + 0.0028 * Math.sin(angle * 7 + phase));
    return [
      sx * (halfWidth * round + crease) + sway * bulge + neckX * shoulder,
      centerY + sy * (halfHeight * round + crease * lerp(0.28, 1, heel)) + crush * sx,
      lerp(0.079, neckZ, v) + 0.006 * sx * (1 - heel) - 0.004 * sy * filled,
    ];
  }

  function tail(u, v) {
    const angle = tau * (u - 0.5);
    const twist = angle + turn * v;
    const fan = Math.sin(v * 1.7);
    const pleat = Math.sin(angle * 7 - v * 5 + phase) + 0.54 * Math.cos(angle * 11 + v * 4);
    return [
      neckX + tailLean * v + Math.sin(twist) * (0.005 + 0.014 * fan + 0.0018 * pleat),
      neckY + 0.019 * v + Math.cos(twist) * (0.004 + 0.0018 * fan + 0.002 * pleat),
      neckZ - (0.036 + 0.006 * Math.sin(phase)) * v + 0.006 * v ** 4 * pleat,
    ];
  }

  function clip(u, v) {
    const a = tau * (u - 0.5);
    const tab = bell(Math.sin((a - phase) / 2) * 6);
    const lip = Math.sin(Math.PI * v) * 0.0006;
    return [neckX + Math.sin(a) * (0.0074 + lip + 0.004 * tab),
      neckY + Math.cos(a) * (0.0064 + lip + 0.003 * tab),
      neckZ + (0.5 - v) * (0.007 + 0.003 * tab)];
  }

  return { body, tail, clip };
}

function separateFilm(geometry, columns, isClear) {
  const print = [], clear = [];
  const { array } = geometry.index;
  for (let i = 0; i < array.length; i += 6) {
    const cell = i / 6;
    const indices = isClear(cell % columns, Math.floor(cell / columns)) ? clear : print;
    indices.push(...array.subarray(i, i + 6));
  }
  const transparent = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) transparent.setAttribute(name, attribute);
  geometry.setIndex(print);
  transparent.setIndex(clear);
  return [geometry, transparent];
}

function remapUV(geometry, u0, u1, v0, v1) {
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, lerp(u0, u1, uv.getX(i)), lerp(v0, v1, uv.getY(i)));
}

function makeBag(seed) {
  const shape = bagShape(seed);
  const bag = surface(along, around, shape.body);
  // The atlas strip below the heel is reserved for the red clip.
  remapUV(bag, 0, 1, printBottom, 1);
  const [print, sides] = separateFilm(bag, around, (col, row) => row >= 6 && row < 34
    && gussets.some(([start, end]) => col >= start && col < end));
  const heel = surface(1, around, (u, v) => {
    const [x, y, z] = shape.body(u, 0);
    return [x * v, lerp(0.03, y, v), lerp(0.078, z, v)];
  });
  remapUV(heel, 0, 1, printBottom + 0.003, printBottom);
  const fan = surface(12, 24, shape.tail);
  remapUV(fan, 0.02, 0.23, 0.90, 0.99);
  const [twist, hem] = separateFilm(fan, 24, (col, row) => row >= 9 + Math.round(Math.cos(col * tau / 24)));
  const tie = surface(5, 24, shape.clip);
  remapUV(tie, 0.057, 0.100, 0.031, 0.057);

  const printed = mergeGeometries([print, heel, twist, tie]);
  printed.name = 'Swiss Diva · sachet imprimé et attache';
  const clear = mergeGeometries([sides, hem]);
  clear.name = 'Swiss Diva · soufflets et film transparent';
  return { printed, clear };
}

function chicory() {
  const paper = new THREE.Color(0xfff7d5), rib = new THREE.Color(0xfffbed);
  const tip = new THREE.Color(0xe9d16d), base = new THREE.Color(0xc3a96a);
  const color = new THREE.Color();
  const leaves = [];
  // Each blade wraps around the long axis and overlaps the blade behind it.
  for (let i = 0; i < 7; i++) {
    const yaw = i * 2.39996;
    const blade = surface(9, 5, (u, v) => {
      const side = 2 * u - 1;
      const envelope = 0.04 + Math.sin(v * Math.PI) ** 0.67 * (0.86 + 0.26 * v);
      const angle = yaw - side * envelope * (1.06 + 0.11 * Math.sin(i * 3));
      const length = 0.097 + 0.015 * Math.sin(i * 1.4);
      const radius = 0.0038 + 0.0176 * envelope * (1 + 0.07 * Math.cos(i * 2.1))
        + 0.0012 * envelope * Math.cos(v * 23 + side * 5);
      return [Math.sin(angle) * radius, Math.cos(angle) * radius, length * (v - 0.53)];
    });
    const { uv } = blade.attributes;
    const colors = new Float32Array(uv.count * 3);
    for (let j = 0; j < uv.count; j++) {
      const side = Math.abs(2 * uv.getX(j) - 1), v = uv.getY(j);
      const edge = smoothstep(side, 0.65, 1);
      const center = bell(side * (12 + v * 11));
      const veins = bell(Math.sin(v * 25 - side * 4.8) * 5) * (1 - edge) * 0.16;
      color.copy(paper).lerp(base, 0.71 * (1 - smoothstep(v, 0.02, 0.32)))
        .lerp(tip, smoothstep(v, 0.53, 0.97) * (0.58 + edge * 0.35))
        .lerp(rib, center * 0.48 + veins)
        .multiplyScalar(0.89 + 0.08 * Math.cos(i * 2) + 0.07 * Math.sin(v * 55 + side * 4));
      color.toArray(colors, j * 3);
    }
    blade.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    leaves.push(blade);
  }
  const geometry = mergeGeometries(leaves);
  geometry.name = 'Swiss Diva · endives sous film';
  return geometry;
}

function materials(m) {
  // The print uses a cleaned crop from the reference and redrawn packaging marks.
  const map = m.textures['salad-swiss-diva-print'];
  const normalMap = m.textures['salad-swiss-diva-folds'];
  normalMap.colorSpace = THREE.NoColorSpace;
  const print = m.material({ map, normalMap, normalScale: new THREE.Vector2(0.68, 0.68), roughness: 0.42,
    clearcoat: 0.77, clearcoatRoughness: 0.18, clearcoatNormalMap: normalMap,
    clearcoatNormalScale: new THREE.Vector2(0.78, 0.78), envMapIntensity: 0.85 }, true);
  const clear = m.material({ color: 0xdfd2ed, normalMap, normalScale: new THREE.Vector2(0.39, 0.39), roughness: 0.26,
    clearcoat: 0.92, clearcoatRoughness: 0.15, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, forceSinglePass: true }, true);
  clear.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float grazing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      float specular = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
      diffuseColor.a = 0.12 + 0.39 * pow(grazing, 3.0) + min(0.32, specular * 0.68);
      #include <opaque_fragment>
    `);
  };
  const leaf = m.material({ vertexColors: true, roughness: 0.60, side: THREE.DoubleSide });
  const contact = paintedTexture(64, 64, (ctx) => {
    const shade = ctx.createRadialGradient(32, 32, 5, 32, 32, 32);
    shade.addColorStop(0, '#130f1766');
    shade.addColorStop(0.65, '#130f1736');
    shade.addColorStop(1, '#130f1700');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 64, 64);
  });
  m.textures['salad-swiss-diva-contact'] = contact;
  return { print, clear, leaf, shadow: m.material({ map: contact, transparent: true, depthWrite: false }) };
}

export function fillSwissDivaCrate(model, m, random) {
  const film = materials(m);
  const bags = [makeBag(4793), makeBag(7911), makeBag(6379)];
  const head = chicory(), transform = new THREE.Object3D(), point = new THREE.Vector3();
  const rows = [-0.151, 0.015, 0.179];
  for (const [row, z] of rows.entries()) for (let col = 0; col < 2; col++) {
    const bag = bags[(row + 2 * col) % bags.length];
    const x = (col - 0.5) * 0.163 + (random() - 0.5) * 0.008;
    const depth = z + (random() - 0.5) * 0.013;
    const yaw = (random() - 0.5) * 0.40 + (col - 0.5) * 0.12;
    const pitch = (random() - 0.5) * 0.12, roll = (random() - 0.5) * 0.17;
    const rotation = [pitch, yaw, roll, 'YXZ'];
    const scale = [0.895 + random() * 0.08, 0.92 + random() * 0.15, 0.92 + random() * 0.085];
    transform.rotation.set(...rotation);
    transform.scale.set(...scale);
    transform.updateMatrix();
    const { position } = bag.printed.attributes;
    let foot = Infinity;
    for (let i = 0; i < position.count; i++) {
      foot = Math.min(foot, point.fromBufferAttribute(position, i).applyMatrix4(transform.matrix).y);
    }
    // The lowest fold rests on the crate floor (top at 26.5 mm).
    const pack = model.child([x, 0.027 - foot, depth], rotation, scale);
    model.put(plane, film.shadow, [x, 0.0271, depth + 0.002],
      [0.158 * scale[0], 0.148 * scale[2], 1], [-Math.PI / 2, yaw, 0, 'YXZ']);
    pack.put(bag.printed, film.print, [0, 0, 0]);
    pack.put(bag.clear, film.clear, [0, 0, 0]);
    for (const [index, offset] of [-0.047, 0, 0.047].entries()) {
      const size = 0.90 + random() * 0.15;
      const z = (index === 1 ? 0.010 : 0.015) + (random() - 0.5) * 0.010;
      const pitch = (random() - 0.5) * 0.19;
      const yaw = Math.sign(offset) * 0.34 + (random() - 0.5) * 0.20;
      pack.put(head, film.leaf, [offset, 0.043 + (index % 2) * 0.012, z],
        [size * 0.88, size * 0.78, size * 0.77], [pitch, yaw, random() * tau]);
    }
  }
}

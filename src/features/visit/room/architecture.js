import * as THREE from 'three';
import { Model, cylinder, randomSource } from '../model.js';
import { createVisitFloor, makeColumn } from '../surroundings.js';
import { exitPanel } from './kit.js';
import { room } from './plan.js';
import { dairy, run } from './cremerie/layout.js';

function floorLighting(shader) {
  const { left, right, back, front } = room.bounds;
  const { ramp } = room.exit;
  shader.uniforms.opening = { value: new THREE.Vector3(ramp.x + .42, ramp.z, ramp.width / 2) };
  shader.uniforms.extent = { value: new THREE.Vector4(left, back, right, front) };
  shader.uniforms.pitch = { value: room.tile };
  shader.uniforms.counterFace = { value: room.face };
  shader.uniforms.counterEnds = { value: new THREE.Vector2(room.pivot, room.turn) };
  shader.uniforms.dairyRun = { value: new THREE.Vector3(dairy.x, dairy.z + 0.4, 1.5 * run) };
  shader.uniforms.gridOrigin = { value: new THREE.Vector2(room.gridOrigin.x, room.gridOrigin.z) };
  shader.vertexShader = 'varying vec2 tilePos;\n' + shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    tilePos = (modelMatrix * vec4(transformed, 1.0)).xz;
  `);
  shader.fragmentShader = `
    varying vec2 tilePos;
    uniform vec4 extent;
    uniform vec3 opening;
    uniform float pitch;
    uniform float counterFace;
    uniform vec2 counterEnds;
    uniform vec3 dairyRun;
    uniform vec2 gridOrigin;
  ` + shader.fragmentShader.replace('#include <map_fragment>', `
    #include <map_fragment>
    // The floor continues beyond the walking bounds. Leave the sloping belts open.
    if (tilePos.x > opening.x && abs(tilePos.y - opening.y) < opening.z && cameraPosition.y < ${(room.ceiling - .06).toFixed(3)}) discard;
    // Falloff below the black lighting tracks and the cold reflection of the shelf strips.
    vec2 bay = cos((tilePos + vec2(0.28, 0.48)) * vec2(2.618, 3.49)) * (1.0 - smoothstep(3.5, 10.0, cameraPosition.y));
    vec2 sampleTile = (tilePos - gridOrigin) / pitch;
    vec2 cell = floor(sampleTile);
    float tone = fract(sin(dot(cell, vec2(12.9898,78.233))) * 43758.5453);
    float nearFloor = 1.0 - smoothstep(3.5, 9.0, cameraPosition.y);
    vec2 uv = abs(fract(sampleTile + 0.5) - 0.5);
    vec2 pixel = clamp(fwidth(sampleTile), vec2(0.0002), vec2(1.0));
    vec2 seam = (1.0 - smoothstep(vec2(0.0011), vec2(0.0026) + pixel * 0.51, uv)) * clamp(0.006 / pixel, 0.0, 1.0);
    diffuseColor.rgb *= (0.64 + 0.17 * tone - 0.15 * nearFloor + bay.x * 0.12 + 0.092 * bay.y + 0.072 * bay.x * bay.y) *
      (1.0 - 0.85 * max(seam.x, seam.y));
    vec2 nearBar = vec2(tilePos.x - clamp(tilePos.x, counterEnds.x, counterEnds.y), tilePos.y - counterFace - 0.36);
    float chilledAisle = exp(-dot(nearBar,nearBar) * .115) * nearFloor;
    diffuseColor.rgb *= mix(vec3(1.0),vec3(.73,.652,.527),chilledAisle);
    diffuseColor.rgb += vec3(0.146,0.147,0.136) * exp(-dot(nearBar,nearBar) * 5.8);
    diffuseColor.rgb *= 1.0 - .51 * exp(-43.0 * dot(nearBar + vec2(0,.31),nearBar + vec2(0,.31)));
    // The lower strip catches on the floor just in front of the dairy plinth.
    vec2 dairy = tilePos - dairyRun.xy;
    float spill = 1.0 - smoothstep(dairyRun.z - 0.12, dairyRun.z + 0.32, abs(dairy.x));
    float glint = 1.0 - smoothstep(0.0, 0.014 + fwidth(dairy.y), abs(dairy.y - 0.108));
    diffuseColor.rgb += spill * (vec3(0.10,0.125,0.16) * exp(-4.2 * dairy.y * dairy.y)
      + glint * vec3(0.17,0.14,0.095) * nearFloor);
    vec2 spot = tilePos + vec2(0.28,0.48);
    float beam = 0.5 + 0.5 * cos(2.618 * spot.x + 0.11 * spot.y);
    beam *= 0.5 + 0.5 * cos(3.49 * spot.y - 0.14 * spot.x);
    diffuseColor.rgb += vec3(0.16,0.093,0.041) * beam * beam * nearFloor;
  `).replace('#include <fog_fragment>', `
    #include <fog_fragment>
    vec2 outside = max(max(extent.xy - tilePos, tilePos - extent.zw), vec2(0.0));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(0.0, 3.8, length(outside)));
  `);
}

export function roomFloor(m) {
  const { center, bounds, tile } = room;
  m.stone.roughness = 0.47;
  m.stone.onBeforeCompile = floorLighting;
  return createVisitFloor(m.stone, { ...center, tile, width: bounds.right - bounds.left + 9, depth: bounds.front - bounds.back + 9 });
}

function serviceDoor(group, m, place) {
  const w = room.doorway, h = 2.16, frame = 0.062, depth = 0.91, top = room.ceiling;
  // Leave 1 mm inside the boundary so rounding both half-spans of the
  // extended wall cannot put its footprint outside the floor.
  const left = room.bounds.left + 0.001;
  for (const [id, a, b] of [['cream-wall', left, -w], ['door-wall', 0, room.pivot + 1.09]]) {
    const wall = new Model();
    wall.box(m.charcoal, [0, top / 2, 0], [b - a, top, 0.18]);
    wall.box(m.frame, [0, 0.063, 0.093], [b - a, 0.126, 0.016]);
    place(id, wall, { x: (b + a) / 2, z: -0.09 }, b - a, 0.18, top, { fixed: true });
  }
  const side = new Model();
  side.box(m.charcoal, [0, top / 2, 0], [1.06, top, 1.33]);
  side.box(m.frame, [-0.54, 0.062, 0], [0.023, 0.124, 1.33]);
  place('juice-wall', side, { x: room.pivot + 0.53, z: 0.666 }, 1.06, 1.33, top, { fixed: true });
  const portal = new Model();
  portal.box(m.charcoal, [-w / 2, (top + h) / 2, -0.09], [w, top - h, 0.18]);
  for (const edge of [-w, 0]) {
    const s = edge === 0 ? 1 : -1;
    portal.box(m.satin, [edge + s * frame / 2, h / 2, 0.008], [frame, h, 0.034]);
    portal.box(m.steel, [edge + s * frame / 2, 0.164, 0.029], [frame + 0.015, 0.328, 0.023]);
    const jamb = new Model();
    const length = depth - 0.19;
    jamb.box(m.satin, [0, h / 2, 0], [0.025, h, length]);
    jamb.box(m.plain, [0, h / 2, 0.276], [0.03, h, 0.22], undefined, 0x686b5f);
    place(s < 0 ? 'reserve-left' : 'reserve-right', jamb,
      { x: edge + s * 0.016, z: -depth + length / 2 }, 0.03, length, h, { fixed: true });
  }
  portal.box(m.satin, [-w / 2, h, 0.011], [w + 2 * frame, frame, 0.034]);
  portal.box(m.frame, [-w / 2, h, -depth / 2], [w, 0.032, depth]);
  portal.box(m.steel, [-w / 2, 0.003, 0], [w, 0.008, 0.044]);
  portal.box(m.plain, [-w / 2, 0, -depth / 2], [w, 0.008, depth], undefined, 0x716e63);
  portal.box(m.tile, [-w - 0.2, 1.39, 0.02], [0.076, 0.077, 0.023]);
  portal.box(m.frame, [0.018, 1.086, 0.045], [0.055, 0.123, 0.056]);
  exitPanel(portal, m, -w * 0.88, 2.59, 0.083);
  const door = new Model();
  for (const side of [-1, 1]) {
    const x = side * w / 4;
    door.box(m.frame, [x, h / 2, 0], [w / 2 - 0.009, h, 0.066]);
    door.box(m.plain, [x, h / 2, 0.036], [w / 2 - 0.03, h - 0.08, 0.013], undefined, 0x17191c);
    door.box(m.dark, [x, 0.086, 0.046], [w / 2 - 0.044, 0.151, 0.012]);
  }
  place('reserve', door, { x: -w / 2, z: -depth }, w, 0.1, h, { fixed: true });
  group.add(portal.finish('Seuil et issue de secours', false));
}

function ceiling(m) {
  const { bounds, center, ceiling: h } = room;
  const rig = new Model();
  const span = bounds.right - bounds.left + 3;
  const run = bounds.front - bounds.back + 3;
  rig.box(m.frame, [center.x, h + 0.055, center.z], [span, 0.072, run]);
  const random = randomSource(2212), extension = randomSource(221226);
  const originalStart = Math.floor(room.fishWall / 0.6) - 2;
  const panels = [0xe3dbce, 0xe5e3db, 0xf9eee6, 0xd7d5ca, 0xebe3db];
  for (let i = Math.floor(bounds.left / 0.6) - 2; i <= Math.ceil(bounds.right / 0.6) + 1; i++) {
    for (let j = Math.floor(bounds.back / 1.2) - 1; j <= Math.ceil(bounds.front / 1.2); j++) {
      rig.box(m.roof, [(i + 0.5) * 0.6, h + 0.01, (j + 0.5) * 1.2], [0.597, 0.021, 1.194],
        undefined, panels[Math.floor((i < originalStart ? extension() : random()) * panels.length)]);
    }
  }
  // Keep the established spot angles when extending the grid over the dairy aisle.
  for (let i = Math.ceil((bounds.left + 0.28) / 2.4); i <= 8; i++) {
    const angle = i < -3 ? extension : random;
    const x = i * 2.4 - 0.28;
    rig.box(m.frame, [x, h - 0.021, center.z], [0.052, 0.044, run]);
    for (let j = -2; j < 12; j++) {
      const z = j * 1.8 - 0.48;
      const bracket = rig.child([x, h - 0.03, z]);
      bracket.box(m.frame, [0, -0.032, 0], [0.058, 0.075, 0.121]);
      const spot = bracket.child([0, -0.102, 0], [0.19 + angle() * 0.47, angle() * 6.28, 0]);
      spot.put(cylinder, m.frame, [0, -0.043, 0], [0.056, 0.139, 0.056]);
      spot.put(cylinder, m.led, [0, -0.114, 0], [0.045, 0.005, 0.045]);
      if (j % 3 === 0) {
        bracket.put(cylinder, m.dark, [0.83, 0.021, -0.035], [0.078, 0.025, 0.078]);
        bracket.put(cylinder, m.steel, [0.83, 0.004, -0.035], [0.042, 0.011, 0.042]);
      }
    }
  }
  for (const z of [1.17, 5.97, 10.77, 15.57, 20.37]) {
    rig.box(m.satin, [center.x, h - 0.015, z], [span, 0.048, 0.046]);
    rig.box(m.led, [center.x, h - 0.041, z], [span, 0.009, 0.014]);
  }
  const x = room.lane;
  for (const z of [room.face + 1.8, room.appleFace + 1.74]) {
    rig.rod(m.steel, [x, 2.842, z], [x, h, z], 0.01);
    exitPanel(rig, m, x, 2.75, z, z < room.north ? 0 : Math.PI);
  }
  return rig.finish('Plafond à cassettes et rails d’éclairage', false);
}

function kitchen(m, place) {
  const { face, pivot, turn, ceiling: h } = room;
  const back = new Model();
  const width = turn - pivot - 1.09;
  back.box(m.satin, [0, h / 2, -0.50], [width, h, 0.12], undefined, 0x504a46);
  for (let i = 0; i < 36; i++) for (let j = 0; j < 17; j++) {
    const x = width * ((i + 0.5) / 36 - 0.5), y = (j + 0.5) * 0.2;
    const shade = Math.min(1, 0.42 + 0.09 * x) * 0.54 + 0.43 - Math.max(0, y - 2.2) * 0.155;
    const tint = 0x010101 * Math.round(shade * 255);
    back.box(m.tile, [x, y, -0.43], [width / 36 - 0.0035, 0.197, 0.03], undefined, tint);
  }
  for (const x of [-4.324, -3.474, -1.363]) {
    const unit = back.child([x, 0, 0]);
    unit.box(m.satin, [0, 1.026, 0], [0.846, 2.052, 0.797], undefined, 0x575960);
    unit.box(m.steel, [0, 0.925, 0.405], [0.832, 1.558, 0.037], undefined, 0x6f7377);
    unit.box(m.frame, [0, 1.733, 0.417], [0.839, 0.049, 0.04]);
    unit.box(m.steel, [0, 1.907, 0.41], [0.837, 0.297, 0.06], undefined, 0x88939e);
    unit.box(m.frame, [0, 1.89, 0.444], [0.139, 0.197, 0.006]);
    unit.box(m.satin, [0, 1.893, 0.449], [0.074, 0.033, 0.002]);
    for (let i = 0; i < 4; i++) unit.box(m.steel, [i * 0.024 - 0.036, 1.833, 0.449], [0.013, 0.018, 0.002]);
    unit.box(m.satin, [0.278, 1.614, 0.448], [0.187, 0.033, 0.05]);
  }
  const uv = back.child([-3.96, 2.478, -0.348]);
  uv.box(m.steel, [0, 0, 0], [0.721, 0.332, 0.117]);
  uv.box(m.frame, [0, 0, 0.061], [0.681, 0.251, 0.009]);
  for (const y of [-0.083, 0.083]) uv.rod(m.cyan, [-0.32, y, 0.084], [0.32, y, 0.084], 0.018);
  for (let i = 0; i < 14; i++) uv.box(m.satin, [i * 0.048 - 0.31, 0, 0.105], [0.003, 0.266, 0.007]);
  const sink = back.child([-2.421, 0, -0.207]);
  sink.box(m.steel, [0, 1.038, 0.18], [1.242, 0.158, 0.681]);
  sink.box(m.satin, [-0.211, 1.775, 0], [0.276, 0.44, 0.215]);
  sink.box(m.frame, [0.246, 1.637, 0], [0.29, 0.649, 0.281]);
  sink.box(m.tile, [0.246, 1.62, 0.14], [0.149, 0.103, 0.03]);
  for (const x of [-0.337, -0.195]) sink.rod(m.satin, [x, 1.087, 0.083], [x, 1.616, 0.083], 0.021);
  sink.rod(m.satin, [-0.337, 1.483, 0.067], [-0.337, 1.483, 0.434], 0.019);
  for (const x of [0.101, 1.59, 3.25]) {
    back.box(m.satin, [x, 1, -0.017], [1.38, 2, 0.78], undefined, 0x8f8989);
    for (let j = 0; j < 4; j++) {
      const y = 0.48 + j * 0.409;
      back.box(m.frame, [x, y, 0.389], [1.24, 0.345, 0.036]);
      back.box(m.steel, [x, y + 0.11, 0.445], [1.01, 0.031, 0.045]);
      back.box(m.dark, [x, y - 0.05, 0.414], [0.99, 0.145, 0.027]);
    }
  }
  place('laboratoire', back, { x: turn - width / 2, z: 0.459 }, width, 0.914, h, { fixed: true });
  // Close the corner between the straight tiled wall and the angled bakery return.
  const corner = new Model();
  corner.box(m.satin, [0, h / 2, 0], [0.494, h, 0.218]);
  for (let j = 0; j < 9; j++) {
    corner.box(m.tile, [0, (j + 0.5) * 0.37, 0.113], [0.492, 0.365, 0.027]);
  }
  place('kitchen-corner', corner, { x: turn + 0.249, z: -0.118, yaw: Math.PI / 4 },
    0.483, 0.21, h, { fixed: true });
  const bench = new Model();
  bench.box(m.steel, [0, 0.49, 0], [width - 0.03, 0.982, 0.661]);
  bench.box(m.satin, [0, 1.002, 0], [width, 0.055, 0.726]);
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * width / 12;
    bench.box(m.frame, [x, 0.553, 0.331], [width / 12 - 0.012, 0.773, 0.012]);
    bench.box(m.steel, [x, 0.553, 0.341], [width / 12 - 0.03, 0.757, 0.017]);
    bench.box(m.dark, [x, 0.869, 0.357], [width / 12 - 0.069, 0.043, 0.02]);
  }
  place('laboratoire-plan', bench, { x: turn - width / 2, z: 1.30 }, width, 0.728, 1.04, { fixed: true });
  const soffit = new Model();
  const full = turn - pivot;
  const hoodZ = face - 1.68;
  const hoodX = pivot + 3.62;
  const top = 2.83;
  soffit.box(m.satin, [hoodX + 3.105, 2.474, hoodZ], [6.21, 0.39, 1.74], undefined, 0x716860);
  for (let i = 0; i < 4; i++) {
    soffit.box(m.steel, [hoodX + 0.51 + i * 0.79, 2.86, hoodZ - 0.17], [0.71, 0.71, 1.12]);
  }
  soffit.box(m.charcoal, [pivot + full / 2, top, face - 0.57], [full, 0.59, 0.56]);
  soffit.box(m.charcoal, [pivot + 0.13, top, (face - 0.6) / 2], [0.41, 0.59, face - 0.53]);
  soffit.box(m.frame, [pivot + full / 2, top - 0.29, face - 0.282], [full, 0.029, 0.02]);
  soffit.box(m.led, [pivot + full / 2, top - 0.298, face - 0.39], [full - 0.08, 0.014, 0.022]);
  for (let i = 0; i < 14; i++) {
    const x = hoodX + 0.231 + i * 0.398;
    soffit.box(m.frame, [x, 2.269, hoodZ + 0.023], [0.367, 0.016, 1.527]);
    for (const z of [0.561, 0.839, 1.117, 1.395]) {
      soffit.box(m.steel, [x, 2.258, hoodZ + z - 1.02], [0.365, 0.013, 0.055]);
    }
  }
  for (const x of [pivot + 0.16, pivot + 3.74, turn - 0.46]) {
    soffit.box(m.satin, [x, 2.37, face - 0.96], [0.072, 2.02, 0.079]);
  }
  m.letters(soffit, 'SALADES', [pivot + 1.57, top, face - 0.282], 2.02, 0.477);
  m.letters(soffit, 'PÂTISSERIE', [turn - 2.37, top, face - 0.28], 2.69, 0.48);
  const angle = soffit.child([turn - 0.019, top, face - 0.30], [0, Math.PI / 4, 0]);
  angle.box(m.charcoal, [4.02, 0, -0.28], [8.15, 0.59, 0.56]);
  angle.box(m.led, [4.02, -0.298, -0.1], [8.11, 0.013, 0.022]);
  m.letters(angle, 'BOULANGERIE', [4.03, 0, 0.008], 3.1, 0.47);
  return soffit.finish('Enseignes et hotte du laboratoire', false);
}

export function buildArchitecture(group, m, place) {
  serviceDoor(group, m, place);
  const overhead = new THREE.Group();
  overhead.name = 'Éléments en hauteur';
  overhead.add(ceiling(m), kitchen(m, place));
  group.add(overhead);
  for (const [id, x, z, radius = room.pillarRadius] of room.pillars) {
    const column = makeColumn(m, { height: room.ceiling, radius, banded: true });
    if (id === 'gift-column') {
      const box = column.child([0, 0, 0], [0, -1.295, 0]);
      box.box(m.charcoal, [0, 0.354, radius + 0.015], [0.148, 0.138, 0.05]);
      box.box(m.satin, [0, 0.362, radius + 0.041], [0.126, 0.105, 0.013]);
      box.rod(m.dark, [0, 0.295, radius + 0.029], [0.018, 0.255, radius + 0.026], 0.012);
      box.rod(m.dark, [0.018, 0.255, radius + 0.026], [0.15, 0.25, radius - 0.045], 0.012);
      box.rod(m.dark, [0.15, 0.25, radius - 0.045], [0.161, 0.37, radius - 0.053], 0.012);
      box.rod(m.steel, [0.161, 0.37, radius - 0.053], [0.161, room.ceiling, radius - 0.053], 0.012);
    }
    place(id, column, { x, z }, 2 * radius, 2 * radius, room.ceiling, { radius, fixed: true });
  }
  return overhead;
}

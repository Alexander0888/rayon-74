import * as THREE from 'three';
import { randomSource } from '../../model.js';
import { paintedTexture } from '../../texture.js';
import { gate } from './layout.js';

// One sheet of flexible PVC. Reflected bands of cold cases, ripples in the
// clear strip and the welds move with the sheet, not with the steel frame.
export function curtainMaterial(stock) {
  const map = paintedTexture(768, 1104, (ctx, w, h) => {
    const random = randomSource(160248);
    const top = Math.round(h * 0.105), bottom = Math.round(h * 0.44);
    const skin = ctx.createLinearGradient(0, 0, w, 0);
    for (const [u, color] of [[0, '#776f61'], [0.06, '#bdb6a8'], [0.19, '#e7dfcf'],
      [0.44, '#dad3c3'], [0.82, '#e3dccc'], [0.97, '#b9b3a4'], [1, '#817a69']]) skin.addColorStop(u, color);
    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const x = random() * w;
      const fold = ctx.createLinearGradient(x, 0, x + 10 + random() * 90, 2);
      fold.addColorStop(0, '#ffffff00');
      fold.addColorStop(0.48, '#ffffff08');
      fold.addColorStop(0.56, '#372d1f06');
      fold.addColorStop(1, '#372d1f00');
      ctx.fillStyle = fold;
      ctx.fillRect(x, 0, 108, h);
    }
    ctx.clearRect(0, top, w, bottom - top);
    ctx.fillStyle = 'rgba(47,53,55,.77)';
    ctx.fillRect(0, top, w, bottom - top);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, w, bottom - top);
    ctx.clip();
    const reflection = ctx.createLinearGradient(0, top, 0, bottom);
    reflection.addColorStop(0, '#c6ced150');
    reflection.addColorStop(0.4, '#20212710');
    reflection.addColorStop(1, '#1715195c');
    ctx.fillStyle = reflection;
    ctx.fillRect(0, top, w, bottom - top);
    for (const [a, b, tint] of [[130, 351, '#eaa558'], [461, 763, '#b5d8ff']]) {
      for (const row of [0, 1, 2]) {
        const y = top + 95 + row * 84 + random() * 27;
        for (let i = 0; i < 55; i++) {
          ctx.fillStyle = tint + (random() > 0.75 ? '22' : '0c');
          ctx.fillRect(a + random() * (b - a), y + random() * 34, 2 + random() * 16, 2 + random() * 21);
        }
        for (let i = 0; i < 14; i++) {
          const dy = y + random() * 15;
          ctx.strokeStyle = i < 2 ? tint + '9a' : '#090c1130';
          ctx.lineWidth = 1 + 3 * random();
          ctx.beginPath();
          for (let x = a; x < b; x += 2) {
            ctx.lineTo(x, dy + 3 * Math.sin(x * 0.023 + row) + 1.5 * Math.sin(x * 0.092 + row) + random() * 2);
          }
          ctx.stroke();
        }
      }
    }
    ctx.fillStyle = '#e0e4c6be';
    ctx.fillRect(9, top, 125, bottom - top);
    ctx.fillStyle = '#fcfff350';
    ctx.fillRect(86, top, 50, bottom - top);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = '#ffffff18';
      ctx.fillRect(random() * w, top + random() * (bottom - top), 3 + random() * 127, random() * 2);
    }
    for (let i = 0; i < 150; i++) {
      ctx.fillStyle = i % 3 ? '#dfeaff0b' : '#0a102017';
      ctx.fillRect(w * random(), top, random() ** 4 * 65, bottom - top);
    }
    ctx.restore();
    const lighting = ctx.createLinearGradient(0, 0, 0, h);
    lighting.addColorStop(0, '#201a1594');
    lighting.addColorStop(0.06, '#24181008');
    lighting.addColorStop(0.5, '#24181000');
    lighting.addColorStop(0.93, '#24181009');
    lighting.addColorStop(1, '#24181022');
    ctx.fillStyle = lighting;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 14500; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff21' : '#16141114';
      ctx.fillRect(w * random(), top + random() * (bottom - top), 1, 1);
    }
    for (const y of [top, bottom]) {
      ctx.fillStyle = '#544f4390';
      ctx.fillRect(0, y, w, 4);
      ctx.fillStyle = '#ffffffad';
      ctx.fillRect(0, y - 1, w, 2);
    }
    ctx.fillStyle = '#201f22';
    ctx.fillRect(0, h - 29, w, 29);
    ctx.fillStyle = '#494749';
    ctx.fillRect(0, h - 26, w, 3);
  });
  stock.textures['reserve-curtain'] = map;
  map.anisotropy = 4;
  return stock.material({ map, roughness: 0.49, side: THREE.DoubleSide, transparent: true, forceSinglePass: true });
}

// Brushed steel, reflecting the warm floor and the strip lights over the aisle.
export function steelMaterial(stock) {
  const steel = stock.material({ color: 0xb2ad9e, metalness: 0.6, roughness: 0.36 });
  steel.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 ray = reflect(-normalize(vViewPosition), normal) * mat3(viewMatrix);
      float highlight = exp(-16.0 * abs(ray.y - 0.25 * ray.x - 0.34));
      float ground = smoothstep(-0.05, 0.53, -ray.y);
      outgoingLight += vec3(.074,.067,.06) * ground + vec3(.32,.35,.38) * highlight;
      outgoingLight *= .91 + .09 * sin(14. * ray.y + 3. * ray.x);
      #include <opaque_fragment>
    `);
  };
  return steel;
}

// Fade just the five surfaces beyond the jambs. The store and its global
// fog stay unchanged, even when looking back out from inside the threshold.
export function mistMaterial(stock) {
  const mist = stock.material({ color: 0x868586, roughness: 1, transparent: true });
  mist.onBeforeCompile = (shader) => {
    shader.uniforms.passageEnd = { value: gate.end };
    shader.vertexShader = 'varying vec3 passage;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      passage = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
    `);
    shader.fragmentShader = 'varying vec3 passage; uniform float passageEnd;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        float depth = smoothstep(.18, -passageEnd * .7, -passage.z);
        float light = smoothstep(0., 2.4, passage.y);
        vec3 cloud = mix(vec3(.33,.34,.35), vec3(.75,.79,.82), light);
        cloud += .053 * sin(dot(passage,vec3(3.8,5.2,1.2)) + sin(passage.y*6.));
        cloud += .024 * cos(dot(passage,vec3(8.2,9.,3.)) + 1.5 * sin(passage.x*6.));
        outgoingLight = mix(vec3(.048,.049,.053), cloud, depth);
        if (passage.y < .015) diffuseColor.a = depth;
        #include <opaque_fragment>
      `);
  };
  return mist;
}

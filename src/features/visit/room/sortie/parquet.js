import * as THREE from 'three';
import { Model, randomSource } from '../../model.js';

// Plane through the three segments of the metal sill. Slice the actual mesh,
// so the diagonal does not mask floor shadows or spill through the entrance.
export function parquet(corner, m, { exit, bounds }) {
  const { x, z, end, bevel } = exit.oak;
  const rand = randomSource(74123);
  const vertices = [], uv = [], colors = [], index = [];
  const strip = new Model();
  const width = bounds.right - x + .48;
  const step = .123;
  for (let start = -bevel; start < end - z; start += step) {
    const finish = Math.min(start + step, end - z);
    const offset = rand() * 1.4;
    for (let i = -1; i < width / 1.5; i++) {
      const a = Math.max(0, offset + i * 1.5), b = Math.min(width, offset + (i + 1) * 1.5);
      if (a >= b || b <= -finish) continue;
      const c = Math.min(b, Math.max(a, -start));
      const d = Math.max(a, -finish);
      const first = vertices.length / 3;
      const grain = rand(), v = rand() * .6;
      const color = new THREE.Color(0xd19a61).multiplyScalar(.72 + rand() * .4);
      for (const [u, s] of [[c, start], [d, finish], [b, finish], [b, start]]) {
        vertices.push(x + u, .003, z + s);
        colors.push(...color.toArray());
        uv.push(grain + u * .68, v + (s - start) * 2.86);
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const deck = new THREE.BufferGeometry();
  deck.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  deck.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  deck.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  deck.setIndex(index);
  deck.computeVertexNormals();
  const wood = m.material({ map: m.oak.map, vertexColors: true, roughness: .42 });
  wood.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 plank;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nplank = position;');
    shader.fragmentShader = 'varying vec3 plank;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float light = .5+.5*cos(3.41*plank.z)*cos(3.16*plank.x);
      vec3 ray = normalize(plank - cameraPosition);
      vec2 p = plank.xz + ray.xz * 3.31/max(.23,abs(ray.y));
      float spots = .25*(1.+cos(p.x*2.618))*(1.+cos(p.y*3.49));
      outgoingLight *= .77 + .39*light;
      outgoingLight += vec3(.21,.164,.118) * pow(spots,8.) * (.4 + .6*light);
      #include <opaque_fragment>
    `).replace('#include <fog_fragment>', `
      #include <fog_fragment>
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(${(x + 5).toFixed(3)}, ${bounds.right.toFixed(3)}, plank.x));
    `);
  };
  const floor = new THREE.Mesh(deck, wood);
  floor.name = 'Parquet en biais côté Fnac';
  floor.receiveShadow = true;
  corner.add(floor);
  strip.box(m.satin, [x, .005, (end + z) / 2], [.029, .007, end - z]);
  strip.box(m.satin, [x + bevel / 2, .005, z - bevel / 2], [bevel * Math.SQRT2, .007, .029], [0, Math.PI / 4, 0]);
  strip.box(m.satin, [x + (width + bevel) / 2, .005, z - bevel], [width - bevel, .007, .029]);
  strip.box(m.charcoal, [x + 2.518, .0045, z + .588], [5, .001, .039]);
  strip.box(m.charcoal, [x + .044, .0045, z + .323], [.039, .001, .567]);
  corner.add(strip.finish('Joint de seuil', false));
}

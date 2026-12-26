import * as THREE from 'three';

const { sin, cos, PI } = Math;

// A cupped blade with an off-centre fold, fine teeth and a tapered tip.
function blade() {
  const positions = [], uv = [], faces = [];
  const n = 62, across = 16;
  for (let i = 0; i <= n; i++) {
    const u = i / n, lobe = sin(PI * u) ** .78;
    for (let j = 0; j <= across; j++) {
      const v = 2 * j / across - 1;
      const edge = .014 * v * lobe * (1.09 - .2 * u + .055 * v + .027 * cos(PI * i));
      positions.push(
        .053 * u + .0023 * lobe * v,
        .018 * u + .008 * sin(PI * u) + edge * (.73 + .19 * u) - .005 * v * v * lobe,
        .004 * sin(PI * u) - edge * .72 + .006 * u * u,
      );
      uv.push(u, v);
      if (i && j) {
        const d = i * (across + 1) + j, a = d - across - 2;
        faces.push(a, d - 1, d, a, d, a + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(faces);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .5, toneMapped: false });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 vein;\n' + shader.vertexShader.replace('#include <uv_vertex>', 'vein = uv;');
    shader.fragmentShader = 'varying vec2 vein;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      float u = vein.x, v = abs(vein.y);
      float midrib = 1. - smoothstep(.022, .043 + .42 * fwidth(vein.y), v);
      float branch = 9. * u - 1.52 * pow(v, 1.36) + .15 * sin(16. * u + vein.y);
      float thin = (1. - smoothstep(.004, .042 + fwidth(branch) * .36, abs(fract(branch) - .5))) *
                   (1. - v) * (1. - smoothstep(.34, 1., fwidth(branch)));
      float flecks = sin(331. * u + sin(v * 18.)) * sin(83. * v + 5. * u);
      float shade = .32 + .31 * vein.y + .31 * u + .06 * sin(57. * u + v * 3.) + .036 * flecks;
      vec3 green = mix(vec3(.016, .092, .006), vec3(.168, .391, .021), shade);
      diffuseColor.rgb = mix(green, vec3(.48, .68, .095), .54 * midrib + .29 * thin);
    `);
  };
  const leaf = new THREE.Mesh(g, m);
  leaf.name = 'Feuille de Golden';
  leaf.castShadow = true;
  return leaf;
}

// A water cap, partially embedded in the real apple surface. Sample the
// same peel atlas through the curved lens, without another scene pass.
function waterDrop(skin, size) {
  const direction = new THREE.Vector3(-.32, .39, 1).normalize();
  const ray = new THREE.Raycaster(direction.clone().multiplyScalar(2), direction.clone().negate());
  const [hit] = ray.intersectObject(new THREE.Mesh(skin.geometry, skin.material), false);
  const material = new THREE.ShaderMaterial({
    uniforms: { peel: { value: skin.material.map }, center: { value: hit.uv } },
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec3 n, eye, sphere;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        n = normalMatrix * normal;
        eye = -p.xyz;
        sphere = normal;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D peel;
      uniform vec2 center;
      varying vec3 n, eye, sphere;
      void main() {
        vec3 normal = normalize(n);
        float facing = clamp(dot(normal, normalize(eye)), 0., 1.);
        float fresnel = .021 + .979 * pow(1. - facing, 4.);
        vec2 uv = center + vec2(.009, -.014) * (sphere.xy - .48 * normal.xy);
        vec3 peelColor = texture2D(peel, uv).rgb;
        float rim = 1. - smoothstep(.12, .42, sphere.z);
        float pool = pow(max(dot(normal, normalize(vec3(.29,-.79,.61))), 0.), 18.);
        vec3 lens = peelColor * (.67 - .51 * normal.y + .61 * pool) * (1. - .84 * rim);
        vec3 reflection = mix(vec3(.042,.063,.052), vec3(.68,.82,1.), smoothstep(.24, .66, normal.y));
        vec2 p = normal.xy - vec2(-.31,.38);
        float spec = exp(-75. * (p.x*p.x + 3.3*p.y*p.y));
        float second = exp(-230. * dot(p - vec2(.26,.082), p - vec2(.26,.082)));
        vec3 color = mix(lens, reflection, fresnel) + vec3(.86, .96, 1.) *
                     (spec * 1.7 + .79 * second + .42 * pool + .074 * smoothstep(.52,.84,normal.y));
        gl_FragColor = vec4(color, min(1., .77 + .21 * rim + spec + second + fresnel));
        #include <colorspace_fragment>
      }`,
  });
  const drop = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), material);
  drop.name = 'Goutte de rosée';
  drop.position.copy(hit.point).multiply(size);
  const normal = hit.normal.clone().divide(size).normalize();
  drop.position.addScaledVector(normal, -.0022);
  drop.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  return drop;
}

export function signature(apple, skin) {
  const root = new THREE.Group(), leaf = blade(), drop = waterDrop(skin, apple.size);
  root.name = 'Golden • feuille et rosée';
  leaf.position.set(3.3, 1, .91).applyMatrix4(apple.stem);
  root.add(leaf, drop);
  root.visible = false;
  return {
    root,
    update(amount, time) {
      root.visible = amount > .001;
      if (!root.visible) return;
      leaf.scale.set(amount, Math.pow(amount, 1.4), amount);
      leaf.rotation.set(.08 * sin(time * 1.5), .15 * sin(time * .87), .72 * (1 - amount) + .075 * sin(time));
      drop.scale.set(.0094, .0105, .0085).multiplyScalar(amount);
    },
    dispose() {
      root.removeFromParent();
      for (const mesh of [leaf, drop]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}

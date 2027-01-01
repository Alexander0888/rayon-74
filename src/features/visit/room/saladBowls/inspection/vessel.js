import * as T from 'three';

// Take the labelled kit from B as a read-only source. The only shared
// resources are the immutable stock artwork maps, never disposed here.
function paper(source, slip = false, seal = false) {
  const m = new T.MeshStandardMaterial({
    map: source.map,
    alphaTest: source.alphaTest,
    roughness: slip ? 0.48 : 0.66,
    side: T.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -0.5,
    polygonOffsetUnits: -1,
  });
  m.customProgramCacheKey = () => 'kraft-ticket-02' + seal;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float light=.033*pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
      vec3 ink=diffuseColor.rgb*.64+.284*totalDiffuse+.16*totalSpecular;
      vec3 paperBack=${
        seal
          ? 'vec3(.013,.014,.015)*(.52+.33*abs(normal.y))+.139*ink+.225*smoothstep(.474,.496,length(vMapUv-.5))'
          : 'vec3(.81,.815,.564)*(.49+.24*abs(normal.y))+.14*ink'
      };
      outgoingLight=(gl_FrontFacing?ink:paperBack)+light;
      #include <opaque_fragment>
    `,
    );
  };
  return m;
}

function cardboard(source) {
  const m = new T.MeshStandardMaterial({
    map: source.map,
    bumpMap: source.map,
    bumpScale: 0.00041,
    vertexColors: true,
    color: 0xca9153,
    roughness: 0.758,
    toneMapped: false,
  });
  m.customProgramCacheKey = () => 'kraft-fibres-02';
  m.onBeforeCompile = (s) => {
    const varying = 'varying vec3 board;\n';
    s.vertexShader =
      varying + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nboard=position*1000.;');
    s.fragmentShader =
      varying +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float r=length(board.xz);
      float wall=smoothstep(81.,81.51,r-.094*board.y)*(1.-smoothstep(44.,45.,board.y));
      float overlap=dot(board.xz,vec2(.748,-.663));
      float seam=1.-smoothstep(.023,.214+fwidth(overlap),abs(overlap));
      float fold=1.-smoothstep(.15,.82+fwidth(board.y),abs(board.y-34.8));
      float bevel=1.-smoothstep(.08,.53,abs(overlap-.2));
      float fiber=texture2D(map, vMapUv*vec2(3.24,1.27)).r;
      float bottom=1.-smoothstep(0.,7.,board.y);
      float interior=smoothstep(7.62,8.35,board.y)*(1.-smoothstep(81.15,81.54,r-.09*board.y));
      float shade=1.-interior*(.75-.62*smoothstep(8.,49.,board.y));
      outgoingLight=(.224*diffuseColor.rgb+.654*totalDiffuse+.49*totalSpecular)*shade
        *(1.-wall*(.127*fold+.72*seam*step(0.,board.x)-.145*bevel)-.25*bottom)
        *(.833+.203*fiber);
      #include <opaque_fragment>
    `,
      );
  };
  return m;
}

function pet() {
  const m = new T.MeshStandardMaterial({
    transparent: true,
    depthWrite: false,
    roughness: 0.18,
    toneMapped: false,
    side: T.FrontSide,
    envMapIntensity: 0.38,
  });
  m.customProgramCacheKey = () => 'formed-pet-02';
  m.onBeforeCompile = (s) => {
    const varying = 'varying vec3 shell; varying vec2 trim;\n';
    s.vertexShader =
      varying +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nshell=position*1000.;trim=uv;');
    s.fragmentShader =
      varying +
      s.fragmentShader
        .replace(
          '#include <shadowmap_pars_fragment>',
          '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>',
        )
        .replace(
          '#include <opaque_fragment>',
          `
      vec3 V=normalize(vViewPosition);
      float flex=.0028*sin(shell.x*.716+shell.z*.29)+.0017*cos(shell.z*.93);
      vec3 N=normalize(normal+vec3(flex,.5*flex,-.34*flex));
      vec3 R=reflect(-V,N)*mat3(viewMatrix);
      float f=pow(1.-clamp(dot(V,N),0.,1.),3.15);
      float t=clamp(trim.y,0.,1.);
      float sky=smoothstep(-.08,.64,R.y);
      float a=abs(R.x+.46*R.z-.195);
      float ribbon=(1.-smoothstep(.004,.037+min(.11,fwidth(a)),a))*sky;
      float b=abs(R.z-.39+.17*R.x);
      float streak=(1.-smoothstep(.005,.033+min(.11,fwidth(b)),b))*sky;
      float light=smoothstep(.987,.999,dot(R,normalize(vec3(-.62,.94,-.23))));
      float glint=.41*ribbon+.174*streak+.31*light;
      float cold=smoothstep(.96,.997,dot(R,normalize(vec3(.22,.65,-.63))));
      float shade=(1.-getShadowMask())*(1.-t);
      float sheen=(glint*(.39+1.34*t)+.162*cold+.073*min(totalSpecular.r,1.))*(1.-.86*shade);
      diffuseColor.a=min(.89,.018+.19*f+.369*t+sheen+.131*shade);
      vec3 skyLight=mix(vec3(.024,.018,.013),vec3(.785,.87,.929),sky)+vec3(sheen);
      outgoingLight=mix(skyLight,vec3(.022,.014,.005),smoothstep(.0,.78,shade));
      #include <opaque_fragment>
    `,
        );
  };
  return m;
}

// Real returned lip and a thin inner skin. Offset towards the paper on the
// smooth wrap, leave the terminal bead as the outermost edge.
export function shellGeometry(source) {
  const { position: p, normal: n, uv } = source.attributes;
  const pos = [],
    tex = [],
    index = Array.from(source.index.array),
    count = p.count;
  for (let side = 0; side < 2; side++)
    for (let i = 0; i < count; i++) {
      const depth = side * (i < 128 ? 0.000094 : 0.000215);
      pos.push(p.getX(i) - n.getX(i) * depth, p.getY(i) - n.getY(i) * depth, p.getZ(i) - n.getZ(i) * depth);
      tex.push(uv.getX(i), uv.getY(i) * (side ? 0.69 : 1));
    }
  const exterior = index.length;
  for (let j = 0; j < exterior; j += 3) index.push(index[j] + count, index[j + 2] + count, index[j + 1] + count);
  for (let i = 0; i < 128; i++) {
    const j = (i + 1) % 128;
    index.push(j, i, count + i, j, count + i, count + j);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  g.userData.outer = count;
  return g;
}

function circularProfile(source) {
  const { position: p, color: c, uv } = source.attributes;
  const n = 112,
    columns = 336,
    rows = p.count / (n + 1);
  const vertices = [],
    tex = [],
    colors = [],
    index = [];
  for (let j = 0; j < rows; j++) {
    const i = j * (n + 1),
      r = p.getZ(i),
      y = p.getY(i),
      flat = j <= 3 || j >= 24;
    for (let k = 0; k <= columns; k++) {
      const a = (k / columns) * Math.PI * 2;
      const seam = Math.exp(-(((a - 0.725) / 0.007) ** 2)) * (j >= 7 && j <= 12 ? 0.000093 : 0);
      const x = (r + seam) * Math.sin(a),
        z = (r + seam) * Math.cos(a);
      vertices.push(x, y, z);
      tex.push(flat ? x / 0.06 : (9 * k) / columns, flat ? z / 0.06 : uv.getY(i));
      colors.push(c.getX(i), c.getY(i), c.getZ(i));
      if (!j || k === columns) continue;
      const u = (columns + 1) * (j - 1) + k;
      index.push(u, u + 1, u + columns + 2, u, u + columns + 2, u + columns + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  for (let r = 0; r < rows; r++) {
    const i = (columns + 1) * r,
      normal = g.attributes.normal;
    const a = new T.Vector3()
      .fromBufferAttribute(normal, i)
      .add(new T.Vector3().fromBufferAttribute(normal, i + columns))
      .normalize();
    normal.setXYZ(i, a.x, a.y, a.z);
    normal.setXYZ(i + columns, a.x, a.y, a.z);
  }
  return g;
}

export function vessel(template, parent) {
  const body = new T.Group(),
    lid = new T.Group(),
    strip = new T.Group();
  body.name = 'Bol et étiquette';
  lid.name = 'Couvercle';
  strip.name = 'Bande et sceau';
  parent.add(body, lid, strip);
  const plastic = pet();
  let shell, tape, badge, sign;
  for (const part of template.components) {
    const { name, geometry, material, position, rotation } = part;
    const film = name === 'lid',
      band = name === 'band' || name === 'seal';
    const outer = film && geometry.name === 'Couvercle PET';
    const mesh = new T.Mesh(
      name === 'bowl' ? circularProfile(geometry) : outer ? shellGeometry(geometry) : geometry.clone(),
      film ? plastic : name === 'bowl' ? cardboard(material) : paper(material, band, name === 'seal'),
    );
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.name = name;
    mesh.castShadow = name === 'bowl' || band;
    mesh.receiveShadow = true;
    if (film) mesh.renderOrder = 4;
    (film ? lid : band ? strip : body).add(mesh);
    if (outer) shell = mesh;
    if (name === 'band') tape = mesh;
    if (name === 'seal') {
      badge = mesh;
      sign = Math.sign(position[0]);
    }
  }
  return { body, lid, strip, shell, tape, badge, sign };
}

import { BufferAttribute, BufferGeometry, Color, InstancedMesh, Matrix3, Matrix4, Vector3 } from 'three';

// Pack small static parts once per cabinet and finish. Keep their local
// coordinates for lighting and culling. Mapped surfaces, translucent
// parts, roast detail levels and every display case keep their own draws.
function combine(meshes, materials) {
  let count = 0,
    size = 0,
    tinted = false;
  for (const mesh of meshes) {
    const g = mesh.geometry;
    count += mesh.count * g.attributes.position.count;
    size += mesh.count * (g.index?.count ?? g.attributes.position.count);
    tinted ||= Boolean(mesh.instanceColor);
  }
  const position = new BufferAttribute(new Float32Array(count * 3), 3);
  const normal = new BufferAttribute(new Float32Array(count * 3), 3);
  const color = tinted ? new BufferAttribute(new Float32Array(count * 3), 3) : null;
  const index = count > 65535 ? new Uint32Array(size) : new Uint16Array(size);
  const point = new Vector3(),
    matrix = new Matrix4(),
    basis = new Matrix3(),
    ink = new Color();
  let vertex = 0,
    cursor = 0;
  for (const mesh of meshes) {
    const { attributes: a, index: source } = mesh.geometry;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      basis.getNormalMatrix(matrix);
      if (mesh.instanceColor) mesh.getColorAt(i, ink);
      else ink.set(0xffffff);
      const n = source?.count ?? a.position.count;
      for (let j = 0; j < n; j++) index[cursor++] = vertex + (source ? source.getX(j) : j);
      for (let j = 0; j < a.position.count; j++) {
        point.fromBufferAttribute(a.position, j).applyMatrix4(matrix);
        position.setXYZ(vertex, point.x, point.y, point.z);
        point.fromBufferAttribute(a.normal, j).applyNormalMatrix(basis);
        normal.setXYZ(vertex, point.x, point.y, point.z);
        if (color) color.setXYZ(vertex, ink.r, ink.g, ink.b);
        vertex++;
      }
    }
  }
  const g = new BufferGeometry(),
    first = meshes[0];
  g.setAttribute('position', position);
  g.setAttribute('normal', normal);
  g.setIndex(new BufferAttribute(index, 1));
  let mat = first.material;
  if (color) {
    g.setAttribute('color', color);
    if (!materials.has(mat)) {
      const copy = mat.clone();
      copy.vertexColors = true;
      copy.onBeforeCompile = mat.onBeforeCompile;
      copy.customProgramCacheKey = mat.customProgramCacheKey;
      materials.set(mat, copy);
    }
    mat = materials.get(mat);
  }
  const batch = new InstancedMesh(g, mat, 1);
  batch.name = 'emporter-inox-fixe';
  batch.receiveShadow = first.receiveShadow;
  return batch;
}

export function batchKitchen(fixtures) {
  const restore = [],
    materials = new Map();
  for (const { node, fixed } of fixtures) {
    if (!fixed || !node.userData.kitchen) continue;
    const groups = new Map();
    for (const mesh of node.children) {
      const g = mesh.geometry,
        m = mesh.material;
      if (
        !mesh.isInstancedMesh ||
        mesh.castShadow ||
        mesh.renderOrder ||
        m.transparent ||
        m.map ||
        m.vertexColors ||
        !g.attributes.normal ||
        g.userData.detailOffsets ||
        mesh.count * g.attributes.position.count > 19000
      )
        continue;
      if (!groups.has(m)) groups.set(m, []);
      groups.get(m).push(mesh);
    }
    const originals = [...node.children],
      draws = [];
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const batch = combine(list, materials);
      node.remove(...list);
      node.add(batch);
      draws.push(batch);
    }
    if (draws.length) {
      node.updateWorldMatrix(true, true);
      restore.push(() => {
        for (const mesh of draws) {
          node.remove(mesh);
          mesh.dispose();
          mesh.geometry.dispose();
        }
        for (const child of originals) if (!child.parent) node.add(child);
        // Preserve anything a later inspection attached to this same root.
        const retained = node.children.filter((child) => !originals.includes(child));
        node.children.splice(0, node.children.length, ...originals, ...retained);
      });
    }
  }
  // The tour's normal cleanup sees the original instances again. Only
  // the packed vertex buffers and tinted materials belong to this pass.
  return () => {
    for (const fn of restore) fn();
    for (const m of materials.values()) m.dispose();
  };
}

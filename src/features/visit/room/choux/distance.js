import * as THREE from 'three';

// Beyond the next aisle, step over intermediate vertices of the same patch.
// Keep the silhouettes, UV seams and per-crate light map. No second model
// to maintain. Geometry attributes and textures stay shared with the close-up.
function sparseGrid(original) {
  const { cols, rows, reverse } = original.userData.grid;
  const step = cols >= 30 ? 3 : 2;
  const geometry = new THREE.BufferGeometry();
  for (const [key, attribute] of Object.entries(original.attributes)) geometry.setAttribute(key, attribute);
  const indices = [];
  for (let y = 0; y < rows; y += step) {
    const down = (cols + 1) * Math.min(rows - y, step);
    for (let x = 0; x < cols; x += step) {
      const right = Math.min(cols - x, step);
      const a = y * (cols + 1) + x;
      const b = a + (reverse ? down : right), c = a + (reverse ? right : down);
      indices.push(a, b, c, c, b, a + right + down);
    }
  }
  geometry.setIndex(indices);
  return geometry;
}

export function reduceDistantCrate(crate) {
  const close = new THREE.Group(), far = new THREE.Group();
  for (const mesh of [...crate.children]) {
    const grid = mesh.geometry.userData.grid;
    if (!grid || grid.cols < 7 || grid.rows < 5) continue;
    const sparse = mesh.clone();
    sparse.geometry = sparseGrid(mesh.geometry);
    close.add(mesh);
    far.add(sparse);
  }
  if (!far.children.length) return;
  const detail = new THREE.LOD();
  far.visible = false;
  detail.addLevel(close, 0);
  detail.addLevel(far, 4.37, 0.038);
  crate.add(detail);
}

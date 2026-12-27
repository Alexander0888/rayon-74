import * as THREE from 'three';

// A height map cannot see sideways between two touching fruits. Pass the
// four closest neighbours of each one in crate coordinates to its shader.
// Both levels reuse the same small buffers, even when the crate is copied.
export function contactLight(group, flesh) {
  const [{ object: near }, { object: far }] = group.children.find((child) => child.isLOD).levels;
  const matrix = new THREE.Matrix4();
  const bodies = [];
  const meshes = near.children;
  for (const [index, mesh] of meshes.entries()) {
    if (mesh.material !== flesh) continue;
    const neighbours = Array.from({ length: 4 }, (_, k) => {
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(mesh.count * 4), 4);
      mesh.geometry.setAttribute('adjacent' + k, attr);
      far.children[index].geometry.setAttribute('adjacent' + k, attr);
      return attr;
    });
    if (!mesh.geometry.name.startsWith('Écorce')) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      const position = new THREE.Vector3().setFromMatrixPosition(matrix);
      const size = new THREE.Vector3().setFromMatrixScale(matrix);
      bodies.push({ position, radius: (2 * size.x + size.y) / 3, neighbours, i });
    }
  }
  const closest = [];
  for (const a of bodies) {
    closest.length = 0;
    for (const b of bodies) {
      if (a === b) continue;
      b.gap = a.position.distanceTo(b.position) - a.radius - b.radius;
      if (b.gap < 0.029) closest.push(b);
    }
    closest.sort((p, q) => p.gap - q.gap);
    for (let k = 0; k < Math.min(4, closest.length); k++) {
      const { position: p, radius } = closest[k];
      a.neighbours[k].setXYZW(a.i, p.x, p.y, p.z, radius);
    }
  }
  return group;
}

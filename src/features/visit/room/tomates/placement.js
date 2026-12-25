import * as THREE from 'three';

// The low-poly fruit have slightly different outlines. These small corrections
// were fitted to the support triangles of each pile, offline, in millimetres.
// Apply them once in local space so copies and editor transforms follow along.
export function detailPose(position, scale, [size = 10000, dy = 0, dx = 0, dz = 0]) {
  return {
    position: [position[0] + dx / 1000, position[1] + dy / 1000, position[2] + dz / 1000],
    scale: scale.map((n) => n * size / 10000),
  };
}

export function fruitPlacement(material) {
  const batches = new Map();
  function place(parent, geometry, position, scale, rotation, tint, correction) {
    parent.put(geometry, material, position, scale, rotation, tint);
    const far = detailPose(position, scale, correction);
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...far.position), rotation, new THREE.Vector3(...far.scale),
    );
    if (!batches.has(geometry.name)) batches.set(geometry.name, []);
    batches.get(geometry.name).push(matrix.premultiply(parent.matrix));
  }

  function finish(display) {
    // finishDisplay keeps the order of instances inside each geometry batch.
    const lod = display.children.find((child) => child.isLOD);
    for (const mesh of lod.levels[1].object.children) {
      const matrices = batches.get(mesh.geometry.name);
      if (matrices) matrices.forEach((pose, i) => mesh.setMatrixAt(i, pose));
    }
    return display;
  }
  return { place, finish };
}

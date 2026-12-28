// Authorship belongs to a seated fruit, before Model groups like shapes.
// Neither a rack slot nor a batch index identifies it after a move.
const crate = 'calabria-clementines:2:2', seed = 692218, index = 102;
const id = crate + '/' + seed + '/' + index;
export const specimen = Object.freeze({
  crate, seed, index, id,
});

export function piece(model, name) {
  return model.partId === id ? model.part(id + '/' + name) : model;
}

export function fruitParts(group) {
  const parts = {};
  for (const mesh of group.children) {
    mesh.userData.parts?.forEach((owner, index) => {
      if (!owner?.startsWith(id + '/')) return;
      const [name, order, twist] = owner.slice(id.length + 1).split('/');
      if (name === 'leaf') parts[name + order] = { mesh, index, order: Number(order), twist: Number(twist) };
      else parts[name] = { mesh, index };
    });
  }
  return parts;
}

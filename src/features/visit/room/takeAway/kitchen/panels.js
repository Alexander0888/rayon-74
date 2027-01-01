// These rectangles are strictly inscribed in solid backs and end walls.
// Neither a door opening nor a glass shelf is treated as an opaque panel.
// The shared room culler still checks all eight corners of every batch.
export function kitchenPanels({ id, w, d, height }) {
  const back = (z, y, h, half = w / 2 - 0.009) => [
    [-half, y, z],
    [half, y, z],
    [half, h, z],
    [-half, h, z],
  ];
  const side = (x, front, rear, low, high) => [
    [x, low, front],
    [x, low, rear],
    [x, high, rear],
    [x, high, front],
  ];
  switch (id) {
    case 'emporter-mur':
      return [back(0.021, 0.002, height - 0.002)];
    case 'emporter-planning':
      return [back(-d / 2 + 0.004, 0.002, height - 0.069)];
    case 'emporter-armoire':
      return [back(0, 0.006, height - 0.026)];
    case 'emporter-preparation':
      return [back(d / 2 - 0.046, 0.11, 0.855)];
    case 'emporter-rotissoire':
      return [
        back(-0.366, 0.855, 1.885),
        side(0.426, 0.255, -0.345, 0.857, 1.897),
        side(-0.485, 0.27, -0.338, 0.857, 1.897),
      ];
    case 'emporter-four':
      return [side(-0.364, 0.262, -0.347, 0.906, 1.85), side(0.43, 0.259, -0.356, 0.901, 1.86)];
    case 'emporter-hobart':
      return [back(0, 0.882, 1.588, w / 2 - 0.059)];
    default:
      return [];
  }
}

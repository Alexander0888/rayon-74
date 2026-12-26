// Half-width, half-length and thickness in metres. The long axis of
// each fruit is Y until it is set down in the bowl.
export const sizes = {
  pitaya: [0.046, 0.058, 0.044],
  granadilla: [0.035, 0.039, 0.034],
  rambutan: [0.020, 0.023, 0.019],
  cherimoya: [0.039, 0.047, 0.039],
  kumquat: [0.015, 0.020, 0.015],
  coconut: [0.060, 0.068, 0.058],
  passion: [0.031, 0.033, 0.030],
  starfruit: [0.038, 0.057, 0.038],
  salak: [0.019, 0.030, 0.017],
  hass: [0.035, 0.051, 0.034],
  cassava: [0.031, 0.090, 0.030],
  xxl: [0.043, 0.068, 0.042],
  ginger: [0.022, 0.075, 0.020],
  kiwano: [0.034, 0.055, 0.034],
  guava: [0.034, 0.042, 0.034],
  formosa: [0.051, 0.107, 0.050],
  yellow: [0.040, 0.055, 0.039],
  mangosteen: [0.032, 0.030, 0.032],
  papaya: [0.044, 0.076, 0.042],
};

const { cos, sin, PI, abs } = Math;

// Width at a latitude. Keep it continuous at the UV seam.
export function surface(type, a, v) {
  const [rx, ry, rz] = sizes[type];
  const y = -cos(PI * v), s = sin(PI * v);
  let r = s, bend = 0, h = y;
  const ribs = cos(5 * a + 0.45 * y);
  switch (type) {
    case 'hass': case 'xxl':
      r *= (1 - y * 0.29 - y * y * 0.042);
      bend = 0.102 * y * y;
      break;
    case 'formosa': case 'papaya':
      r = s ** 0.85 * (1 - 0.21 * y + 0.032 * ribs);
      bend = -0.135 * y * y;
      break;
    case 'salak':
      r = s ** (1.25 + 0.4 * y) * (1 - 0.41 * y + 0.045 * cos(3 * a));
      bend = 0.21 * y * y;
      break;
    case 'starfruit':
      r = s ** 0.72 * (0.66 + 0.34 * ((ribs + 1) / 2) ** 2.5);
      break;
    case 'cassava':
      r = s ** 0.22 * (0.93 - 0.15 * y + 0.038 * cos(a * 6 + 3 * y));
      bend = 0.165 * y ** 2;
      break;
    case 'ginger':
      r = s ** 0.38 * (0.93 + 0.072 * sin(15 * y + a) + 0.047 * sin(38 * y));
      bend = 0.32 * sin(3 * y);
      break;
    case 'cherimoya':
      r = s ** 0.82 * (1 + 0.16 * y + 0.041 * ribs);
      break;
    case 'pitaya': case 'yellow': case 'kiwano':
      r = s ** 0.77 * (1 - 0.065 * y + 0.039 * ribs);
      break;
    case 'coconut':
      r = s ** 0.84 * (1 - 0.056 * y + 0.061 * cos(3 * a + y * 0.16));
      break;
    case 'mangosteen': case 'granadilla': case 'passion':
      h *= 1 - 0.115 * abs(y) ** 16;
      break;
    case 'guava':
      r *= 1 + 0.19 * y + 0.037 * cos(3 * a);
      bend = 0.05 * sin(2 * y);
      break;
  }
  r *= 1 + 0.013 * sin(3 * a + 4 * y) + 0.008 * sin(8 * a - 3 * y);
  return [rx * (r * sin(a) + bend), ry * h, rz * r * cos(a)];
}

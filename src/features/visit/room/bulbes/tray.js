// Miss Mignonne. Use the same rim dimensions for the offline packing
// envelope, the cardboard walls and the tensioned sheet above the tubers.
export const tray = { width: 0.112, depth: 0.176, rim: 0.052, rise: 0.023 };
export function sheetHeight(u, v) {
  const x = 2 * u - 1, z = 2 * v - 1;
  return tray.rim + tray.rise * (1 - x ** 6) * (1 - z ** 6);
}

const { max, floor } = Math;
export const meshWidth = 24, meshDepth = 36;

// Stretch one sheet per packing pattern. Each point of the tuber surface
// supports the four surrounding knots. Between contacts the film bridges
// the gaps. The edges stay pinned to the rim.
export function stretchFilm(sample) {
  const stride = meshWidth + 1;
  const support = new Float32Array(stride * (meshDepth + 1)).fill(tray.rim);
  sample(({ x, y, z }) => {
    if (y < tray.rim) return;
    const i = floor((x / tray.width + 0.5) * meshWidth);
    const j = floor((z / tray.depth + 0.5) * meshDepth);
    const k = j * stride + i;
    for (const n of [k, k + 1, k + stride, k + stride + 1]) {
      if (n % stride && n % stride < meshWidth && n > stride && n < meshDepth * stride) {
        support[n] = max(support[n], y + 0.00035);
      }
    }
  });
  const film = support.slice();
  for (let step = 0; step < 64; step++) {
    for (let y = 1; y < meshDepth; y++) for (let x = 1; x < meshWidth; x++) {
      const k = y * stride + x;
      film[k] = max(support[k], (film[k - 1] + film[k + 1] + film[k - stride] + film[k + stride]) / 4);
    }
  }
  // Both the film and its label use these exact grid points.
  return (u, v) => film[Math.round(u * meshWidth) + stride * Math.round(v * meshDepth)];
}

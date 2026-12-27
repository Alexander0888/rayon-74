// Raycasting sees the entire textured triangle, including the space between
// leaflets. Keep just the alpha channel after the first edit with this atlas.
const masks = new WeakMap();

function alphaMask(image) {
  const { width, height } = image;
  let rgba = image.data;
  if (!rgba) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    rgba = context.getImageData(0, 0, width, height).data;
  }
  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[4 * i + 3];
  masks.set(image, alpha);
  return alpha;
}

export function visibleLeaf({ object, uv }) {
  const { map, alphaTest } = object.material;
  const image = map?.image;
  if (!image?.width || !uv || !alphaTest) return true;
  const { width, height } = image;
  const alpha = masks.get(image) ?? alphaMask(image);
  const x = Math.max(0, Math.min(width - 1, Math.floor(uv.x * width)));
  const y = Math.max(0, Math.min(height - 1, Math.floor((map.flipY ? 1 - uv.y : uv.y) * height)));
  return alpha[y * width + x] >= 255 * alphaTest;
}

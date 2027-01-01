import { MathUtils, Vector3 } from 'three';
// Move the softbox with the centre of the arrangement. Its direction
// and the near/far range at rest are exactly the original table values.
export function airborneLight(light) {
  const { key, fill, rim } = light;
  const { shadow } = key;
  const camera = shadow.camera;
  const from = key.position.clone(),
    aim = key.target.position.clone();
  const f0 = fill.position.clone(),
    r0 = rim.position.clone(),
    arm = from.clone().sub(aim);
  const v = new Vector3();
  let last = 0;
  return (time, layout) => {
    if (!time && !last) return;
    last = time;
    const w = MathUtils.smoothstep(time, 0.058, 0.755);
    const radius = MathUtils.lerp(0.108, Math.max(0.386, 0.000554 * layout.w, 0.00066 * layout.h), w);
    const high = w * layout.mid * 0.001;
    v.set(0, high, 0);
    key.target.position.copy(aim).add(v);
    key.position
      .copy(from)
      .add(v)
      .addScaledVector(arm, w * 1.46);
    fill.position.copy(f0).add(v);
    rim.position.copy(r0).add(v);
    camera.left = camera.bottom = -radius;
    camera.right = camera.top = radius;
    camera.far = 0.78 + 1.42 * w;
    camera.updateProjectionMatrix();
  };
}

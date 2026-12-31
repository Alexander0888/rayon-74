import * as T from 'three';

// A soft key, cooler white card and grazing rim. Positions are relative to
// the bowl, not the shop. The small shadow volume follows moving packaging.
export function lightTable(scene, environment, quality = true) {
  scene.environment = environment;
  scene.environmentIntensity = 0.3;
  const sky = new T.HemisphereLight(0xfff6e1, 0xb39888, 0.43);
  const key = new T.DirectionalLight(0xfff4dc, 2.98);
  key.position.set(-0.27, 0.297, 0.081);
  key.target.position.set(0, 0.023, 0);
  key.castShadow = true;
  const map = key.shadow;
  map.mapSize.setScalar(quality ? 2048 : 1024);
  Object.assign(map.camera, { left: -0.108, right: 0.108, bottom: -0.108, top: 0.108, near: 0.045, far: 0.78 });
  map.camera.updateProjectionMatrix();
  map.bias = -0.000095;
  map.normalBias = 0.00015;
  map.radius = 3.4;
  map.intensity = 0.88;
  const fill = new T.DirectionalLight(0xdce8ff, 0.44);
  fill.position.set(0.283, 0.098, 0.122);
  const rim = new T.DirectionalLight(0xfff6e9, 1.52);
  rim.position.set(0.085, 0.132, -0.291);
  scene.add(sky, key, key.target, fill, rim);
  return {
    key,
    sky,
    rim,
    fill,
    dispose() {
      map.dispose();
      scene.remove(sky, key, key.target, fill, rim);
    },
  };
}

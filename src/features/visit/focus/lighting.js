import * as THREE from 'three';

const { lerp } = THREE.MathUtils;

// Keep the room's reflections and start with its actual light directions.
// The only moving shadow map covers the object, never the whole store.
export function studioLights(world, scene, { pivot, span, view }, source) {
  scene.environment = world.environment;
  scene.environmentIntensity = world.environmentIntensity;
  scene.fog = world.fog;
  const ambient = world.children.find((n) => n.isHemisphereLight);
  const sky = ambient.clone();
  const [sun, bounce] = world.children.filter((n) => n.isDirectionalLight);
  const key = sun.clone(), fill = bounce.clone();
  // Retain the original light count so Three can reuse the tour's
  // material programs. Replace a spot outside the subject's range.
  const home = new THREE.Vector3().setFromMatrixPosition(source.matrixWorld);
  const points = world.children.filter((n) => n.isPointLight);
  const unused = points.find((n) => n.distance && n.position.distanceTo(home) > n.distance + span);
  const spots = points.filter((n) => n !== unused).map((n) => ({ light: n.clone(), power: n.intensity }));
  const rim = new THREE.PointLight(0xffedc7, 0);
  const original = (light) => light.position.clone().sub(light.target.position).normalize();
  const direction = (x, y, z) => new THREE.Vector3(x, y, z).normalize().applyQuaternion(view.quaternion);
  const keyStart = original(sun), fillStart = original(bounce);
  const keyEnd = direction(-.98, .85, .45), fillEnd = direction(.63, .22, .92);
  const back = direction(.60, .87, -.93).multiplyScalar(3 * span);
  const shadow = key.shadow;
  shadow.mapSize.setScalar(512);
  Object.assign(shadow.camera, {
    left: -span * .57, right: span * .57, top: span * .57, bottom: -span * .57,
    near: span, far: span * 3,
  });
  shadow.camera.updateProjectionMatrix();
  shadow.bias = -.0004;
  shadow.normalBias = .00135 * span;
  shadow.radius = 3.6;
  key.target = fill.target = pivot;
  scene.add(sky, key, fill, rim, ...spots.map(({ light }) => light));
  let previous, priorSpread = 0;

  function update(t, intensity, onShelf, spread = 0) {
    key.shadow = onShelf ? sun.shadow : shadow;
    const coverage = span * (1 + 2.08 * spread);
    if (priorSpread !== spread) {
      const limit = coverage * .57;
      Object.assign(shadow.camera, {
        left: -limit, right: limit, top: limit, bottom: -limit,
        near: coverage, far: coverage * 3,
      });
      shadow.camera.updateProjectionMatrix();
      shadow.normalBias = .00135 * coverage;
      shadow.radius = 3.6 - 1.45 * spread;
    }
    key.position.lerpVectors(keyStart, keyEnd, t).setLength(coverage * 2).add(pivot.position);
    fill.position.lerpVectors(fillStart, fillEnd, t).normalize().add(pivot.position);
    rim.position.copy(back).multiplyScalar(1 + spread).add(pivot.position);
    key.intensity = lerp(sun.intensity, 1.65 + .83 * intensity, t);
    fill.intensity = lerp(bounce.intensity, .28 + .31 * intensity, t) * (1 - .3 * spread);
    rim.intensity = 1.28 * back.lengthSq() * intensity * t * (1 + spread) ** 2;
    for (const { light, power } of spots) light.intensity = power * (1 - t);
    shadow.intensity = lerp(.52, .72, t);
    sky.intensity = lerp(ambient.intensity, .38, t) * (1 - .35 * spread);
    scene.environmentIntensity = world.environmentIntensity + t * (.09 + .11 * spread) * intensity;
    const changed = !shadow.map || previous !== t || priorSpread !== spread;
    priorSpread = spread;
    previous = t;
    return changed;
  }
  return { update, dispose: () => shadow.dispose() };
}

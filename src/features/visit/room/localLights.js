import { ShaderChunk } from 'three';

// The aisle lights have finite reach. Three's attenuation already gives
// exactly zero beyond it, but the standard shader still evaluates the BRDF.
const pointLights = ShaderChunk.lights_fragment_begin.replace(
  /(getPointLightInfo\( pointLight,[\s\S]*?)(RE_Direct\( directLight, [^;]+;)/,
  '$1if (directLight.visible) { $2 }',
);

export function skipDarkLights(scene) {
  const originals = new Map();
  scene.traverse(({ material }) => {
    if (!material?.isMeshStandardMaterial || originals.has(material) || material.userData.crateMaterialId != null) return;
    originals.set(material, [material.onBeforeCompile, material.customProgramCacheKey]);
    const setup = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '-local-lights';
    material.onBeforeCompile = function (shader, renderer) {
      setup.call(this, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', pointLights);
    };
  });
  return () => {
    for (const [material, [setup, key]] of originals) {
      material.onBeforeCompile = setup;
      material.customProgramCacheKey = key;
    }
  };
}

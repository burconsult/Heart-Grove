import { Vector3, type Material } from 'three';

export type WaterTest = (x: number, z: number) => boolean;

/** World-space rings live on the water shader so they stop at the actual
 * shore. No extra planes, sorting, or additional draws on dry land. */
export function waterSteps(material: Material, painted = false) {
  const prepare = material.onBeforeRender, compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const wake = {value: new Vector3(0, 0, 2)};
  material.customProgramCacheKey = () => key + ':water-steps';
  material.onBeforeRender = function(renderer, scene, camera, geometry, object, group) {
    prepare.call(this, renderer, scene, camera, geometry, object, group);
    const step = scene.userData.season?.waterStep;
    if (step) wake.value.copy(step);
    else wake.value.z = 2;
  };
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.stepWave = wake;
    if (!painted) {
      shader.vertexShader = 'varying vec2 vStepWorld;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', '#include <project_vertex>\n vStepWorld = (modelMatrix * vec4(transformed, 1.)).xz;',
      );
    }
    const output = painted ? 'gl_FragColor=vec4(color,' : '#include <opaque_fragment>';
    shader.fragmentShader = (painted ? '' : 'varying vec2 vStepWorld;\n') + 'uniform vec3 stepWave;\n' +
      shader.fragmentShader.replace(output, `
        if (stepWave.z < .78) {
          float waveAge = stepWave.z;
          float edge = length(${painted ? 'wPosition.xz' : 'vStepWorld'} - stepWave.xy) - .07 - .94 * waveAge;
          float ring = 1. - smoothstep(.004, .035 + fwidth(edge), abs(edge));
          ring += .5 * (1. - smoothstep(.0, .026 + fwidth(edge), abs(edge + .125)));
          ${painted ? 'color' : 'outgoingLight'} += ring * (1. - smoothstep(.08, .78, waveAge)) * vec3(.28, .43, .38);
        }
        ${output}`);
  };
}

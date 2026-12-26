import { Vector3, type Material } from 'three';
import { waterOptics, waterSun } from './WaterOptics';

export type WaterTest = (x: number, z: number) => boolean;

// Two independent currents bend the light across a shallow, stationary
// gravel bed. Fit the contour width to the pixel footprint when foreshortened.
const streamBed = `
  varying vec2 vStepWorld;
  #ifndef HG_WATER
  vec2 fleck(vec2 q) {
    vec3 a = fract(q.xyx * vec3(.0941,.1129,.1031));
    a += dot(a,a.yzx+31.27);
    return fract((a.xx+a.yz)*a.zy);
  }
  vec2 creek(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(fleck(i),fleck(i+vec2(1.,0.)),f.x),
               mix(fleck(i+vec2(0.,1.)),fleck(i+1.),f.x),f.y);
  }
  vec3 shallows(vec3 base, vec2 p, vec2 current, float time, float depth) {
    vec2 rise=creek(p*1.74-current*time*.31);
    vec2 wave=creek(p.yx*3.81+1.47*rise+vec2(.08,-.24)*time);
    vec2 gravel=creek(p*13.+wave*.56);
    float stones=smoothstep(.34,.83,gravel.x)*(.23+.71*gravel.y);
    float fine=1.-smoothstep(.041,.21,length(fwidth(p)));
    float caustic=waterFocus(p+(wave-.5)*.05,.095+.63*depth,time);
    vec3 bottom=base*(.61+.32*rise.y+.23*wave.x);
    bottom+=vec3(.096,.118,.079)*stones*fine*(1.-.69*depth);
    bottom+=waterKey*vec3(.121,.198,.192)*caustic*(1.-.29*depth);
    return bottom+vec3(.024,.06,.072)*rise.x;
  }
  #endif
`;

/** World-space rings live on the water shader so they stop at the actual
 * shore. No extra planes, sorting, or additional draws on dry land. */
export function waterSteps(material: Material, painted = false) {
  waterSun(material);
  const prepare = material.onBeforeRender, compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const wake = {value: new Vector3(0, 0, 2)};
  const tide = {value: 0};
  material.customProgramCacheKey = () => key + ':water-steps';
  material.onBeforeRender = function(renderer, scene, camera, geometry, object, group) {
    prepare.call(this, renderer, scene, camera, geometry, object, group);
    const step = scene.userData.season?.waterStep;
    tide.value = scene.userData.season?.tide?.value ?? 0;
    if (step) wake.value.copy(step);
    else wake.value.z = 2;
  };
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.stepWave = wake;
    shader.uniforms.waterAwake = tide;
    if (!painted) {
      shader.vertexShader = 'varying vec2 vStepWorld;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', '#include <project_vertex>\n vStepWorld = (modelMatrix * vec4(transformed, 1.)).xz;',
      );
    }
    const output = painted ? 'gl_FragColor=vec4(color,' : '#include <opaque_fragment>';
    shader.fragmentShader = `#ifndef HG_WATER\n${waterOptics}\n#endif\n` + (painted ? '' : streamBed) + 'uniform vec3 stepWave; uniform float waterAwake;\n' +
      shader.fragmentShader.replace(output, `
        // Water finish before the footfall
        if (stepWave.z < .78) {
          float waveAge = stepWave.z;
          float edge = length(${painted ? 'wPosition.xz' : 'vStepWorld'} - stepWave.xy) - .07 - .94 * waveAge;
          float w = fwidth(edge);
          float ring = 1. - smoothstep(.004, .029 + w, abs(edge));
          ring += .56 * (1. - smoothstep(.0, .021 + w, abs(edge + .125)));
          float wake = (1. - smoothstep(.08, .78, waveAge)) * (1.-smoothstep(.051,.22,w));
          float trough = 1. - smoothstep(.0, .058 + w, abs(edge + .067));
          ${painted ? 'color' : 'outgoingLight'} *= 1.-.21*trough*wake;
          ${painted ? 'color' : 'outgoingLight'} += ring * wake * vec3(.28, .43, .38);
        }
        ${output}`);
  };
}

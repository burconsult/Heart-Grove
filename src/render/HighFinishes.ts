import { panorama, type Shader } from './FinishTools';
import { scenery } from './LandFinish';
import { portrait } from './PortraitFinish';
import { waterFinish } from './WaterFinish';

const water = ['vista', 'riverbed', 'ripple', 'leaves'];
export const plates = {
  vista: ['vista'], floor: ['floor', 'shale'],
  petals: [], canopy: [],
  stone: ['shale'], bark: ['shale'], woodland: ['shale'],
  pond: water, spring: water, brook: water,
  mantle: ['twill'], cloth: ['twill'], hair: ['silk'], face: [], eyes: [],
};
export type Finish = keyof typeof plates;

export function finishShader(shader: Shader, finish: Finish) {
  const declarations = plates[finish].map(name => `uniform sampler2D hg_${name};`).join('\n');
  let functions = finish === 'floor' ? 'uniform sampler2D hg_contact;' : '';
  if (finish === 'vista') {
    functions = panorama;
    shader.fragmentShader = shader.fragmentShader.replace('float luminance =', `
      float hgAltitude = normalize(vDirection).y;
      // Keep the cloud painting above the pass. Compress the mountain band
      // vertically so the peaks, color break and clouds fit the walking lens.
      vec3 hgHills = hgVista((vMapUv.x+.37)*.5,hgAltitude*1.53);
      float hgLand = 1.-smoothstep(.148,.377,hgAltitude);
      // Let long sweeps of the painted horizon break up the evenly spaced
      // high ridges. The modulation wraps once for every full turn.
      float hgBearing = (vMapUv.x+.37)*3.14159265;
      hgLand *= .50+.50*smoothstep(-.51,.86,sin(4.*hgBearing+.31)+.44*sin(7.*hgBearing));
      vec3 hgTint = mix(vec3(.86),diffuseColor.rgb+vec3(.41),.31);
      diffuseColor.rgb = mix(diffuseColor.rgb,hgHills*hgTint,hgLand*.85);
      float luminance =`);
  } else if (finish === 'pond' || finish === 'spring' || finish === 'brook') {
    functions = waterFinish(shader, finish);
  } else if (['cloth','hair','mantle','face','eyes'].includes(finish)) {
    portrait(shader,finish);
  } else {
    scenery(shader,finish);
  }
  shader.fragmentShader = `${declarations}\nuniform float hg_clock;\n${functions}\n` + shader.fragmentShader;
}

import { season } from './Season';
import {
  BackSide, Color, Vector3,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MirroredRepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
} from 'three';
import { paintSkyline } from './Skyline';
import type { GameSceneId } from './regions/types';

const horizonArt: Record<GameSceneId, string> = {
  hub: 'grove', sunken_garden: 'sunken', cinder_meadow: 'cinder',
  mosslight_hollow: 'mosslight', cloudmill_ridge: 'ridge',
};

export function gardenRandom(seed: number): () => number {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Start decoding while the arch is still opening. Only a single sky is
// queued. Once adopted, its GPU lifetime belongs to the new landscape.
let nextSky: { id: GameSceneId; painting: Texture; ready: boolean } | undefined;

function requestSky(id: GameSceneId) {
  const ticket = { id, ready: false, painting: new TextureLoader().load(
    '/art/' + horizonArt[id] + '-horizon.webp',
    () => { ticket.ready = true; }, undefined, () => { ticket.ready = true; },
  ) };
  return ticket;
}

export function warmHorizon(id: GameSceneId) {
  if (nextSky?.id === id) return;
  nextSky?.painting.dispose();
  nextSky = requestSky(id);
}

export function horizonReady(id: GameSceneId) {
  return nextSky?.id !== id || nextSky.ready;
}

/** One wrapped sky painting. Every direction has land on the horizon, including behind the portals. */
export function createValleySky(id: GameSceneId, hush: { value: number }, festivalDusk?: { value: number },
  clock = {value: 0}, bearing = [12,22,-17]): Mesh<SphereGeometry, MeshBasicMaterial> {
  if (nextSky && nextSky.id !== id) nextSky.painting.dispose();
  const { painting } = nextSky?.id === id ? nextSky : requestSky(id);
  nextSky = undefined;
  painting.wrapS = MirroredRepeatWrapping;
  // The five panoramas are 3:1. Preserve the scale of the brushwork
  // around the equator and keep the ridge just below the single shader sun.
  painting.repeat.set(2, 3.1);
  painting.offset.set(-0.37, id === 'hub' ? -1.26 : -1.12);
  const band = paintSkyline(id, gardenRandom(399 + id.length));
  const dome = makeSkyDome(painting, hush, festivalDusk, id, band, clock, bearing);
  dome.material.addEventListener('dispose', () => band.dispose());
  return dome;
}

function makeSkyDome(texture: Texture, hush: { value: number }, festivalDusk: { value: number } | undefined,
  id: GameSceneId, band: Texture, clock: { value: number }, bearing: number[]) {
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  const material = new MeshBasicMaterial({
    map: texture, side: BackSide, depthWrite: false, fog: true, toneMapped: false,
  });
  material.userData.finish = 'vista';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vDirection;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vDirection = position;');
    shader.fragmentShader = 'varying vec3 vDirection;\n' + shader.fragmentShader;
    shader.uniforms.valleyHush = hush;
    shader.uniforms.tide = season(clock).tide;
    shader.uniforms.gardenTime = clock;
    shader.uniforms.skyline = { value: band };
    shader.uniforms.sunward = { value: new Vector3(bearing[0],0,bearing[2]).normalize() };
    shader.uniforms.daybreak = { value: new Color({hub:'#ffcf96', sunken_garden:'#fff1bb',
      cinder_meadow:'#ff955c', mosslight_hollow:'#89ffe4', cloudmill_ridge:'#ffe1c0'}[id]) };
    shader.fragmentShader = `uniform float gardenTime,tide;
      uniform sampler2D skyline;
      uniform vec3 sunward, daybreak;
` + shader.fragmentShader;
    shader.fragmentShader = 'uniform float valleyHush;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float luminance = dot(diffuseColor.rgb, vec3(.22,.66,.12));
      ${festivalDusk ? `
      vec3 twilight = mix(vec3(.07,.13,.27), vec3(1.,.54,.33), smoothstep(.08,.76,luminance));` : `
      vec3 twilight = mix(vec3(.056,.09,.19),vec3(.42,.54,.77),luminance);
      twilight += vec3(.31,.17,.08)*smoothstep(.50,.90,luminance);`}
      diffuseColor.rgb = mix(diffuseColor.rgb,twilight,valleyHush);
      vec3 ray = normalize(vDirection);
      ${id==='cloudmill_ridge'?`
        float bank=ray.y+.055*sin(ray.x*9.+gardenTime*.15)+.023*sin(ray.z*28.);
        float clearing=smoothstep(.04,.53,tide-.19*ray.x);
        float cloud=smoothstep(.01,.16,bank)*(1.-smoothstep(.34,.63,bank));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.66,.81),cloud*.75*(1.-clearing));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.48,.85),clearing*cloud*.44);`:''}
      // Fade the clamped edge of the panorama into a painted, cooler zenith.
      float vault = smoothstep(.34,.65,ray.y);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.12,.29,.52)*(.93-.51*valleyHush),vault*.84);
      ${id !== 'hub' ? `
        float altitude = ${id === 'cinder_meadow' ? '.209' : '.295'};
        vec3 pole = normalize(sunward + vec3(0.,altitude,0.));
        float sunDist = length(ray-pole);
        float opening = 1.-.75*valleyHush;
        float halo = exp(-sunDist*4.5) + 1.15*exp(-sunDist*24.);
        diffuseColor.rgb += daybreak*opening*(halo*.64 + 1.6*(1.-smoothstep(.026,.03,sunDist)));
      ` : ''}
      ${id === 'mosslight_hollow' ? `
        // Silk curtains over the spruce tops; no drifting when motion is reduced.
        float fold = ray.x*9.+ray.z*5.+gardenTime*.084;
        float drape = ray.y-.244-.057*sin(fold)-.024*sin(2.8*fold);
        vec3 silk = mix(vec3(.36,.11,.61),daybreak,.5+.5*cos(fold));
        diffuseColor.rgb += silk*.24*exp(-10.*abs(drape))*(.77+.23*sin(14.*fold));
      ` : ''}
    `);
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = vec4(mat3(viewMatrix) * transformed, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      gl_Position.z = gl_Position.w * 0.999999;
    `);
    if (festivalDusk) {
      shader.uniforms.festivalDusk = festivalDusk;
      shader.fragmentShader = 'uniform float festivalDusk;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          vec3 dir = normalize(vDirection);
          // Dawn above the pass. Centre and falloff are angular so the sun
          // remains fixed in the landscape while the camera travels.
          vec3 sun = normalize(vec3(.22,.225,-1.));
          float d = length(dir - sun);
          float sunbeam = exp(-d * 5.0);
          diffuseColor.rgb += (sunbeam * .67 + exp(-d*24.) * 1.45) * vec3(1.,.61,.25) * (1.-festivalDusk);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1.6,1.4,.97),(1.-smoothstep(.027,.03,d))*(1.-festivalDusk));
          if (festivalDusk > 0.001) {
            float height = smoothstep(-.04, .40, dir.y);
            float cloud = dot(diffuseColor.rgb, vec3(.22, .66, .12));
            vec3 shade = mix(vec3(.066,.04,.126), vec3(.009,.022,.087), height);
            vec3 peach = mix(vec3(.55,.22,.27), vec3(.056,.086,.22), height);
            vec3 evening = mix(shade, peach, pow(clamp(cloud,0.,1.), .72));

            // A thin first crescent and a few fixed stars above the painted ridgeline.
            vec3 moon = normalize(vec3(-.65,.26,-.69));
            vec3 east = normalize(cross(moon, vec3(0.,1.,0.)));
            vec2 lunar = vec2(dot(dir,east),dot(dir,cross(east,moon)));
            float lunarDistance = length(lunar);
            float face = 1.-smoothstep(.031,.033,lunarDistance);
            float shadow = smoothstep(.027,.03,length(lunar - vec2(.012,.008)));
            evening += step(.97,dot(dir,moon)) * (face * shadow * vec3(1.85,1.63,1.12)
              + exp(-lunarDistance*31.) * vec3(.16,.12,.078));
            vec2 cell = vec2(atan(dir.x,-dir.z), asin(clamp(dir.y,-1.,1.))) * vec2(26.,30.);
            vec2 grid = floor(cell);
            float star = fract(sin(dot(grid,vec2(127.1,311.7)))*43758.5453);
            vec2 offset = .24 + .52 * fract(sin(vec2(dot(grid,vec2(33.7,78.2)),dot(grid,vec2(52.4,161.9))))*13879.53);
            float glint = 1. - smoothstep(.018,.085,length(fract(cell)-offset));
            evening += step(.91,star) * glint * smoothstep(.09,.33,dir.y) * vec3(.80,.84,.98);
            diffuseColor.rgb = mix(diffuseColor.rgb, evening, festivalDusk);
          }
        `);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      // SphereGeometry's U runs continuously around the dome. Use the unscaled
      // azimuth, not the mirrored painting coordinates. Avoid derivative seams.
      vec2 slopeUV = vec2((vMapUv.x+.37)*.5,ray.y*2.55);
      // Two extra escarpments behind the painted treeline. Integer
      // harmonics keep the panorama seam closed at every bearing.
      float theta=slopeUV.x*6.2831853;
      float teeth=.056*abs(sin(6.*theta))+.032*sin(13.*theta)+.012*cos(41.*theta);
      float skylineY=normalize(vDirection).y;
      float ridgeHeight=${id==='cloudmill_ridge'?'.19':'.125'}+teeth;
      float farBank=smoothstep(-.002,.004,ridgeHeight-skylineY);
      float nearBank=smoothstep(-.002,.004,ridgeHeight*.56+.024*sin(17.*theta)-skylineY);
      outgoingLight=mix(outgoingLight,vec3(.32,.41,.57),farBank*.34);
      outgoingLight=mix(outgoingLight,vec3(.18,.27,.37),nearBank*.41);
      vec4 ridge = texture2D(skyline,slopeUV);
      outgoingLight = mix(outgoingLight,ridge.rgb,ridge.a*(.64-.22*valleyHush)${festivalDusk ? "*(1.-.77*festivalDusk)" : ""});
      #include <opaque_fragment>`);
    // Match the last hill to the base of the painting, in the same output
    // colour space as the scene fog. The zenith keeps its original contrast.
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        float horizon = 1. - smoothstep(-.024, .145, normalize(vDirection).y);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, .78 * horizon);
      #endif
    `);
  };
  material.customProgramCacheKey = () => 'valley-sky-' + id + Boolean(festivalDusk);
  const sky = new Mesh(new SphereGeometry(1, 64, 32), material);
  sky.frustumCulled = false;
  sky.renderOrder = 3;
  sky.name = 'Painted valley horizon';
  return sky;
}

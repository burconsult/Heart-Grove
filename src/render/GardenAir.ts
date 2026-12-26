import {
  Color, Data3DTexture, LinearFilter, MathUtils, Matrix4, NearestFilter, NoBlending, RedFormat, RepeatWrapping,
  ShaderMaterial, Uniform, Vector2, Vector3, Vector4, WebGLRenderTarget,
  type DepthTexture, type DirectionalLight, type PointLight, type Scene, type Texture, type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { gardenRandom } from './ValleySky';
import type { GardenRestoration } from './GardenRestoration';

// One 32 KiB, periodic 3D density field. Interpolate in three dimensions
// so that a rising lens sees around a wisp instead of through a flat card.
export function airDensity() {
  const size = 32;
  const random = gardenRandom(1975);
  const values = new Float32Array(size ** 3);
  for (const n of [4, 8, 16]) {
    const noise = Float32Array.from({ length: n ** 3 }, () => random());
    const sample = (x: number, y: number, z: number) => noise[(z % n * n + y % n) * n + x % n];
    const weight = 4 / n;
    const grid = Array.from({length:size}, (_,i) => {
      const t = i * n / size, f = t - Math.floor(t);
      return { cell: Math.floor(t), blend: f*f*(3-2*f) };
    });
    let at = 0;
    for (const {cell:z,blend:c} of grid) for (const {cell:y,blend:b} of grid) {
      for (const {cell:x,blend:a} of grid) {
        const slice = (k: number) =>
          (1-b) * ((1-a)*sample(x,y,k) + a*sample(x+1,y,k)) +
          b * ((1-a)*sample(x,y+1,k) + a*sample(x+1,y+1,k));
        values[at++] += weight * ((1-c)*slice(z) + c*slice(z+1));
      }
    }
  }
  const data = Uint8Array.from(values, v => Math.round(v * (255/1.75)));
  const texture = new Data3DTexture(data, size, size, size);
  texture.format = RedFormat;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  texture.name = 'Valley mist density';
  return texture;
}

// The march depends only on the depth and light maps from THIS frame.
// The ray is parameterised by metres, independent of field of view or an
// asymmetric conversation lens. Stop on the first opaque surface.
const integrate = `
  uniform highp sampler2D clearingDepth;
  uniform highp sampler2DShadow sunDepth;
  uniform highp sampler3D wisps;
  uniform sampler2D openings;
  uniform mat4 toShadow;
  uniform mat3 viewToGarden;
  uniform vec4 frustum;
  uniform vec2 offAxis;
  uniform vec3 lens;
  uniform vec4 sunlight;
  uniform vec4 atmosphere;
  uniform vec4 lamp;
  uniform vec3 siteX, siteZ, remaining;
  uniform vec4 bank;
  varying vec2 vUv;

  void main() {
    float z = 1./mix(frustum.z,frustum.w,texture2D(clearingDepth,vUv).r);
    vec3 direction = viewToGarden * vec3((vUv*2.-1.+offAxis)*frustum.xy,-1.);
    float lengthScale = length(direction);
    direction /= lengthScale;
    const int count = 22;
    float distanceToHit = min(32.,z*lengthScale);
    float stride = distanceToHit / float(count);
    // Fixed sub-step offset. Adjacent rays test different parts of a
    // railing or a branch with no frame noise and no history on a cut.
    float sub = fract(52.9829189 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 start = lens + direction*stride*sub;
    vec3 delta = direction*stride;
    // Directional projection is orthographic; take the matrix out of the loop.
    vec3 shadowStart = (toShadow*vec4(start,1.)).xyz;
    vec3 shadowStep = (toShadow*vec4(delta,0.)).xyz;
    vec2 gapStart = (start.xz-start.y*sunlight.xy)*sunlight.z + vec2(.0024,.0015)*sunlight.w;
    vec2 gapStep = (delta.xz-delta.y*sunlight.xy)*sunlight.z;
    float cone = clamp(log2(1.+length(gapStep)*102.),1.,4.);
    vec3 breeze = vec3(.0043,-.0013,.0022)*sunlight.w;
    float transmittance = 1.;
    float sun = 0.;
    float local = 0.;
    for (int i=0;i<count;i++) {
      float t = float(i);
      vec3 p = start + delta*t;
      float n = textureLod(wisps,p*vec3(.041,.109,.041)+breeze,0.).r;
      float height = max(.0,p.y);
      float density = (.10+.90*exp2(-height*atmosphere.y)) * (.42+1.18*n);
      density += atmosphere.z * smoothstep(.37,.78,n) * (1.-smoothstep(.1,2.67,height));
      // Low clouds belong to the three repair sites. They open in the
      // same order as the flower beds, with no billboard intersections.
      if (bank.x > 0. && height < 4.) {
        vec3 dx = p.x-siteX, dz = p.z-siteZ;
        vec3 r = max(vec3(0.),1.-(dx*dx+dz*dz)*bank.w);
        float level = (p.y - bank.y - (n-.5)*1.47) * bank.z;
        float veil = max(0.,1.-level*level);
        density += bank.x * dot(remaining,r*r) * veil*veil
          * (.26+.74*smoothstep(.27,.74,n)) * smoothstep(1.,4.,(t+sub)*stride);
      }
      // Fraction of this ray scattered or absorbed in the current segment.
      float segment = exp2(-1.442695*stride*atmosphere.x*density);
      float scatter = transmittance*(1.-segment);
      transmittance *= segment;
      vec3 light = shadowStart + shadowStep*t;
      float edge = max(abs(light.x-.5),abs(light.y-.5));
      float projected = texture(sunDepth,vec3(light.xy,light.z-.00023));
      float visible = mix(projected,1.,smoothstep(.472,.5,edge));
      float gap = textureLod(openings,gapStart+gapStep*t,cone).r;
      sun += scatter * visible * mix(1.,smoothstep(.11,.88,gap),atmosphere.w);
      if (lamp.w > 0.) {
        vec3 offset = p-lamp.xyz;
        local += scatter * lamp.w * exp2(-.47*dot(offset,offset));
      }
    }
    // Scale the three low-range terms for an ordinary RGBA8 attachment.
    // Alpha carries hit distance for the depth-aware resolve.
    gl_FragColor=vec4(1.24*(1.-transmittance),1.67*sun,11.*local,distanceToHit/32.);
  }`;

// Limit the atmosphere cost on retina and ultrawide screens. One additional
// fullscreen triangle, not a second pass through the scene geometry.
export function airSize(width: number, height: number) {
  const scale = Math.min(.5, Math.sqrt(350000 / Math.max(1,width*height)));
  return [Math.max(1, Math.floor(width*scale)), Math.max(1, Math.floor(height*scale))];
}

export function airProfile(out: Vector4, scene: Scene) {
  const {gardenId, gardenLight, festivalDusk} = scene.userData;
  const dusk = festivalDusk?.value ?? 0;
  const cold = 1 - (gardenLight ?? 1);
  if (gardenId === 'mosslight_hollow') return out.set(.009+.005*cold, .35, 1.33, .86);
  if (gardenId === 'sunken_garden') return out.set(.006+.005*cold, .42, 1.23, .73);
  if (gardenId === 'cinder_meadow') return out.set(.005+.004*cold, .38, .68, .26);
  if (gardenId === 'cloudmill_ridge') return out.set(.0042+.004*cold, .33, .68, .15);
  return out.set((.0061+.0041*cold)*(1.-.16*dusk),.39,.98, .83);
}

// A player's repair can start a wave away from the centre of the bed.
// Delay the clearing by its travel time. An immediate restore or reduced
// motion settles all three fronts without needing another animation clock.
export class MistBanks {
  readonly x = new Vector3();
  readonly z = new Vector3();
  readonly remaining = new Vector3();
  readonly profile = new Vector4();

  set(origin: Vector3, id: string, growth?: GardenRestoration) {
    this.remaining.setScalar(0);
    this.profile.setScalar(0);
    if (!growth) return;
    for (let i=0;i<3;i++) {
      const site = growth.centers[i], wave = growth.fronts[i];
      const lag = Math.min(3,Math.hypot(wave.x-site.x,wave.y-site.y)*.17);
      this.x.setComponent(i,origin.x+site.x);
      this.z.setComponent(i,origin.z+site.y);
      this.remaining.setComponent(i,1-MathUtils.smoothstep(wave.z-lag,0,5.2));
    }
    if (!this.remaining.lengthSq()) return;
    // Density boost, height, inverse thickness and inverse radius squared.
    if (id==='hub') this.profile.set(12.6,.69,.92,.019);
    else if (id==='sunken_garden') this.profile.set(14.5,.61,.93,.021);
    else if (id==='mosslight_hollow') this.profile.set(12.7,.61,.99,.022);
    else if (id==='cinder_meadow') this.profile.set(13.4,.89,.71,.029);
    else this.profile.set(15.3,.81,.885,.022);
  }
}

export class GardenAir {
  private readonly target = new WebGLRenderTarget(1,1,{
    depthBuffer:false, minFilter:NearestFilter, magFilter:NearestFilter,
  });
  private readonly field = airDensity();
  private readonly quad: FullScreenQuad;
  private readonly sunDepth = new Uniform<DepthTexture|null>(null);
  private readonly toShadow = new Matrix4();
  private readonly profile = new Vector4();
  private readonly lamp = new Vector4();
  private readonly anchor = new Vector3();
  private readonly sites = new MistBanks();
  readonly illuminant = new Color();
  readonly texture = this.target.texture;
  readonly size = new Vector2(1,1);

  constructor(depth: DepthTexture, canopy: Texture, shared: Map<string,Uniform>) {
    this.texture.name = 'Garden light transport';
    this.quad = new FullScreenQuad(new ShaderMaterial({
      depthTest:false, depthWrite:false, blending:NoBlending, toneMapped:false,
      uniforms: {
        clearingDepth: new Uniform(depth), sunDepth:this.sunDepth,
        toShadow: new Uniform(this.toShadow), openings:new Uniform(canopy),
        wisps:new Uniform(this.field), atmosphere:new Uniform(this.profile),
        siteX:new Uniform(this.sites.x), siteZ:new Uniform(this.sites.z),
        remaining:new Uniform(this.sites.remaining), bank:new Uniform(this.sites.profile),
        lamp:new Uniform(this.lamp), viewToGarden:shared.get('viewToGarden')!,
        frustum:shared.get('frustum')!, offAxis:shared.get('offAxis')!,
        lens:shared.get('lens')!, sunlight:shared.get('sunlight')!,
      },
      vertexShader:`varying vec2 vUv;
        void main() { vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader:integrate,
    }));
  }

  setSize(width: number, height: number) {
    const [w,h] = airSize(width,height);
    this.target.setSize(w,h);
    this.size.set(w,h);
  }

  draw(renderer: WebGLRenderer, scene: Scene) {
    const rig = scene.userData.lightingRig;
    const sun: DirectionalLight | undefined = rig?.sun;
    const depth = sun?.shadow.map?.depthTexture;
    if (!sun?.visible || !sun.castShadow || !depth?.compareFunction || !renderer.shadowMap.enabled) return false;
    const {festivalDusk, gardenId, restoration} = scene.userData;
    this.sites.set(sun.target.position,gardenId,restoration);
    // Reuse one local scatter term. The wick yields to the light in the
    // trunk at the festival. Fade out at the handoff to avoid a moving glow.
    const dusk = festivalDusk?.value ?? 0;
    const source: PointLight | undefined = dusk > .5 ? rig.heartGlow : scene.userData.wickLight;
    if (source?.visible) {
      const strength = dusk>.5 ? 2*dusk-1 : Math.min(1,source.intensity*.166)*(1.-2*dusk);
      this.anchor.setFromMatrixPosition(source.matrixWorld);
      this.lamp.set(this.anchor.x,this.anchor.y,this.anchor.z,strength);
      this.illuminant.copy(source.color).multiplyScalar(dusk>.5 ? 2.95 : 2.17);
    } else this.lamp.w = 0;
    airProfile(this.profile,scene);
    this.sunDepth.value = depth;
    this.toShadow.copy(sun.shadow.matrix);
    const saved = renderer.getRenderTarget();
    const face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
    try {
      renderer.setRenderTarget(this.target);
      this.quad.render(renderer);
    } finally {
      renderer.setRenderTarget(saved,face,level);
      this.sunDepth.value = null;
    }
    return true;
  }

  dispose() {
    this.target.dispose();
    this.quad.material.dispose();
    this.quad.dispose();
    this.field.dispose();
  }
}

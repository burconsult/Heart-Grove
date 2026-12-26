import { BlendFunction, Effect, type BloomEffect } from 'postprocessing';
import { paintCanopy, throughCanopy } from './CanopyLight';
import { GardenAir } from './GardenAir';
import { Matrix3, Uniform, Vector2, Vector3, Vector4, type DepthTexture, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';

// The scene color and its resolved depth are already together on the first
// pass. Read both before the final screen write. No normals pass, temporal
// jitter, reprojection, or silhouettes left over from the previous garden.
const contactLight = `
  uniform highp sampler2D clearingDepth;
  uniform vec4 frustum;
  uniform vec3 air;
  ${throughCanopy}

  float metres(vec2 st) {
    return 1.0 / mix(frustum.z, frustum.w, texture2D(clearingDepth, st).r);
  }
  vec3 spanAt(vec2 st, vec2 offset, vec3 ray, float d) {
    float q = metres(st+offset);
    return (q-d)*ray + vec3(2.*offset*frustum.xy*q,0.);
  }
  // At a hem, a leaf or an eyelid the other half of the 2x2 quad
  // can be the sky. Use the neighbour that belongs to this surface.
  vec3 tangentAt(vec2 st, vec2 pixel, vec3 ray, float d) {
    vec3 left = -spanAt(st,-pixel,ray,d);
    vec3 right = spanAt(st,pixel,ray,d);
    return abs(left.z) < abs(right.z) ? left : right;
  }
  float contact(vec2 st, float d, vec3 ray, vec3 N, vec2 delta, float reach) {
    if (any(greaterThan(abs(st+delta-.5),vec2(.5)))) return 0.;
    vec3 span = spanAt(st,delta,ray,d);
    float l2 = dot(span,span);
    float cosine = dot(N,span)*inversesqrt(l2+.000018);
    float weight = max(0., 1.-l2/(reach*reach));
    return max(0.,cosine-.108) * weight*weight;
  }
  vec3 undergrowth(vec3 c, vec2 st) {
    float d = metres(st);
    vec3 ray = vec3((2.*st-1.+offAxis) * frustum.xy,-1.);
    vec3 p = ray*d;
    vec3 dx = dFdx(p), dy = dFdy(p);
    if (d < 23.) {
      vec2 slopeLimit = 5.*d*texelSize*frustum.xy;
      if (abs(dx.z)>slopeLimit.x) dx=tangentAt(st,vec2(texelSize.x,0.),ray,d);
      if (abs(dy.z)>slopeLimit.y) dy=tangentAt(st,vec2(0.,texelSize.y),ray,d);
      vec3 N = cross(dx,dy);
      N *= inversesqrt(max(1.e-18, dot(N,N)));
      float reach = clamp(.106 + .052*d, .155, .64);
      vec2 span = min(vec2(.082),.5*reach/(d*frustum.xy));
      float a = 0.;
      vec2 axis = vec2(.808,.589);
      // Alternate three short and three long diameters. The shorter
      // contacts catch folds, the wider ones ground feet and tree roots.
      for (int i=0; i<6; i++) {
        vec2 delta = span*axis*(.079+.055*float(i)+.275*float(i%2));
        a += contact(st,d,ray,N,delta,reach);
        a += contact(st,d,ray,N,-delta,reach);
        axis = mat2(-.7374,.6755,-.6755,-.7374) * axis;
      }
      // Shade indirect light. Don't paint occlusion onto the wick, bright
      // speculars or a lens glow over a darker surface.
      float light = dot(c,vec3(.22,.68,.1));
      float indirect = 1.-.86*smoothstep(.25,1.07,light);
      float pocket = min(.465,a*.151) * (1.-smoothstep(11.,23.,d)) * indirect;
      c *= vec3(1.)-vec3(1.,.95,.83)*pocket;
    }
    return filteredLight(c,ray,d,st);
  }
`;

// EffectPass is toneMapped=false. Unlike the direct canvas path the scene
// texture is still linear here. Apply Three's own ACES transform once, after
// the atmosphere and bloom, before EffectPass encodes the display colour.
const exposure = `
  #include <tonemapping_pars_fragment>
  uniform vec4 grade;
  uniform sampler2D bloomMap;
  uniform float glow;
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = inputColor.rgb;
    if (any(isnan(c)) || any(isinf(c))) c = vec3(.03);
    c = max(c, vec3(0.));
    #ifdef GROVE_DEPTH
      c = undergrowth(c,uv);
    #endif
    vec3 bloom = texture2D(bloomMap,uv).rgb;
    if (!any(isnan(bloom)) && !any(isinf(bloom))) c += max(bloom,vec3(0.)) * glow;
    vec2 edge = (uv - .5) * 2.;
    c *= grade.x * (1. - grade.w * smoothstep(.36,1.94,dot(edge,edge)));
    float light = dot(c,vec3(.2126,.7152,.0722));
    float shadow = 1. - smoothstep(.0,.235,light);
    c *= mix(vec3(1.032,1.006,.986),vec3(.934,.994,1.102),shadow);
    // A small toe lift keeps the forest path and faces legible at night.
    c += vec3(.004,.006,.010) * shadow;
    float gray = dot(c,vec3(.2126,.7152,.0722));
    c = max(vec3(0.), mix(vec3(gray), c, grade.y));
    // ACES steers a saturated red toward yellow and then white as it
    // rolls off. Return the pigment's hue to diffuse highlights at the
    // mapped peak, still letting the hottest glints approach white.
    vec3 film = ACESFilmicToneMapping(min(c,vec3(64.)));
    float peak = max(c.r,max(c.g,c.b));
    float white = max(film.r,max(film.g,film.b));
    float keep = smoothstep(.16,1.01,peak) * grade.z / (1.+.16*max(0.,peak-1.2));
    film = mix(film, c * (white/max(.0001,peak)), keep);
    outputColor = vec4(film,inputColor.a);
  }
`;

export class ValleyExposure extends Effect {
  readonly grade = new Vector4(1,1,.58,.24);
  private readonly frustum = new Vector4();
  private readonly viewToGarden = new Matrix3();
  private readonly lens = new Vector3();
  private readonly subject = new Vector4();
  private readonly offAxis = new Vector2();
  private readonly sunlight = new Vector4();
  private readonly shade = new Vector4();
  private readonly shaftTint = new Vector3();
  private readonly canopy?: ReturnType<typeof paintCanopy>;
  private readonly air = new Vector3();
  private readonly volume?: GardenAir;
  private readonly volumeEnabled = new Uniform(0);
  private scene?: Scene;

  constructor(bloom: BloomEffect, depth?: DepthTexture) {
    const grade = new Uniform(new Vector4());
    const uniforms = new Map<string, Uniform>([
      ['grade',grade], ['bloomMap',new Uniform(bloom.texture)],
      ['glow',bloom.uniforms.get('intensity')!],
    ]);
    if (depth) uniforms.set('clearingDepth',new Uniform(depth));
    super('ValleyExposure', (depth ? contactLight : '')+exposure, {
      blendFunction: BlendFunction.SRC,
      uniforms, defines: depth ? new Map([['GROVE_DEPTH','1']]) : undefined,
    });
    grade.value = this.grade;
    if (depth) {
      uniforms.set('frustum',new Uniform(this.frustum));
      this.canopy = paintCanopy();
      uniforms.set('canopy',new Uniform(this.canopy));
      uniforms.set('viewToGarden',new Uniform(this.viewToGarden));
      uniforms.set('offAxis',new Uniform(this.offAxis));
      uniforms.set('lens',new Uniform(this.lens));
      uniforms.set('subject',new Uniform(this.subject));
      uniforms.set('sunlight',new Uniform(this.sunlight));
      uniforms.set('shaftTint',new Uniform(this.shaftTint));
      uniforms.set('shade',new Uniform(this.shade));
      uniforms.set('air',new Uniform(this.air));
      this.volume = new GardenAir(depth,this.canopy,uniforms);
      uniforms.set('aerial',new Uniform(this.volume.texture));
      uniforms.set('grid',new Uniform(this.volume.size));
      uniforms.set('lantern',new Uniform(this.volume.illuminant));
      uniforms.set('volumeEnabled',this.volumeEnabled);
    }
  }

  frame(camera: PerspectiveCamera, scene: Scene) {
    this.scene = scene;
    camera.updateWorldMatrix(true,false);
    const m = camera.projectionMatrix.elements;
    this.frustum.set(1/m[0], 1/m[5], 1/camera.near, 1/camera.far);
    this.viewToGarden.setFromMatrix4(camera.matrixWorld);
    this.lens.setFromMatrixPosition(camera.matrixWorld);
    this.offAxis.set(m[8],m[9]);
    const focus = camera.userData.gardenFocus;
    if (focus) this.subject.copy(focus);
    else this.subject.w = 0;
    const { lightingRig, gardenId, canopyClock, festivalDusk } = scene.userData;
    const sun = lightingRig?.sun;
    if (sun) {
      const height = Math.max(1,sun.position.y-sun.target.position.y);
      const dusk = festivalDusk?.value ?? 0;
      const open = gardenId === 'cinder_meadow' || gardenId === 'cloudmill_ridge';
      const shaded = gardenId === 'mosslight_hollow';
      const intensity = 1.-.875*dusk;
      this.sunlight.set((sun.position.x-sun.target.position.x)/height,
        (sun.position.z-sun.target.position.z)/height, open ? .031 : .058, canopyClock?.value ?? 0);
      this.shade.set((open ? .42 : .68) * intensity, open ? 3.2 : 1.12,
        (shaded ? 1.11 : open ? .68 : .96) * intensity, 1.-(scene.userData.gardenLight ?? 1));
      this.shaftTint.set(sun.color.r,sun.color.g,sun.color.b);
      if (shaded) this.shaftTint.set(.34,1.,.83);
    } else this.shade.set(0,0,0,0);
    const fog = scene.fog?.color;
    if (fog) this.air.set(fog.r, fog.g, fog.b);
    else this.air.set(0,0,0);
  }

  override setSize(width: number, height: number): void {
    this.volume?.setSize(width,height);
  }

  // EffectPass calls this after the opaque pass updates the shadow map,
  // including the very first frame and the first frame after a portal.
  override update(renderer: WebGLRenderer): void {
    this.volumeEnabled.value = this.volume && this.scene && this.volume.draw(renderer,this.scene) ? 1 : 0;
  }

  override dispose(): void {
    this.volume?.dispose();
    this.scene = undefined;
    super.dispose();
  }
}

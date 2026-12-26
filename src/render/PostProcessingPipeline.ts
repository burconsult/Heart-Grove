import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass } from 'postprocessing';
import { DepthTexture, HalfFloatType, UnsignedByteType, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import { ValleyExposure } from './ValleyExposure';

export class PostProcessingPipeline {
  private composer!: EffectComposer;
  private renderPass!: RenderPass;
  private bloom!: BloomEffect;
  private exposure!: ValleyExposure;
  private scene?: Scene;
  private healingProgress = 0;
  private localLight = 0;
  private bloomIntensityScale = 1;
  private bloomThresholdLift = 0;
  private reducedMotion = false;
  private full = false;
  private hdr = false;

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly camera: PerspectiveCamera,
  ) {}

  // Keep Low and Economy off the floating-point and sampled-depth paths.
  // Allocate only on tier changes, never on a visit to a different valley.
  setDetail(full: boolean, samples: number): void {
    if (this.composer && full === this.full) return;
    this.composer?.dispose();
    this.full = full;
    this.hdr = full && (this.renderer.extensions.has('EXT_color_buffer_float') ||
      this.renderer.extensions.has('EXT_color_buffer_half_float'));
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (this.hdr && samples > 0) {
      const supported: Int32Array = gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
      samples = Math.max(0, ...Array.from(supported).filter(n => n <= samples));
    }
    this.composer = new EffectComposer(this.renderer, {
      multisampling: full ? samples : 0,
      frameBufferType: this.hdr ? HalfFloatType : UnsignedByteType,
    });
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloom = new BloomEffect({
      // Update the glow pyramid in EffectPass, then sample it in the
      // exposure shader *after* surface occlusion and fog, before ACES.
      blendFunction: BlendFunction.DST,
      luminanceThreshold: .85, luminanceSmoothing: .22,
      mipmapBlur: true, radius: .74, levels: 7,
    });
    if (this.hdr) {
      // One non-finite pixel would otherwise spread across the whole sky
      // through the mip chain. Bound the light entering the blur, separately
      // from direct highlights which keep their color until the final curve.
      this.bloom.luminanceMaterial.fragmentShader = `
        uniform highp sampler2D inputBuffer;
        uniform float threshold, smoothing;
        varying vec2 vUv;
        void main() {
          vec3 c = texture2D(inputBuffer,vUv).rgb;
          if (any(isnan(c)) || any(isinf(c))) c = vec3(0.);
          c = max(c,vec3(0.));
          float peak = max(c.r,max(c.g,c.b));
          // Preserve the colour of tiny warm lights. A neutral sunlit
          // path with similar luminance should keep its surface contrast.
          float energy = mix(dot(c,vec3(.2126,.7152,.0722)),peak,.31);
          float hot = smoothstep(threshold,threshold+smoothing,energy);
          float contribution = max(hot, .66*smoothstep(1.44,2.49,peak));
          c *= min(1.,4.8/max(.001,peak));
          gl_FragColor = vec4(c*contribution,1.);
        }
      `;
    }
    // RenderPass writes the scene into inputBuffer. The only other pass
    // writes to the screen, so the same depth texture is safe to sample.
    const target = this.composer.inputBuffer;
    const depth = full ? new DepthTexture(target.width,target.height) : undefined;
    if (depth) target.depthTexture = depth;
    this.exposure = new ValleyExposure(this.bloom,depth);
    this.composer.addPass(this.renderPass);
    this.composer.addPass(new EffectPass(this.camera, this.bloom, this.exposure));
    this.updateEffects();
  }

  get sceneTarget() { return this.composer.inputBuffer; }

  attachScene(scene: Scene): void {
    if (this.scene !== scene) {
      this.scene = scene;
      this.renderPass.mainScene = scene;
      this.composer.setMainScene(scene);
    }
    const intensity = scene.userData.bloomIntensityScale ?? 1;
    const threshold = scene.userData.bloomThresholdLift ?? 0;
    const daylight = scene.userData.gardenLight ?? this.healingProgress;
    if (daylight !== this.localLight || intensity !== this.bloomIntensityScale ||
        threshold !== this.bloomThresholdLift) {
      this.localLight = daylight;
      this.bloomIntensityScale = intensity;
      this.bloomThresholdLift = threshold;
      this.updateEffects();
    }
  }

  setHealingProgress(progress: number): void {
    this.healingProgress = Math.min(Math.max(progress, 0), 1);
    this.updateEffects();
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.reducedMotion = reducedMotion;
    this.updateEffects();
  }

  private updateEffects(): void {
    const light = .86*this.localLight + .14*this.healingProgress;
    this.bloom.intensity = (this.hdr ? .39+.25*light : .29+.25*light) * this.bloomIntensityScale * (this.reducedMotion ? .5 : 1);
    this.bloom.luminanceMaterial.threshold = (this.hdr ? .918 - light*.092 : .75 - light*.17) + this.bloomThresholdLift;
    this.bloom.luminanceMaterial.smoothing = this.hdr ? .36 : .16;
    this.exposure.grade.set(1.017+.048*light, 1.055+.108*light, this.hdr ? .81 : .68,
      (.205-.035*light)*(this.reducedMotion ? .7 : 1));
  }

  render(delta: number): void {
    if (this.scene && this.full) this.exposure.frame(this.camera, this.scene);
    this.composer.render(delta);
  }

  setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
  }

  dispose(): void {
    this.composer.dispose();
  }
}

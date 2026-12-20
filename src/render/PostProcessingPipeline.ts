import {
  BlendFunction,
  BloomEffect,
  BrightnessContrastEffect,
  Effect,
  EffectComposer,
  EffectPass,
  HueSaturationEffect,
  RenderPass,
  VignetteEffect,
} from 'postprocessing';
import { LinearSRGBColorSpace, SRGBColorSpace, type Camera, type ColorSpace, type Scene, type WebGLRenderer } from 'three';

// A dark channel can fall below zero after contrast or saturation. Bound it in
// the grade's own color space before the next transfer function takes a power.
class ClampShadows extends Effect {
  constructor(space: ColorSpace) {
    super('ClampShadows', `
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        outputColor = vec4(max(inputColor.rgb, vec3(0.0)), inputColor.a);
      }
    `, { blendFunction: BlendFunction.SRC });
    this.inputColorSpace = space;
  }
}

export class PostProcessingPipeline {
  private readonly composer: EffectComposer;
  private readonly renderPass: RenderPass;
  private readonly bloomEffect = new BloomEffect({
    intensity: 0.2,
    luminanceThreshold: 0.78,
    luminanceSmoothing: 0.2,
    mipmapBlur: true,
    radius: 0.78,
  });
  private readonly brightnessContrastEffect = new BrightnessContrastEffect({
    brightness: -0.01,
    contrast: 0.08,
  });
  private readonly hueSaturationEffect = new HueSaturationEffect({
    saturation: -0.03,
  });
  private readonly vignetteEffect = new VignetteEffect({
    offset: 0.36,
    darkness: 0.34,
  });
  private healingProgress = 0;
  private localLight = 0;
  private bloomIntensityScale = 1;
  private bloomThresholdLift = 0;
  private reducedMotion = false;

  constructor(
    renderer: WebGLRenderer,
    camera: Camera,
    multisampling: number,
  ) {
    this.composer = new EffectComposer(renderer, {
      multisampling,
    });
    this.renderPass = new RenderPass(undefined, camera);

    this.composer.addPass(this.renderPass);
    this.composer.addPass(
      new EffectPass(
        camera,
        this.bloomEffect,
        this.brightnessContrastEffect,
        new ClampShadows(SRGBColorSpace),
        this.hueSaturationEffect,
        this.vignetteEffect,
        new ClampShadows(LinearSRGBColorSpace),
      ),
    );
  }

  get sceneTarget() {
    return this.composer.inputBuffer;
  }

  attachScene(scene: Scene): void {
    this.renderPass.mainScene = scene;
    this.composer.setMainScene(scene);
    const nextBloomIntensityScale =
      typeof scene.userData.bloomIntensityScale === 'number'
        ? scene.userData.bloomIntensityScale
        : 1;
    const nextBloomThresholdLift =
      typeof scene.userData.bloomThresholdLift === 'number'
        ? scene.userData.bloomThresholdLift
        : 0;
    const daylight = scene.userData.gardenLight ?? this.healingProgress;
    if (
      daylight !== this.localLight ||
      nextBloomIntensityScale !== this.bloomIntensityScale ||
      nextBloomThresholdLift !== this.bloomThresholdLift
    ) {
      this.localLight = daylight;
      this.bloomIntensityScale = nextBloomIntensityScale;
      this.bloomThresholdLift = nextBloomThresholdLift;
      this.updateEffects();
    }
  }

  setSamples(count: number): void {
    if (this.composer.multisampling !== count) this.composer.multisampling = count;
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
    const clamped = .86*this.localLight + .14*this.healingProgress;

    const motionScale = this.reducedMotion ? 0.42 : 1;
    this.bloomEffect.intensity =
      (0.23 + clamped * 0.335) * this.bloomIntensityScale * motionScale;
    this.bloomEffect.luminanceMaterial.threshold = Math.min(
      0.96,
      0.8 - clamped * 0.18 + this.bloomThresholdLift,
    );
    this.bloomEffect.luminanceMaterial.smoothing = 0.22 - clamped * 0.08;

    this.brightnessContrastEffect.brightness = -0.015 + clamped * 0.06;
    this.brightnessContrastEffect.contrast = 0.115 + clamped * 0.096;
    this.hueSaturationEffect.saturation = 0.032 + clamped * 0.086;

    this.vignetteEffect.offset = 0.36 + clamped * 0.05;
    this.vignetteEffect.darkness =
      (0.34 - clamped * 0.12) * (this.reducedMotion ? 0.7 : 1);
  }

  render(delta: number): void {
    this.composer.render(delta);
  }

  setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
  }

  dispose(): void {
    this.composer.dispose();
  }
}

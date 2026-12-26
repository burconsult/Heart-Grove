import {
  ACESFilmicToneMapping,
  InstancedMesh,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import { releaseSunMap } from './Lighting';
import { AutoGraphicsQuality } from './AutoGraphicsQuality';
import { setLandscapeDetail, updatePlantVisibility } from './ValleyLandscape';
import { PostProcessingPipeline } from './PostProcessingPipeline';
import { PortalVistaRig } from './PortalVistaRig';
import type { SettingsStore } from '../core/SettingsStore';
import type { SettingsData } from '../world/types';

function createDevice(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new WebGLRenderer({ canvas, context });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = PCFShadowMap;
  return renderer;
}

export class Renderer {
  private device: WebGLRenderer;
  readonly camera: PerspectiveCamera;
  private maxSamples: number;
  private post: PostProcessingPipeline;
  private healingProgress = 0;
  private grove?: WeakRef<Scene>;
  private portalVista: PortalVistaRig | null = null;
  private contextLost = false;
  private art?: import('./HighArt').HighArt;
  private artTicket?: object;
  private currentScene: Scene | null = null;
  private lowDetail = false;
  private directRendering = false;
  private settings: SettingsData;
  private readonly autoQuality: AutoGraphicsQuality;
  private reducedMotion = false;
  private contextLostOverlay: HTMLElement | null = null;
  private readonly unsubscribeSettings: () => void;

  constructor(
    private readonly root: HTMLElement,
    settingsStore: SettingsStore,
  ) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false, // The composer handles anti-aliasing at the selected quality.
      powerPreference: 'high-performance',
    });
    if (!context) throw new Error('WebGL 2 is unavailable in this browser.');
    const driverInfo = context.getExtension('WEBGL_debug_renderer_info');
    const driver = context.getParameter(driverInfo?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER);
    this.autoQuality = new AutoGraphicsQuality(
      String(driver), navigator.hardwareConcurrency,
      (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 0,
    );
    this.settings = settingsStore.load();
    this.maxSamples = Math.min(4, context.getParameter(context.MAX_SAMPLES));
    this.device = createDevice(canvas,context);

    this.camera = new PerspectiveCamera(62, 1, 0.1, 160);
    this.post = new PostProcessingPipeline(
      this.renderer,
      this.camera,
    );
    this.unsubscribeSettings = settingsStore.subscribe((settings) => {
      this.applySettings(settings);
    });
    this.root.appendChild(this.renderer.domElement);

    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);

    this.resize();
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.resetFrameSample);
  }

  get renderer() { return this.device; }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  get keepGrove(): boolean { return this.autoQuality.keepGrove; }

  attachScene(scene: Scene): void {
    if (this.currentScene !== scene) releaseSunMap(this.currentScene);
    this.currentScene = scene;
    if (scene.userData.gardenId === 'hub') this.grove = new WeakRef(scene);
    if (this.contextLost) return;
    if (this.settings.quality === 'high') this.art?.attach(scene);
    this.resetFrameSample();
    setLandscapeDetail(scene, this.lowDetail, this.reducedMotion);
    this.post.attachScene(scene);
  }

  setHealingProgress(progress: number): void {
    this.healingProgress = progress;
    if (!this.contextLost) this.post.setHealingProgress(progress);
  }

  setPortalSurfaces(surfaces: Mesh[]): void {
    this.portalVista?.dispose();
    this.portalVista = surfaces.length > 0 ? new PortalVistaRig(surfaces) : null;
  }

  /** Start compiling while the player reads the title. The composer draws
   * into a linear buffer. Compiling for the canvas would create a second
   * set of programs with different tone mapping and output colour space. */
  prepareOpening(): void {
    const renderer = this.renderer;
    if (this.contextLost || !this.currentScene || this.directRendering ||
        !renderer.extensions.has('KHR_parallel_shader_compile')) return;
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(this.post.sceneTarget);
      void renderer.compileAsync(this.currentScene, this.camera);
    } finally {
      // Restore immediately. The player may open the dressing room before
      // the graphics driver finishes linking the programs.
      renderer.setRenderTarget(previous);
    }
  }

  render(scene: Scene, delta: number): void {
    if (this.contextLost) return;
    // Title preparation and Auto's full tier must never initiate art requests.
    if (scene === this.currentScene && scene.userData.gardenId && this.settings.quality === 'high' && !this.art && !this.artTicket) {
      const ticket = this.artTicket = {};
      void import('./HighArt').then(({ HighArt }) => {
        if (ticket !== this.artTicket || !this.currentScene) return;
        this.art = new HighArt();
        this.art.attach(this.currentScene);
      }).catch(() => { /* Keep the painted base scene if the optional chunk is unavailable. */ });
    }
    if (scene === this.currentScene) this.art?.mirror?.render(this.renderer,this.camera);
    updatePlantVisibility(scene, this.camera);
    this.renderer.toneMappingExposure =
      typeof scene.userData.toneMappingExposure === 'number'
        ? scene.userData.toneMappingExposure
        : 1;
    if (scene === this.currentScene) this.portalVista?.render(
      this.reducedMotion ? 0 : delta, this.camera.userData.gardenFocus, this.camera.aspect < 1,
    );
    if (this.directRendering) {
      this.renderer.render(scene, this.camera);
    } else {
      this.post.attachScene(scene);
      this.post.render(delta);
    }
  }

  dispose(): void {
    this.unsubscribeSettings();
    releaseSunMap(this.currentScene);
    this.currentScene = null;
    this.art?.dispose();
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.resetFrameSample);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.portalVista?.dispose();
    if (!this.contextLost) {
      this.post.dispose();
      this.renderer.dispose();
    }
    this.contextLostOverlay?.remove();
  }

  private readonly onContextLost = (event: Event): void => {
    event.preventDefault();
    if (this.contextLost) return;
    this.contextLost = true;
    releaseSunMap(this.currentScene);
    this.art?.dispose();
    this.art = undefined;
    this.artTicket = undefined;
    // Release the old device *while lost*. Leaving its framebuffers or
    // mesh listeners alive until the next gate makes WebGL try to delete
    // handles owned by the previous context in the restored one.
    this.post.dispose();
    for (const scene of new Set([this.currentScene, this.grove?.deref()])) {
      scene?.traverse(node => {
        // Notify Three of detached instance buffers without discarding
        // live CPU morph weights (InstancedMesh.dispose clears those).
        if (node instanceof InstancedMesh) node.dispatchEvent({ type:'dispose' });
      });
    }
    this.renderer.dispose();
    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.85);color:#fff;font:1.1rem/1.6 sans-serif;text-align:center;padding:2rem;';
    overlay.textContent =
      'Graphics context lost — the GPU was reset. The game will resume automatically when the context is restored.';
    this.root.appendChild(overlay);
    this.contextLostOverlay = overlay;
  };

  private readonly onContextRestored = (): void => {
    if (!this.contextLost) return;
    const canvas = this.canvas, gl = canvas.getContext('webgl2');
    if (!gl || gl.isContextLost()) return;
    // Retain the actual canvas, camera, input bindings and live garden.
    // The restored driver may expose a different set of sample counts.
    this.maxSamples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    this.device = createDevice(canvas,gl);
    this.post = new PostProcessingPipeline(this.device,this.camera);
    this.contextLost = false;
    this.applySettings(this.settings);
    this.post.setHealingProgress(this.healingProgress);
    if (this.currentScene) this.post.attachScene(this.currentScene);
    this.resetFrameSample();
    this.contextLostOverlay?.remove();
    this.contextLostOverlay = null;
  };

  private readonly resize = (): void => {
    if (this.contextLost) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
    this.post.setSize(width, height);
  };

  private readonly resetFrameSample = (): void => {
    this.autoQuality.resetSample();
  };

  observeFrame(frameSeconds: number): void {
    if (this.settings.quality !== 'auto' || document.hidden || this.contextLost) return;
    if (this.autoQuality.observe(frameSeconds)) this.applySettings(this.settings);
  }

  private applySettings(settings: SettingsData): void {
    if (settings.quality !== this.settings.quality) this.resetFrameSample();
    this.settings = settings;
    if (this.contextLost) return;
    if (settings.quality !== 'high') {
      this.art?.dispose();
      this.art = undefined;
      this.artTicket = undefined;
    }
    const detail = settings.quality === 'auto'
      ? this.autoQuality.detail
      : settings.quality === 'high' ? 'full' : settings.quality;
    const enableRealtimeShadows = detail === 'full';
    const maxPixelRatio = settings.quality === 'high' ? 2
      : detail === 'full' ? 1.5 : detail === 'low' ? 1 : 0.72;
    this.lowDetail = !enableRealtimeShadows;
    this.directRendering = detail === 'economy';
    // The composer owns clears between passes; direct rendering clears its own depth buffer.
    this.renderer.autoClear = this.directRendering;
    if (this.directRendering) this.renderer.setRenderTarget(null);
    this.reducedMotion = settings.reducedMotion;
    if (this.currentScene) setLandscapeDetail(this.currentScene, this.lowDetail, this.reducedMotion);
    this.post.setDetail(!this.lowDetail, this.maxSamples);
    if (!enableRealtimeShadows) releaseSunMap(this.currentScene);
    this.renderer.shadowMap.enabled = enableRealtimeShadows;
    this.renderer.shadowMap.autoUpdate = enableRealtimeShadows;
    this.renderer.shadowMap.needsUpdate = enableRealtimeShadows;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPixelRatio));
    this.post.setReducedMotion(settings.reducedMotion);
    this.resize();
  }
}

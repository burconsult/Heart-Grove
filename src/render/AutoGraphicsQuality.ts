export type AutoDetail = 'full' | 'low' | 'economy';

/** Auto can step down twice per session. A manual quality choice always takes precedence. */
export class AutoGraphicsQuality {
  detail: AutoDetail;
  readonly keepGrove: boolean;
  private frames = 0;
  private slow = 0;
  private seconds = 0;
  private settling = 4;

  constructor(rendererName: string, cores: number, memoryGb: number) {
    const software = /swiftshader|llvmpipe|softpipe|lavapipe|software rasterizer|basic render driver/i.test(rendererName);
    const smallDevice = (cores > 0 && cores <= 4) || (memoryGb > 0 && memoryGb <= 4);
    // A single dormant grove avoids re-linking its programs on each trip home.
    // Keep only the current scene on smaller devices.
    this.keepGrove = !smallDevice;
    this.detail = software ? 'economy' : smallDevice ? 'low' : 'full';
  }

  /** Exclude the first frames after boot, scene load or tab restoration. */
  resetSample(settlingFrames = 4): void {
    this.frames = 0;
    this.slow = 0;
    this.seconds = 0;
    this.settling = settlingFrames;
  }

  observe(frameSeconds: number): boolean {
    if (this.detail === 'economy' || frameSeconds <= 0) return false;
    if (this.settling > 0) {
      this.settling--;
      return false;
    }
    this.frames++;
    if (frameSeconds > 0.038) this.slow++;
    // A single stalled frame cannot fill the measurement window.
    this.seconds += Math.min(frameSeconds, 0.25);
    if (this.seconds < 2.5 || this.frames < 12) return false;
    const underLoad = this.slow / this.frames >= 0.7;
    this.resetSample(underLoad ? 4 : 0);
    if (!underLoad) return false;
    this.detail = this.detail === 'full' ? 'low' : 'economy';
    return true;
  }
}

import { reportDiagnostic } from './Diagnostics';

const SAMPLE_SECONDS = 20;

export class PerformanceMonitor {
  private startedAt = performance.now();
  private frameCount = 0;
  private slowFrames = 0;
  private worstFrameMs = 0;
  private reported = false;

  recordFrame(deltaSeconds: number): void {
    if (this.reported || document.visibilityState !== 'visible') {
      return;
    }

    const frameMs = deltaSeconds * 1000;
    this.frameCount += 1;
    this.worstFrameMs = Math.max(this.worstFrameMs, frameMs);
    if (frameMs > 34) {
      this.slowFrames += 1;
    }

    const elapsedSeconds = (performance.now() - this.startedAt) / 1000;
    if (elapsedSeconds >= SAMPLE_SECONDS) {
      this.reported = true;
      const averageFps = this.frameCount / Math.max(elapsedSeconds, 0.1);
      reportDiagnostic({
        kind: 'performance',
        message: 'Initial gameplay performance sample',
        metadata: {
          averageFps: Math.round(averageFps),
          slowFrameRatio: Number(
            (this.slowFrames / Math.max(this.frameCount, 1)).toFixed(3),
          ),
          worstFrameMs: Math.round(this.worstFrameMs),
          deviceMemory:
            'deviceMemory' in navigator
              ? Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 0)
              : 0,
          hardwareConcurrency: navigator.hardwareConcurrency || 0,
        },
      });
    }
  }

  reset(): void {
    this.startedAt = performance.now();
    this.frameCount = 0;
    this.slowFrames = 0;
    this.worstFrameMs = 0;
    this.reported = false;
  }
}

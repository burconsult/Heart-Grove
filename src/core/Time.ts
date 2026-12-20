export class Time {
  delta = 0;
  frameSeconds = 0;
  elapsed = 0;
  private lastTick = performance.now();

  tick(now = performance.now()): void {
    this.frameSeconds = Math.max(0, (now - this.lastTick) / 1000);
    this.delta = Math.min(this.frameSeconds, 1 / 20);
    this.elapsed += this.delta;
    this.lastTick = now;
  }
}

export type GateFrame =
  | { phase: 'enter' | 'leave'; progress: number }
  | { phase: 'wait' | 'change' | 'settle' | 'done' };

/** Keep the passage closed across the actual cost of building a new world.
 * Even one very long frame can't run both halves and expose an empty canvas. */
export class GateCrossing {
  private phase: 'enter' | 'change' | 'settle' | 'leave' = 'enter';
  private since?: number;

  constructor(readonly still: boolean) {}

  advance(now: number, ready = true): GateFrame {
    this.since ??= now;
    switch (this.phase) {
      case 'enter': {
        const progress = Math.min(1, (now - this.since) / (this.still ? 165 : 820));
        if (progress === 1) this.phase = 'change';
        return { phase: 'enter', progress };
      }
      case 'change':
        // A missing remote file must never strand a visitor behind the veil.
        if (!ready && now - this.since < 1700) return { phase: 'wait' };
        this.phase = 'settle';
        return { phase: 'change' };
      case 'settle':
        this.phase = 'leave';
        this.since = undefined;
        return { phase: 'settle' };
      case 'leave': {
        const progress = (now - this.since) / (this.still ? 215 : 990);
        return progress >= 1 ? { phase: 'done' } : { phase: 'leave', progress };
      }
    }
  }
}

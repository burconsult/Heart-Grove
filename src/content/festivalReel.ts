// The piano starts after a short pickup. Nine three-beat bars, then
// the dancers answer one another over the ringing final chord.
const firstBeat = .455;
const beat = .472;
const bar = 3 * beat;
export const festivalReel = { firstBeat, beat, bar, finalNote: firstBeat + 9 * bar, duration: 16 } as const;

/** The pennants around Heart Grove and the flowers opening at the dancers' feet. */
export const festivalColors = ['#dd805e', '#5fa6a4', '#a494c1', '#ebbf68'] as const;

const wallSeconds = () => performance.now() / 1000;

/** Start the dance on the downbeat even while the sound is loading or muted. */
export class ReelPlayhead {
  private clock = wallSeconds;
  private start = this.clock();
  private finished = false;

  age(): number {
    return this.finished ? festivalReel.duration : Math.max(0, this.clock() - this.start);
  }

  /** Preserve the beat when a speaker becomes available or falls silent. */
  useClock(clock = wallSeconds): number {
    const age = this.age();
    this.clock = clock;
    this.start = clock() - age;
    return age;
  }

  finish(): void {
    this.finished = true;
  }
}

/** A change of weight from one bar to the next, not on every note. */
export function reelSway(age: number): number {
  return Math.sin(Math.PI * (age - firstBeat) / bar);
}

export function reelBow(age: number, reply = false) {
  const t = (age - festivalReel.finalNote - (reply ? .31 : -.07)) / 1.86;
  const invitation = (age - (reply ? .5 : .2)) / 1.43;
  return t > 0 && t < 1 ? Math.sin(Math.PI * t) ** 2 :
    invitation > 0 && invitation < 1 ? .48 * Math.sin(Math.PI * invitation) ** 2 : 0;
}

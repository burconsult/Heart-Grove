/** A small amplitude and brightness envelope measured on the actor's own take.
 * Sample against the audio clock so long pauses, loading and slow frames need
 * no animation timers. This estimates mouth shapes, not individual phonemes. */
export interface VoicePose { open: number; round: number }

const rate = 50;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

export class SpeechMotion {
  private readonly samples: VoicePose[] = [];
  private readonly pose = { open: 0, round: 0 };

  constructor(pcm: Float32Array, sampleRate: number, gain = 1) {
    const stride = Math.max(1, Math.round(sampleRate / rate));
    for (let start = 0; start < pcm.length; start += stride) {
      const end = Math.min(pcm.length, start + stride * 2);
      let sum = 0, change = 0;
      for (let i = start; i < end; i++) {
        const x = pcm[i];
        sum += x * x;
        change += (x - (pcm[i - 1] ?? 0)) ** 2;
      }
      const rms = gain * Math.sqrt(sum / (end - start));
      // Bright consonants part the lips less than a sustained vowel of the same volume.
      const brightness = Math.sqrt(change / (sum + 1e-8)) * sampleRate / 44100;
      const voiced = 1 - clamp((brightness - .12) * 1.7);
      const open = clamp(Math.log2(Math.max(1, rms / .009)) / 3.8) * (.31 + .69 * voiced);
      const round = Math.sqrt(open) * clamp((.19 - brightness) * 6.3);
      this.samples.push({ open, round });
    }
  }

  at(seconds: number): VoicePose {
    const frame = seconds * rate;
    if (frame < 0 || frame >= this.samples.length) {
      this.pose.open = this.pose.round = 0;
      return this.pose;
    }
    const i = Math.floor(frame), a = this.samples[i], b = this.samples[i + 1];
    const fraction = frame - i;
    this.pose.open = (a?.open ?? 0) * (1 - fraction) + (b?.open ?? 0) * fraction;
    this.pose.round = (a?.round ?? 0) * (1 - fraction) + (b?.round ?? 0) * fraction;
    return this.pose;
  }
}

import { Vector3, type Object3D } from 'three';
import { ambienceLoopSamples, habitatPhraseSamples } from '../content/audioSamples';
import type { HabitatId } from './ValleyMix';

interface Habitat {
  radius: number;
  samples: readonly string[];
  /** Seconds of quiet after the sound finishes. Flow and machinery run continuously. */
  rest?: readonly [number, number];
}

const habitats: Record<HabitatId, Habitat> = {
  water: { radius: 8, samples: [ambienceLoopSamples.water] },
  windmill: { radius: 11, samples: [ambienceLoopSamples.windmill] },
  bees: { radius: 4.8, samples: habitatPhraseSamples.bees, rest: [9, 19] },
  birds: { radius: 12, samples: habitatPhraseSamples.birds, rest: [8, 20] },
  chimes: { radius: 11, samples: habitatPhraseSamples.chimes, rest: [8, 18] },
  hollow: { radius: 7.5, samples: habitatPhraseSamples.hollow, rest: [11, 23] },
};

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
}

interface Channel {
  id: HabitatId;
  sites: Object3D[];
  voice?: Voice;
  loading: boolean;
  gain: number;
  pan: number;
  nextAt: number;
  sample: number;
}

const point = new Vector3();
function isVisible(node: Object3D | null): boolean {
  while (node) {
    if (!node.visible) return false;
    node = node.parent;
  }
  return true;
}

// Smooth gain with a finite reach. Adjacent bends of one stream share one voice.
export function habitatFalloff(distance: number, radius: number): number {
  const t = Math.max(0, Math.min(1, (radius - distance) / (radius * 0.8)));
  return t * t * (3 - 2 * t);
}

export class HabitatAudio {
  private scene: Object3D | null = null;
  private readonly channels = new Map<HabitatId, Channel>();
  private nextUpdate = 0;

  constructor(private readonly load: (url: string) => Promise<AudioBuffer | null>) {}

  setScene(scene: Object3D | null): void {
    if (scene === this.scene) return;
    this.stop();
    this.channels.clear();
    this.scene = scene;
    scene?.traverse(node => {
      const id = node.userData.soundSite as HabitatId | undefined;
      if (!id || !Object.hasOwn(habitats, id)) return;
      let channel = this.channels.get(id);
      if (!channel) {
        channel = { id, sites: [], loading: false, gain: 0, pan: 0, nextAt: 0, sample: Math.floor(Math.random() * habitats[id].samples.length) };
        this.channels.set(id, channel);
      }
      channel.sites.push(node);
    });
  }

  update(ctx: AudioContext, bus: GainNode, levels: Record<HabitatId, number>, listener: Vector3, yaw: number): void {
    const now = ctx.currentTime;
    if (now < this.nextUpdate) return;
    this.nextUpdate = now + 0.14;

    for (const channel of this.channels.values()) {
      const habitat = habitats[channel.id];
      let nearest = habitat.radius;
      let pan = 0;
      if (levels[channel.id] > 0) {
        for (const site of channel.sites) {
          if (!isVisible(site)) continue;
          site.getWorldPosition(point);
          const dx = point.x - listener.x, dz = point.z - listener.z;
          const distance = Math.hypot(dx, dz);
          if (distance >= nearest) continue;
          nearest = distance;
          pan = 0.72 * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(distance, 1);
        }
      }
      channel.gain = levels[channel.id] * habitatFalloff(nearest, habitat.radius);
      channel.pan = pan;
      if (channel.gain < 0.001) {
        this.retire(channel);
        continue;
      }
      if (channel.voice) {
        channel.voice.gain.gain.setTargetAtTime(channel.gain, now, 0.095);
        channel.voice.pan.pan.setTargetAtTime(pan, now, 0.1);
      } else if (!channel.loading && now >= channel.nextAt) {
        void this.start(channel, ctx, bus);
      }
    }
  }

  private async start(channel: Channel, ctx: AudioContext, bus: GainNode): Promise<void> {
    channel.loading = true;
    const habitat = habitats[channel.id];
    const buffer = await this.load(habitat.samples[channel.sample]);
    channel.loading = false;
    if (channel !== this.channels.get(channel.id) || channel.gain < 0.001 || ctx.state !== 'running') return;
    if (!buffer) {
      channel.nextAt = Infinity;
      return;
    }
    const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
    source.buffer = buffer;
    source.loop = !habitat.rest;
    const now = ctx.currentTime;
    if (habitat.rest) {
      const rate = 0.94 + Math.random() * 0.12;
      source.playbackRate.value = rate;
      const [min, max] = habitat.rest;
      channel.nextAt = now + buffer.duration / rate + min + Math.random() * (max - min);
      channel.sample = (channel.sample + 1) % habitat.samples.length;
    }
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(channel.gain, now, habitat.rest ? 0.014 : 0.19);
    pan.pan.value = channel.pan;
    source.connect(gain).connect(pan).connect(bus);
    channel.voice = { source, gain, pan };
    source.onended = () => {
      source.disconnect(); gain.disconnect(); pan.disconnect();
      if (channel.voice?.source === source) channel.voice = undefined;
    };
    source.start();
  }

  private retire(channel: Channel): void {
    const voice = channel.voice;
    if (!voice) return;
    const now = voice.gain.context.currentTime;
    const current = voice.gain.gain.value;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(current, now);
    voice.gain.gain.linearRampToValueAtTime(0, now + 0.09);
    voice.source.stop(now + 0.1);
    channel.voice = undefined;
  }

  defer(id: HabitatId, until: number): void {
    const channel = this.channels.get(id);
    if (channel) channel.nextAt = Math.max(channel.nextAt, until);
  }

  stop(): void {
    this.nextUpdate = 0;
    for (const channel of this.channels.values()) {
      channel.gain = 0;
      this.retire(channel);
    }
  }
}

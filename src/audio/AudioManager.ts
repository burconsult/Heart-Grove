import { beatSeconds, PulseMelody, type Echo } from '../world/MothSong';
import type { Object3D, Vector3 } from 'three';
import { SpeechMotion } from './SpeechMotion';
import { HabitatAudio } from './HabitatAudio';
import {
  habitatPhraseSamples,
  dialogueGainFor,
  dialogueVoiceSamples,
  movementFxSamples,
  reviewAnimalFxSamples,
  taskFxSamples,
  uiNarrationSamples,
} from '../content/audioSamples';
import type { SettingsStore } from '../core/SettingsStore';
import { festivalReel, type ReelPlayhead } from '../content/festivalReel';
import { answerLead, gateSong } from '../content/dialogue/gateSong';
import type { Footing } from '../player/ElevationSurface';
import type { TaskKind } from '../world/types';
import { getValleyMix, valleyLoops, type LoopId, type WorldMixState } from './ValleyMix';

export type UiNarrationId = keyof typeof uiNarrationSamples;

const steps = {
  earth: [movementFxSamples.footstepA, movementFxSamples.footstepB],
  wood: ['/audio/sfx/step-wood-a.mp3', '/audio/sfx/step-wood-b.mp3'],
  stone: ['/audio/sfx/step-stone-a.mp3', '/audio/sfx/step-stone-b.mp3'],
} as const;
const songScale = [311.13, 349.23, 392, 466.16, 523.25, 622.25];
const journeyCues = {
  lantern: '/audio/sfx/trail-lantern.mp3',
  welcome: '/audio/sfx/night-bloom-waltz.mp3',
  farewell: '/audio/sfx/valley-farewell.mp3',
} as const;
const animalLevels = { fox: 1.04, deer: 1.95, crow: .84, hummingbird: 1.35, wolf: .34 };
const loops = Object.keys(valleyLoops) as LoopId[];
const initialMix = getValleyMix({
  valleyProgress: 0,
  activeRegionId: 'heart_grove',
  tasks: {
    repairIrrigation: false,
    freePollinators: false,
    awakenFungiLanterns: false,
    restartWindmill: false,
    guideBirdsSkyward: false,
  },
});

interface PlayingLoop {
  source: AudioBufferSourceNode;
  gain: GainNode;
  silenceAt: number;
}

export class AudioManager {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambience: GainNode | null = null;
  private music: BiquadFilterNode | null = null;
  private musicVolume: GainNode | null = null;
  private fx: GainNode | null = null;
  private mix = initialMix;
  private readonly habitat = new HabitatAudio(url => this.load(url));
  private readonly effects = new Set<AudioScheduledSourceNode>();
  private readonly storyTones = new Set<OscillatorNode>();
  private readonly songTones = new Set<OscillatorNode>();
  private effectsRevision = 0;
  private readonly buffers = new Map<string, AudioBuffer | null>();
  private readonly loading = new Map<string, Promise<AudioBuffer | null>>();
  private readonly audioRequests = new AbortController();
  private readonly playingLoops = new Map<LoopId, PlayingLoop>();
  private readonly loadingLoops = new Set<LoopId>();
  private loopRevision = 0;
  private readonly narrations = new Map<UiNarrationId, HTMLAudioElement>();
  private uiVoice: HTMLAudioElement | null = null;
  private narrationRevision = 0;
  private dialogue: AudioBufferSourceNode | null = null;
  private cue: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private cueReel?: ReelPlayhead;
  private dialogueRevision = 0;
  private cueRevision = 0;
  private pendingDialogue = false;
  private dialogueUntil = 0;
  private readonly speech = new WeakMap<AudioBuffer, SpeechMotion>();
  private fxUntil = 0;
  private footPhase = 0;
  private rightFoot = false;
  private melody = new PulseMelody();
  private nextLoopCheck = 0;
  private disposed = false;
  private readonly settings;

  constructor(private readonly settingsStore: SettingsStore) {
    this.settings = settingsStore.load();
  }

  get muted(): boolean {
    return this.settings.muted;
  }

  activate(): void {
    if (this.muted || this.disposed || typeof AudioContext === 'undefined') return;
    if (!this.context) {
      try {
        this.context = new AudioContext();
      } catch {
        return;
      }
      const ctx = this.context;
      this.master = ctx.createGain();
      this.master.gain.value = 0.81;
      this.master.connect(ctx.destination);
      this.fx = ctx.createGain();
      this.fx.gain.value = 0.84;
      this.fx.connect(this.master);
      this.ambience = ctx.createGain();
      this.ambience.connect(this.master);
      this.musicVolume = ctx.createGain();
      this.musicVolume.connect(this.master);
      this.music = ctx.createBiquadFilter();
      this.music.type = 'lowpass';
      this.music.Q.value = 0.46;
      this.music.frequency.value = this.mix.cutoff;
      this.music.connect(this.musicVolume);
      document.addEventListener('visibilitychange', this.onVisibility);
      this.updateLoopMix();
      this.updateDucking();
      for (const url of new Set([...Object.values(movementFxSamples), ...Object.values(steps).flat()])) {
        void this.load(url);
      }
    }
    if (this.context.state === 'suspended' && !document.hidden) void this.context.resume().catch(() => {});
  }

  toggleMute(activateWorld = true): boolean {
    this.settings.muted = !this.muted;
    this.settingsStore.update({ muted: this.muted });
    if (this.muted) {
      this.stopDialogue();
      this.stopUiNarration();
      this.stopJourneyCue();
      this.clearEffects();
      this.habitat.stop();
      if (this.master) {
        this.master.gain.cancelScheduledValues(0);
        this.master.gain.value = 0;
      }
      if (this.context?.state === 'running') void this.context.suspend().catch(() => {});
    } else {
      if (activateWorld) this.activate();
      if (this.context && this.master) this.master.gain.setTargetAtTime(0.81, this.context.currentTime, 0.04);
      if (activateWorld) this.updateLoopMix();
    }
    return this.muted;
  }

  private readonly onVisibility = () => {
    if (document.hidden) {
      if (this.context?.state === 'running') void this.context.suspend().catch(() => {});
      this.uiVoice?.pause();
    } else if (!this.muted) {
      this.activate();
      if (this.uiVoice?.paused) void this.uiVoice.play().catch(() => this.stopUiNarration());
    }
  };

  updateWorldMix(state: WorldMixState, scene: Object3D | null): void {
    this.habitat.setScene(scene);
    this.mix = getValleyMix(state);
    this.updateLoopMix();
  }

  private updateLoopMix(): void {
    const ctx = this.context;
    if (!ctx || !this.music || this.muted) return;
    this.music.frequency.setTargetAtTime(this.mix.cutoff, ctx.currentTime, 0.89);
    for (const id of loops) {
      const target = this.mix.levels[id];
      const loop = this.playingLoops.get(id);
      if (loop) {
        loop.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.78);
        loop.silenceAt = target > 0 ? Infinity : Math.min(loop.silenceAt, ctx.currentTime + 6.3);
      } else if (target > 0 && !this.loadingLoops.has(id) && this.buffers.get(valleyLoops[id]) !== null) {
        this.loadingLoops.add(id);
        const revision = this.loopRevision;
        void this.load(valleyLoops[id]).then((buffer) => {
          if (revision !== this.loopRevision) return;
          this.loadingLoops.delete(id);
          if (!buffer || this.muted || this.disposed || this.mix.levels[id] === 0) return;
          const source = ctx.createBufferSource();
          const gain = ctx.createGain();
          source.buffer = buffer;
          source.loop = true;
          source.connect(gain);
          gain.gain.value = 0;
          gain.connect(id === 'musicBed' || id === 'musicBloom' ? this.music! : this.ambience!);
          gain.gain.setTargetAtTime(this.mix.levels[id], ctx.currentTime, 0.78);
          this.playingLoops.set(id, { source, gain, silenceAt: Infinity });
          source.start();
        });
      }
    }
  }

  update(delta: number, listener: Vector3, yaw: number): void {
    if (!this.context || !this.ambience || this.muted || delta <= 0) return;
    this.habitat.update(this.context, this.ambience, this.mix.levels, listener, yaw);
    if (this.context.currentTime < this.nextLoopCheck) return;
    this.nextLoopCheck = this.context.currentTime + 0.8;
    for (const [id, loop] of this.playingLoops) {
      if (this.context.currentTime < loop.silenceAt) continue;
      loop.source.stop();
      loop.source.disconnect();
      loop.gain.disconnect();
      this.playingLoops.delete(id);
    }
  }

  updateMovement(
    delta: number,
    speed: number,
    grounded: boolean,
    jumped = false,
    landed = false,
    sprintBurst = false,
    footing: Footing = 'earth',
  ): void {
    if (sprintBurst) this.playFx(movementFxSamples.dash, 0.27);
    if (jumped) {
      this.playFx(movementFxSamples.jump, 0.35);
    } else if (landed) {
      const sample = footing === 'earth' ? movementFxSamples.land : steps[footing][Number(this.rightFoot)];
      this.playFx(sample, 0.4, false, 0.98);
      if (footing === 'earth') this.chime(songScale[4], .11, .032, .82);
    }
    if (!grounded || landed || speed < 0.16) {
      this.footPhase = 0;
      return;
    }
    // The avatar advances the gait by 15.5 radians per eight metres (13.4 sprinting).
    const sprint = speed > 7;
    this.footPhase += (Math.min(delta, 0.1) * Math.min(8, speed) * (sprint ? 13.4 : 15.5)) / 8;
    if (this.footPhase < Math.PI) return;
    this.footPhase %= Math.PI;
    this.rightFoot = !this.rightFoot;
    this.playFx(
      steps[footing][Number(this.rightFoot)],
      sprint ? 0.34 : 0.24,
      false,
      0.99 + Math.random() * 0.14,
    );
  }

  playFieldNote(note: number): void {
    this.chime([311.13, 392, 466.16][note] ?? 311.13, 0, 0.17, 0.53);
  }

  playArrival(): void {
    this.chime(songScale[3], 0, .056, .61);
    this.chime(songScale[5], .11, .048, .83);
  }

  /** A string of high overtones joins the two sides, even when a slow
   * scene build puts a rest between the call and the reply. */
  playGate(phase: 'enter' | 'leave', still: boolean) {
    const entry = phase === 'enter';
    if (entry && !still) this.playFx(movementFxSamples.passage, .94);
    const pitches = entry ? [0, 2, 3] : [4, 3, 5];
    pitches.forEach((pitch, i) => {
      const delay = (entry ? [0, .19, .36] : [.06, .27, .48])[i] * (still ? .34 : 1);
      const hz = songScale[pitch];
      this.chime(hz, delay, .076, 1.35);
      this.chime(hz * 2.002, delay+.012, .027, .86);
      this.chime(hz * 3.01, delay+.025, .011, .51);
    });
    this.chime(songScale[0] * (entry ? .5 : 1), entry ? .02 : .19, .06, 1.78);
  }

  playGardenPulse(region: string): void {
    const ctx = this.context;
    if (!ctx || this.muted || this.disposed) return;
    const note = this.melody.tap(region, ctx.currentTime);
    if (!note) return;
    if (note.rustle) this.playFx(taskFxSamples.pulse, .36, false, .94);
    const hz = songScale[note.pitch];
    this.chime(hz, 0, .103, 1.14);
    this.chime(hz * 2.003, .019, .034, .59);
  }

  playMothSong(phrases: Echo[]): void {
    this.stopMothSong();
    phrases.flatMap(phrase => phrase.notes).forEach((note, index) => {
      const hz = songScale[note];
      const start = index * beatSeconds;
      // A short glass overtone above a softer, longer bell and a low pedal on each downbeat.
      this.chime(hz, start, 0.13, 1.22, this.songTones);
      this.chime(hz * 2.003, start, 0.047, 0.52, this.songTones);
      if (index % 4 === 0) this.chime(songScale[0] / 2, start, 0.085, 1.7, this.songTones);
    });
  }

  stopMothSong(): void {
    for (const tone of this.songTones) tone.stop();
    this.songTones.clear();
  }

  private chime(hz: number, delay: number, level: number, decay: number, group?: Set<OscillatorNode>): void {
    const ctx = this.context;
    if (!ctx || !this.fx || this.muted || this.disposed) return;
    const tone = ctx.createOscillator();
    const envelope = ctx.createGain();
    tone.frequency.value = hz;
    const start = ctx.currentTime + delay;
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(level, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    tone.connect(envelope);
    envelope.connect(this.fx);
    this.effects.add(tone);
    group?.add(tone);
    tone.start(start);
    tone.stop(start + decay + 0.01);
    tone.onended = () => {
      group?.delete(tone);
      this.effects.delete(tone);
      tone.disconnect();
      envelope.disconnect();
    };
  }

  playPlantTone(): void {
    this.playFx(taskFxSamples.plant, 1.03, true);
  }
  playRepairTone(): void {
    this.playFx(taskFxSamples.repair, 1.32, true);
  }
  playReleaseTone(): void {
    this.playFx(taskFxSamples.release, 1.48, true);
  }
  playPulseTone(): void {
    this.playFx(taskFxSamples.pulse, 1.52, true);
  }

  playTaskCue(kind: TaskKind, taskId?: string): void {
    if (taskId === 'ring_wind_chimes') {
      this.habitat.defer('chimes', (this.context?.currentTime ?? 0) + 16);
      this.playFx(habitatPhraseSamples.chimes[0], 0.43, true);
    } else if (taskId === 'clear_ash_beds') this.playFx(taskFxSamples.soilBrush, 0.65, true);
    else if (taskId === 'mend_rope_route') this.playFx(taskFxSamples.ropeDraw, 0.70, true);
    else if (taskId === 'guide_birds_skyward') this.playFx(reviewAnimalFxSamples.hummingbird, 0.92, true);
    else if (taskId === 'listen_to_whisper_tree') this.playFx(habitatPhraseSamples.hollow[0], 0.72, true);
    else if (taskId === 'awaken_fungi_lanterns') this.playFx(taskFxSamples.lanternAwaken, 0.74, true);
    else if (kind === 'plant') this.playPlantTone();
    else if (kind === 'repair') this.playRepairTone();
    else if (kind === 'free') this.playReleaseTone();
    else this.playPulseTone();
  }

  playRegionBloomCue(): void {
    this.playFx(taskFxSamples.restorationCue, 0.95);
  }

  playReviewAnimalCue(id: keyof typeof reviewAnimalFxSamples): number {
    return this.playFx(reviewAnimalFxSamples[id], animalLevels[id], true);
  }

  preloadJourneyCue(id: keyof typeof journeyCues): void {
    if (!this.muted && this.context && !this.disposed) void this.load(journeyCues[id]);
  }

  playJourneyCue(id: keyof typeof journeyCues, playhead?: ReelPlayhead): void {
    this.stopJourneyCue();
    const ctx = this.context;
    if (this.muted || !ctx) return;
    const revision = this.cueRevision;
    this.cueReel = playhead;
    void this.load(journeyCues[id]).then(async buffer => {
      // A cached waltz can be ready before the browser has finished
      // unmuting. Stay on the silent clock until the sound can keep time.
      if (playhead && ctx.state === 'suspended' && !this.muted && !this.disposed && !document.hidden) {
        await ctx.resume().catch(() => {});
      }
      if (!buffer || this.disposed || this.muted || revision !== this.cueRevision) return;
      if (playhead && (ctx.state !== 'running' || playhead.age() >= Math.min(buffer.duration, festivalReel.duration))) return;
      const offset = playhead?.useClock(() => ctx.currentTime) ?? 0;
      // Leave the waltz about 3 LU below Juniper's invitation. The piano
      // should carry the first steps before the violin takes the melody.
      this.cue = this.oneShot(buffer, this.fx!, id === 'welcome' ? 0.72 : 0.48, 1, () => {
        if (revision === this.cueRevision) {
          this.cueReel?.useClock();
          this.cueReel = undefined;
          this.cue = null;
          this.updateDucking();
        }
      }, offset);
      this.updateDucking();
    });
  }

  stopFestivalReel(playhead: ReelPlayhead): void {
    if (this.cueReel === playhead) this.stopJourneyCue();
  }

  private stopJourneyCue(): void {
    this.cueRevision++;
    this.cueReel?.useClock();
    this.cueReel = undefined;
    if (this.cue) {
      const { source, gain } = this.cue;
      const now = gain.context.currentTime;
      // A step away can come in the middle of a sustained violin note.
      gain.gain.setTargetAtTime(0, now, .043);
      source.stop(now + .24);
    }
    this.cue = null;
    this.updateDucking();
  }

  private scoreStory(phrase?: string) {
    const notes = phrase && gateSong[phrase];
    if (!notes) return 0;
    notes.forEach(({ pitch, at }, i) => {
      const hz = songScale[pitch];
      const level = (i === notes.length - 1 && pitch === 5 ? .064 : .11);
      this.chime(hz, at, level, 1.48, this.storyTones);
      this.chime(hz*2.002, at+.017, level*.27, .78, this.storyTones);
    });
    return phrase === 'answer' ? answerLead : 0;
  }

  playDialogueLine(speakerId: string, line: string, phrase?: string): number {
    this.stopDialogue();
    const url = dialogueVoiceSamples[speakerId]?.[line];
    if (!url || this.muted || !this.context) return 0;
    this.stopUiNarration();
    const revision = this.dialogueRevision;
    const speak = (buffer: AudioBuffer | null) => {
      if (this.disposed || revision !== this.dialogueRevision || this.muted) return;
      this.pendingDialogue = false;
      if (!buffer) return;
      if (!this.speech.has(buffer)) {
        this.speech.set(buffer, new SpeechMotion(buffer.getChannelData(0), buffer.sampleRate, dialogueGainFor(url)));
      }
      const delay = this.scoreStory(phrase);
      this.dialogueUntil = this.context!.currentTime + buffer.duration + delay;
      this.dialogue = this.oneShot(buffer, this.master!, 1.38 * dialogueGainFor(url), 1, () => {
        if (revision === this.dialogueRevision) {
          this.dialogue = null;
          this.updateDucking();
        }
      }, 0, delay).source;
      this.updateDucking();
    };
    const buffer = this.buffers.get(url);
    if (buffer) speak(buffer);
    else {
      this.pendingDialogue = true;
      void this.load(url).then(speak);
    }
    return buffer?.duration ?? 0;
  }

  stopDialogue(): void {
    for (const tone of this.storyTones) tone.stop();
    this.storyTones.clear();
    this.dialogueRevision++;
    this.pendingDialogue = false;
    this.dialogueUntil = 0;
    this.dialogue?.stop();
    this.dialogue = null;
    this.updateDucking();
  }

  /** Negative during the bells preceding the first word. */
  dialogueTime(): number | undefined {
    const buffer = this.dialogue?.buffer;
    if (buffer && this.context) return this.context.currentTime + buffer.duration - this.dialogueUntil;
  }

  dialoguePose() {
    const buffer = this.dialogue?.buffer;
    if (!buffer || !this.context || !this.isDialoguePlaying()) return;
    return this.speech.get(buffer)?.at(this.dialogueTime() ?? 0);
  }

  isDialoguePlaying(): boolean {
    return !!this.dialogue?.buffer && !this.muted && this.context?.state === 'running'
      && this.context.currentTime >= this.dialogueUntil - this.dialogue.buffer.duration;
  }

  get holdingCaption(): boolean {
    return !this.muted && (this.pendingDialogue || !!this.dialogue);
  }

  isInteractionAudioBusy(): boolean {
    return this.getInteractionAudioRemaining() > 0;
  }

  private getInteractionAudioRemaining(): number {
    if (this.muted || !this.context) return 0;
    return Math.max(
      this.pendingDialogue ? 0.15 : 0,
      Math.max(this.fxUntil, this.dialogueUntil) - this.context.currentTime,
    );
  }

  private playFx(url: string, level: number, lock = false, rate = 1): number {
    const ctx = this.context;
    if (!ctx || !this.fx || this.muted) return 0;
    const revision = this.effectsRevision;
    const requested = performance.now();
    const start = (buffer: AudioBuffer | null) => {
      if (!buffer || this.muted || this.disposed || revision !== this.effectsRevision || performance.now() - requested > 1100) return;
      const { source } = this.oneShot(buffer, this.fx!, level, rate, () => this.effects.delete(source));
      this.effects.add(source);
      if (lock) this.fxUntil = Math.max(this.fxUntil, ctx.currentTime + buffer.duration / rate);
    };
    const buffer = this.buffers.get(url);
    if (buffer) start(buffer);
    else void this.load(url).then(start);
    return (buffer?.duration ?? 0) / rate;
  }

  private oneShot(buffer: AudioBuffer, bus: AudioNode, level: number, rate: number, onEnded?: () => void, offset = 0, delay = 0) {
    const ctx = this.context!;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    if (offset > .04) {
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(level, ctx.currentTime, .03);
    } else gain.gain.value = level;
    source.connect(gain);
    gain.connect(bus);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      onEnded?.();
    };
    source.start(ctx.currentTime + delay, offset);
    return { source, gain };
  }

  private updateDucking(): void {
    if (!this.context || !this.ambience || !this.musicVolume || !this.fx) return;
    const speaking = !!(this.dialogue || this.uiVoice);
    const now = this.context.currentTime;
    const fade = speaking ? 0.06 : 0.31;
    this.ambience.gain.setTargetAtTime(speaking ? 0.35 : 1, now, fade);
    this.musicVolume.gain.setTargetAtTime(speaking ? 0.26 : this.cueReel ? 0.052 : this.cue ? 0.42 : 1, now, fade);
    this.fx.gain.setTargetAtTime(speaking ? 0.43 : 0.84, now, fade);
  }

  preloadUiNarration(kind: UiNarrationId): void {
    if (this.muted || this.disposed) return;
    const player = this.narrationPlayer(kind);
    if (player.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) player.load();
  }

  async playUiNarration(kind: UiNarrationId, onEnded?: () => void): Promise<boolean> {
    if (this.muted || this.disposed) return false;
    this.stopUiNarration();
    this.stopDialogue();
    const revision = this.narrationRevision;
    const player = this.narrationPlayer(kind);
    player.currentTime = 0;
    this.uiVoice = player;
    player.onended = () => {
      if (this.narrationRevision !== revision) return;
      this.uiVoice = null;
      this.updateDucking();
      onEnded?.();
    };
    try {
      await player.play();
      if (this.narrationRevision !== revision) return false;
      this.updateDucking();
      return true;
    } catch {
      if (this.narrationRevision === revision) this.stopUiNarration();
      return false;
    }
  }

  stopUiNarration(): void {
    this.narrationRevision++;
    if (!this.uiVoice) return;
    this.uiVoice.onended = null;
    this.uiVoice.pause();
    this.uiVoice.currentTime = 0;
    this.uiVoice = null;
    this.updateDucking();
  }

  private narrationPlayer(kind: UiNarrationId) {
    let player = this.narrations.get(kind);
    if (!player) {
      player = new Audio(uiNarrationSamples[kind]);
      player.preload = 'auto';
      player.volume = 0.94;
      this.narrations.set(kind, player);
    }
    return player;
  }

  private load(url: string): Promise<AudioBuffer | null> {
    const ctx = this.context;
    if (!ctx || this.disposed) return Promise.resolve(null);
    if (this.buffers.has(url)) return Promise.resolve(this.buffers.get(url) ?? null);
    const inFlight = this.loading.get(url);
    if (inFlight) return inFlight;
    const request = fetch(url, { signal: this.audioRequests.signal })
      .then((response) => {
        if (!response.ok) throw Error(String(response.status));
        return response.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .catch(() => null)
      .then((buffer) => {
        this.loading.delete(url);
        if (!this.disposed) this.buffers.set(url, buffer);
        return buffer;
      });
    this.loading.set(url, request);
    return request;
  }

  private clearEffects(): void {
    this.effectsRevision++;
    for (const effect of this.effects) effect.stop();
    this.effects.clear();
    this.fxUntil = 0;
  }

  resetJourney(): void {
    this.clearEffects();
    this.melody = new PulseMelody();
    this.stopDialogue();
    this.stopJourneyCue();
    this.stopUiNarration();
    this.habitat.setScene(null);
    this.mix = initialMix;
    this.loopRevision++;
    this.loadingLoops.clear();
    for (const loop of this.playingLoops.values()) {
      loop.source.stop();
      loop.source.disconnect();
      loop.gain.disconnect();
    }
    this.playingLoops.clear();
    this.footPhase = 0;
    this.rightFoot = false;
  }

  dispose(): void {
    this.disposed = true;
    this.audioRequests.abort();
    this.resetJourney();
    document.removeEventListener('visibilitychange', this.onVisibility);
    for (const player of this.narrations.values()) {
      player.removeAttribute('src');
      player.load();
    }
    this.narrations.clear();
    this.buffers.clear();
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {});
    this.context = null;
  }
}

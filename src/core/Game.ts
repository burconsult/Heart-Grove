import { GardenShot, type Shot } from '../render/GardenShot';
import { EchoBearing } from '../world/EchoBearing';
import { createEchoGuide, createMoonflowers } from '../render/MothSong';
import { echoRoute, echoes, recoveredEchoes, type Echo } from '../world/MothSong';
import { MothSongPanel } from '../ui/MothSongPanel';
import { MathUtils, Object3D, Vector3 } from 'three';
import { EventBus } from './EventBus';
import { Input } from './Input';
import { Controller, Pad } from './Gamepad';
import { navigateMenu } from '../ui/ControllerMenu';
import { fieldActions, fieldwork, type Fieldwork } from '../content/fieldwork';
import { FieldworkPanel } from '../ui/FieldworkPanel';
import { Wayfinder } from '../world/Wayfinder';
import {
  ProfileStore,
  normalizePlayerProfile,
  type PlayerProfile,
} from './ProfileStore';
import { Time } from './Time';
import type { GameEvents } from './GameEvents';
import { Renderer } from '../render/Renderer';
import { BloomReactionSystem } from '../render/BloomReactionSystem';
import { FestivalWaltz } from '../render/FestivalWaltz';
import { StepGarden } from '../render/StepGarden';
import { GuidePortrait } from '../render/GuidePortrait';
import { GardenerPortrait } from '../render/GardenerPortrait';
import { CameraRig } from '../player/CameraRig';
import { InteractionSensor, tappedSite } from '../player/InteractionSensor';
import { PlayerController } from '../player/PlayerController';
import { GardenWalk, gardenRoute, gardenTap } from '../player/GardenWalk';
import { TraversalCollisionSystem } from '../player/TraversalCollisionSystem';
import { SettingsStore } from './SettingsStore';
import { PerformanceMonitor } from './PerformanceMonitor';
import { GROVE_ARRIVAL } from '../content/layout/worldLayout';
import { groveChapter, groveEncounters, groveObjective, storyPages, storyTarget, type GroveChapter, type GroveEncounter } from '../world/GroveStory';
import { storyPerformance } from '../content/dialogue/storyPerformance';
import { answerLead } from '../content/dialogue/gateSong';
import { FestivalDuet } from '../render/FestivalDuet';
import { gardenerFarewell, journeyLines } from '../content/dialogue/journey';
import { festivalReel, ReelPlayhead } from '../content/festivalReel';
import type { NPC } from '../entities/NPC';
import { GroveConversation } from '../ui/GroveConversation';
import {
  GameAnalytics,
  type PublicStats,
} from './Analytics';
import { AudioManager } from '../audio/AudioManager';
import { DialoguePanel } from '../ui/DialoguePanel';
import { Hud, type GuideChoice, type HudPanelState } from '../ui/Hud';
import { IntroOverlay } from '../ui/IntroOverlay';
import { MobileControls } from '../ui/MobileControls';
import { horizonReady, warmHorizon } from '../render/ValleySky';
import { PortalPassage } from '../ui/PortalPassage';
import { PortalFarewellOverlay } from '../ui/PortalFarewellOverlay';
import {
  downloadSouvenirCard,
  prepareSouvenirCard,
  type SouvenirCardData,
} from '../ui/SouvenirCard';
import { RegionController } from '../world/RegionController';
import { WorldState } from '../world/WorldState';
import type {
  Interactable,
} from '../entities/Interactable';
import type { RegionStage } from '../world/types';
import type { SettingsData } from '../world/types';
import type { GameSceneId, SceneRuntime } from '../render/regions/types';
import {
  CREATURE_CARE_GOAL,
  CREATURE_CARE_TASK_IDS,
  WILDLIFE_INTERACTION_IDS,
} from '../content/journeyCounters';

export type SceneRuntimeFactory = (
  world: WorldState,
  sceneId?: GameSceneId,
) => SceneRuntime;

export interface GameOptions {
  sceneRuntimeFactory: SceneRuntimeFactory;
}

const INTERACTION_FOCUS_HOLD_SECONDS = 3.2;
const ACTIVE_SPEAKER_FOCUS_RANGE = 8.5;
const TASK_INTERACTION_FOCUS_MAX_STRENGTH = 0.72;
const NPC_SPEAKER_FOCUS_MAX_STRENGTH = 0.86;
export class Game {
  private readonly time = new Time();
  private readonly events = new EventBus<GameEvents>();
  private readonly root: HTMLDivElement;
  private readonly renderer: Renderer;
  private readonly input: Input;
  private readonly controller = new Controller();
  private explainedControllerSound = false;
  private readonly settingsStore = new SettingsStore();
  private currentSettings = this.settingsStore.load();
  private readonly performanceMonitor = new PerformanceMonitor();
  private readonly profileStore = new ProfileStore();
  private profile = this.profileStore.load();
  private readonly audio = new AudioManager(this.settingsStore);
  private readonly analytics = new GameAnalytics();
  private readonly world = new WorldState(this.events);
  private readonly sceneRuntimeFactory: SceneRuntimeFactory;
  private sceneRuntime: SceneRuntime;
  private readonly traversal: TraversalCollisionSystem;
  private readonly bloom: BloomReactionSystem;
  private steps?: StepGarden;
  private readonly cameraRig: CameraRig;
  private readonly player: PlayerController;
  private readonly interactionSensor = new InteractionSensor(3.2);
  private readonly hud: Hud;
  private readonly dialogue: DialoguePanel;
  private readonly fieldPanel: FieldworkPanel;
  private readonly songbook: MothSongPanel;
  private trackedEcho: Echo | null = null;
  private echoTarget?: { site: Interactable; direction: EchoBearing };
  private echoGuide?: ReturnType<typeof createEchoGuide>;
  private moonflowers?: ReturnType<typeof createMoonflowers>;
  private lastRipple = -Infinity;
  private readonly wayfinder: Wayfinder;
  private readonly walking = new GardenWalk();
  private destination?: Interactable;
  private guideChoice?: GuideChoice;
  private guidedSite?: Interactable;
  private followUpStep = false;
  private fieldSite: Interactable | null = null;
  private trail: { stops: Vector3[]; step: number; label: string; accent: string } | null = null;
  private readonly trailProgress = new Map<string, number>();
  private readonly introOverlay: IntroOverlay;
  private portrait?: GardenerPortrait;
  private guidePortrait?: GuidePortrait;
  private preparedOpening = false;
  private readonly mobileControls: MobileControls;
  private readonly farewellOverlay: PortalFarewellOverlay;
  private readonly conversation: GroveConversation;
  private chapter: GroveChapter = 'gardens';
  private encounter: GroveEncounter | null = null;
  private pageIndex = 0;
  private pageAge = 0;
  private duet?: FestivalDuet;
  private retelling = false;
  private listeningTo?: NPC;
  private reply?: { toward: Vector3; gaze: Vector3; age: number };
  private escort?: { target: Interactable; still: number };
  private firstDance: { partner?: NPC; floor?: FestivalWaltz; playhead: ReelPlayhead; lastAge: number } | null = null;
  private chapterGreetingShown = false;
  private pathVoiceStarted = false;
  private festivalCuePending = false;
  private readonly regionControllers: RegionController[];
  private currentInteractable: Interactable | null = null;
  private lastInteractionId: string | null = null;
  private activeRegionId = 'heart_grove';
  private shot?: GardenShot;
  private heartPending = false;
  private observingGarden = false;
  private repairReply?: {at: number; reward: () => void; speak?: () => void; bloom?: boolean};
  private animalFocus = false;
  private passage?: PortalPassage;
  private restingGrove?: {
    runtime: SceneRuntime;
    steps?: StepGarden;
    echoGuide?: ReturnType<typeof createEchoGuide>;
    moonflowers?: ReturnType<typeof createMoonflowers>;
  };
  private rafId = 0;
  private readonly knownRegionStages = new Map<string, RegionStage>();
  private readonly introductions = new Set<string>();
  private readonly eventUnsubscribers: Array<() => void> = [];
  private interactionFocusTarget: Vector3 | null = null;
  private interactionFocusStrength = 0;
  private interactionFocusExpiresAt = 0;

  constructor(root: HTMLDivElement, options: GameOptions) {
    this.root = root;
    this.sceneRuntimeFactory = options.sceneRuntimeFactory;
    const initialSummary = this.world.getValleySummary();
    const initialCharmSummary = this.world.getBloomCharmSummary();
    this.chapter = groveChapter(this.world.getGroveMilestone(), initialSummary.completedTasks === initialSummary.totalTasks);
    this.sceneRuntime = this.sceneRuntimeFactory(this.world, 'hub');
    this.restoreAwakening();
    this.traversal = new TraversalCollisionSystem(
      this.sceneRuntime.colliders,
      this.sceneRuntime.boundsHalfExtent,
    );
    this.bloom = new BloomReactionSystem(this.sceneRuntime.scene);
    this.wayfinder = new Wayfinder(this.traversal);
    this.steps = new StepGarden(this.sceneRuntime.scene, this.sceneRuntime.waterAt);
    this.renderer = new Renderer(root, this.settingsStore);
    this.renderer.attachScene(this.sceneRuntime.scene);
    this.renderer.setPortalSurfaces(this.sceneRuntime.portalSurfaces);
    this.renderer.canvas.tabIndex = -1;
    this.renderer.canvas.setAttribute('aria-label', 'Heart Grove garden');
    this.input = new Input(this.renderer.canvas, hint => {
      if (this.controller.active) return;
      this.hud.setToast(hint === 'free'
        ? 'Mouse free · Click the garden to look around.'
        : 'Drag to look around, or use the arrow keys.');
    });
    this.cameraRig = new CameraRig(this.renderer.camera);
    this.cameraRig.setScene(this.sceneRuntime.scene);
    const onTrail = this.chapter === 'trail' || this.chapter === 'lantern';
    const trailSpawn = new Vector3(...GROVE_ARRIVAL.spawn);
    if (this.chapter === 'lantern') trailSpawn.set(GROVE_ARRIVAL.lantern[0] + 1.5, 1.1, GROVE_ARRIVAL.lantern[2] - 0.7);
    this.player = new PlayerController(
      onTrail ? trailSpawn : this.sceneRuntime.defaultSpawn.clone(),
      this.profile.color,
      this.traversal,
      this.sceneRuntime.elevationSurfaces,
      this.sceneRuntime.boundsHalfExtent,
      onTrail ? GROVE_ARRIVAL.facingYaw : this.sceneRuntime.spawnFacingYaw,
    );
    this.player.setBloomLeapUnlocked(initialCharmSummary.collected > 0);
    this.sceneRuntime.scene.add(this.player.group);
    this.cameraRig.arrive(this.player.position, this.player.group.rotation.y);

    this.eventUnsubscribers.push(
      this.settingsStore.subscribe((settings) => {
        this.applySettings(settings);
      }),
    );

    this.hud = new Hud(root, this.settingsStore);
    this.songbook = new MothSongPanel(root, target => {
      this.trackedEcho = target;
      this.closeSongbook();
      this.wayfinder.hide();
      this.syncEchoRoute();
      this.syncHud();
      if (target) this.triggerPulse();
    }, () => this.closeSongbook(), song => this.audio.playMothSong(song));
    this.hud.onSongbook(() => this.openSongbook());
    this.dialogue = new DialoguePanel(this.hud.layer, () => this.audio.holdingCaption);
    this.sceneRuntime.scene.add(this.wayfinder.group);
    this.fieldPanel = new FieldworkPanel(
      root,
      () => this.endFieldwork(false),
      () => this.endFieldwork(true),
      (note) => this.audio.playFieldNote(note),
      this.toggleWalk,
    );
    this.mobileControls = new MobileControls(root, this.input, {
      onTap: (x, y) => this.walkToTap(x, y),
      onActivate: () => {
        this.wakeAudio();
      },
      onInteract: () => {
        this.wakeAudio();
        this.tryInteract();
      },
      onPulse: () => {
        this.wakeAudio();
        this.triggerPulse();
      },
    });
    this.introOverlay = new IntroOverlay(
      root,
      this.profile,
      {
        preloadNarration: () => {
          this.audio.preloadUiNarration('intro');
        },
        playNarration: (onEnded) => this.audio.playUiNarration('intro', onEnded),
        stopNarration: () => {
          this.audio.stopUiNarration();
        },
        isMuted: () => this.audio.muted,
      },
      (profile) => {
        this.applyProfile(profile);
        root.classList.remove('intro-open');
        this.performanceMonitor.reset();
        const fresh = !this.world.hasSavedJourney;
        this.world.beginJourney();
        this.syncAudioWorldState();
        if (fresh) this.startShot('path');
        else this.beginGroveVisit();
        this.wakeAudio();
        this.restorePlayableInput();
      },
      (profile) => {
        this.applyProfile(profile);
        this.resetGame();
      },
      this.world.hasSavedJourney ? { ...initialSummary, chapter: this.chapter } : undefined,
    );
    this.farewellOverlay = new PortalFarewellOverlay(root,
      () => this.finishVisit(false), () => this.finishVisit(true),
      () => downloadSouvenirCard(this.buildSouvenirCardData()),
      () => {
        this.input.setMode('paused');
        this.input.releasePointerLock();
      });
    this.conversation = new GroveConversation(root,
      () => this.closeConversation(true),
      () => this.closeConversation(false),
      () => this.readPage(),
      () => {
        if (this.encounter) {
          this.pageIndex = storyPages[this.encounter].length - 1;
          this.readPage();
        }
      },
    );

    this.regionControllers = this.world.getRegionIds().map(
      (regionId) =>
        new RegionController(regionId, this.world, this.events, (snapshot) => {
          this.sceneRuntime.applyRegion(regionId, snapshot, this.player.position);
        }),
    );
    this.captureRegionStages();

    this.installStoryLantern();
    this.syncGroveStory();
    this.registerEvents();
    this.applyProfile(this.profile);
    this.syncNpcStates();
    this.syncHud();
    this.syncRendererMood();
    this.syncAudioWorldState();
    this.sceneRuntime.setActiveRegion?.(this.activeRegionId);
    this.hud.setMuted(this.audio.muted);
    root.classList.add('intro-open');
    this.introOverlay.show();
    void this.updatePublicStats(this.analytics.recordVisit());
  }

  start(): void {
    this.loop();
  }

  private registerEvents(): void {
    this.renderer.canvas.addEventListener(
      'pointerdown',
      () => {
        this.wakeAudio();
      },
      { once: true },
    );

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('blur', this.stopWalk);
    this.hud.onWalk(this.toggleWalk);
    this.hud.onChoosePlace(choice => {
      this.guideChoice = choice;
      this.syncHud();
      this.toggleWalk();
    });
    this.hud.onPulse(() => {
      this.wakeAudio();
      this.triggerPulse();
    });
    this.hud.onUse(() => {
      this.wakeAudio();
      this.tryInteract();
    });

    this.eventUnsubscribers.push(
      this.events.on('taskCompleted', (result) => {
        this.syncGroveStory();
        this.syncHud();
        this.syncNpcStates();
        this.syncRendererMood();
        this.syncAudioWorldState();
        const region = this.world.getRegionSnapshot(result.regionId);
        const task = this.world.getTaskDefinition(result.taskId);
        // Progress and saving remain synchronous. Only presentation waits
        // for the visible action, on the same capped clock as the scene.
        const seconds: Record<string, number> = {
          free_pollinators: 6.6, guide_foxes_home: 7.1, free_forest_spirit: 6.4,
          plant_lotus_seeds: 7.3, clear_ash_beds: 5.2, listen_to_whisper_tree: 4.9,
        };
        const wait = this.currentSettings.reducedMotion ? 1.2 : seconds[result.taskId] ?? 4.25;
        const lastRepair = region.completedTasks.length === this.world.getTasksForRegion(result.regionId).length;
        const keeper = this.world.getNpcDefinitions().find(person => person.regionId === region.id);
        this.repairReply = {at: this.time.elapsed + wait, bloom:lastRepair, reward: () => this.hud.showReward({
          kicker:
            lastRepair
              ? 'A garden in bloom'
              : region.displayName,
          title:
            lastRepair
              ? `${region.displayName} is thriving`
              : fieldwork[result.taskId]?.outcome ?? result.taskName,
          copy:
            lastRepair
              ? this.chapter === 'homecoming'
                ? 'All four gate lanterns are shining. Come home to Juniper for the Night Bloom Festival.'
                : `A flower has opened on your cape. ${keeper?.displayName ?? 'The keeper'} can visit the Heart Tree again.`
              : task.resultDescription ?? task.description,
          accent: region.accent,
        })};

        const summary = this.world.getValleySummary();
        if (summary.completedTasks === summary.totalTasks) {
          this.heartPending = true;
          void this.updatePublicStats(this.analytics.recordGameComplete());
        }
      }),

      this.events.on('regionStateChanged', (snapshot) => {
        if (snapshot.id !== 'heart_grove') {
          const previousStage = this.knownRegionStages.get(snapshot.id);
          this.knownRegionStages.set(snapshot.id, snapshot.stage);
          if (previousStage !== 'thriving' && snapshot.stage === 'thriving') {
            if (!this.repairReply) this.audio.playRegionBloomCue();
          }
        }

        this.syncHud();
        this.syncNpcStates();
        this.syncRendererMood();
        this.syncAudioWorldState();
      }),

      this.events.on('collectibleCollected', (result) => {
        const firstCharm = result.collected === 1;
        this.player.setBloomLeapUnlocked(true);
        const echo = echoes.find(item => item.id === result.id);
        if (echo) {
          if (this.trackedEcho === echo) {
            this.trackedEcho = null;
            this.syncEchoRoute();
            this.wayfinder.hide();
          }
          const song = recoveredEchoes(this.world);
          const complete = song.length === echoes.length;
          this.audio.playMothSong(complete ? song : [echo]);
          if (complete) this.growMoonflowers();
          this.syncHud();
          this.hud.showReward({
            kicker: complete ? 'The Moth’s Song · All five verses' : `The Moth’s Song · Verse ${song.length} of ${echoes.length}`,
            title: echo.name,
            copy: complete ? 'Moonflowers now open with every Life Pulse. Hear the whole song in Echoes.'
              : firstCharm ? 'Bloom Leap unlocked. Jump again in midair to spring higher. Hear your first verse in Echoes.'
              : echo.discoveryText!,
            accent: result.accent,
          });
          return;
        }
        this.syncHud();
        this.hud.showReward({
          kicker: firstCharm ? 'First charm · Ability unlocked' : 'Bloom Charm found',
          title: firstCharm ? 'Bloom Leap' : `${result.collected} of ${result.total} gathered`,
          copy: firstCharm
            ? `${this.controller.active ? 'Press A' : this.mobileControls.isVisible ? 'Tap Jump' : 'Press Space'} again in midair to spring from a bloom. Land to recharge.`
            : 'The charm is saved. Keep exploring the edges for hidden memories.',
          accent: result.accent,
        });
      }),

      this.events.on('npcInteracted', () => {
        this.syncHud();
      }),
    );

    this.hud.onToggleMute(() => this.toggleSound());

    this.hud.onSaveKeepsake(() => downloadSouvenirCard(this.buildSouvenirCardData()));
    this.hud.onReset(button => this.introOverlay.confirmNewGame(button));

    this.hud.onGuideToggle((open) => {
      this.syncGuideInputState(open);
    });
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    this.wakeAudio();

    // Some browsers consume Escape before it reaches the page. If it does
    // arrive, free the mouse without also dismissing or skipping a scene.
    if (event.code === 'Escape' && this.input.isPointerLocked) {
      event.preventDefault();
      this.input.releasePointerLock();
      return;
    }

    if (this.shot && event.code !== 'KeyM') {
      if (!event.repeat && ['Escape','Enter','Space','KeyE','KeyF','KeyW','KeyA','KeyS','KeyD'].includes(event.code)) {
        event.preventDefault();
        this.finishShot();
      }
      return;
    }
    if (this.passage && event.code !== 'KeyM') {
      if (event.code === 'Space') event.preventDefault();
      return;
    }
    if (event.repeat) {
      return;
    }

    if (this.songbook.isOpen && event.code !== 'KeyM') {
      if (event.code === 'KeyB' || event.code === 'Escape') {
        event.preventDefault();
        this.closeSongbook();
      }
      return;
    }
    if (this.fieldPanel.isModal && event.code !== 'KeyM') return;
    if (this.hud.isGuideOpen && event.code !== 'Escape' && event.code !== 'KeyM') return;
    if (this.trail && !this.hud.isGuideOpen && event.code === 'Escape') {
      this.endFieldwork(false);
      return;
    }

    if ((this.farewellOverlay.isOpen || this.reply) && event.code !== 'KeyM') return;

    if (this.conversation.isOpen && event.code !== 'KeyM') {
      if (event.code === 'KeyE') {
        event.preventDefault();
        this.closeConversation(true);
      }
      return; // Native dialog handles Escape, Tab and the focused button.
    }

    if (this.introOverlay.isOpen && (event.code !== 'KeyM' || event.target instanceof HTMLInputElement)) {
      return;
    }

    switch (event.code) {
      case 'Escape': {
        event.preventDefault();
        this.hud.toggleGuide();
        break;
      }

      case 'KeyE': {
        this.tryInteract();
        break;
      }

      case 'KeyB': {
        if (!event.ctrlKey && !event.metaKey && !event.altKey) this.openSongbook();
        break;
      }

      case 'KeyC': {
        if (!event.ctrlKey && !event.metaKey && !event.altKey) this.recenterCamera();
        break;
      }

      case 'KeyQ': {
        this.triggerPulse();
        break;
      }

      case 'KeyF': {
        if (!event.ctrlKey && !event.metaKey && !event.altKey) this.toggleWalk();
        break;
      }

      case 'KeyM': {
        this.toggleSound();
        break;
      }
    }
  };

  private recenterCamera(): void {
    if (this.firstDance || this.escort || this.observingGarden || this.walking.active) return;
    this.endCharacterShot();
    this.clearInteractionFocus();
    this.cameraRig.recenter(this.player.group.rotation.y, this.currentSettings.reducedMotion);
  }

  private pollController(): void {
    const inMenu = this.introOverlay.isOpen || this.hud.isGuideOpen || this.fieldPanel.isModal ||
      this.farewellOverlay.isOpen || this.conversation.isOpen || this.songbook.isOpen;
    const pad = this.controller.poll(inMenu);
    if (this.controller.active !== this.root.hasAttribute('data-gamepad')) {
      this.root.toggleAttribute('data-gamepad', this.controller.active);
      if (this.controller.active && this.input.isPointerLocked) this.input.releasePointerLock();
      this.hud.updatePanel(this.buildHudPanel());
    }
    this.input.setGamepad(0, 0, false);
    if (!pad) return;
    if (pad.changed) this.wakeAudio();
    if (this.shot) {
      if ([Pad.confirm, Pad.use, Pad.back, Pad.menu].some(pad.pressed)) this.finishShot();
      return;
    }
    if (this.passage || this.reply) return;
    if (inMenu) {
      navigateMenu(pad, this.time.delta);
      return;
    }

    // Handle scene changes before applying movement so the same frame cannot
    // also jump, skip a page, or turn the camera behind an opened dialog.
    if (pad.pressed(Pad.menu)) { this.hud.toggleGuide(); return; }
    if (pad.pressed(Pad.view)) { this.openSongbook(); return; }
    if (pad.pressed(Pad.use)) { this.tryInteract(); return; }
    if (pad.pressed(Pad.back)) {
      if (this.walking.active) this.stopWalk();
      else if (this.trail) this.endFieldwork(false);
      return;
    }
    this.input.setGamepad(pad.move.x, pad.move.y, pad.sprint);
    const rate = this.time.delta * 990 * (.36 + .64 * Math.hypot(pad.look.x, pad.look.y));
    this.input.addLookDelta(pad.look.x * rate, pad.look.y * rate);
    this.input.addZoomDelta(pad.zoom * this.time.delta * 1.8);
    if (pad.pressed(Pad.recenter)) this.recenterCamera();
    if (pad.pressed(Pad.confirm)) this.input.requestJump();
    if (pad.pressed(Pad.walk)) this.toggleWalk();
    if (pad.pressed(Pad.left)) this.triggerPulse();
  }

  private toggleSound() {
    const muted = this.audio.toggleMute(!this.introOverlay.isOpen);
    if (!muted && this.firstDance) this.audio.playJourneyCue('welcome', this.firstDance.playhead);
    this.hud.setMuted(muted);
    this.conversation.setMuted(muted);
    this.introOverlay.syncMuteState();
    this.hud.setToast(muted ? 'Audio muted.' : 'Audio restored.');
  }

  private loop = (): void => {
    this.time.tick();
    this.pollController();
    if (!this.shot && this.repairReply && this.time.elapsed >= this.repairReply.at &&
        !this.hud.isGuideOpen && !this.songbook.isOpen && !this.introOverlay.isOpen && !this.fieldPanel.isModal) {
      const id = this.sceneRuntime.id;
      if (this.repairReply.bloom && id !== 'hub') this.startShot(id);
      else this.presentRepair();
    }
    if (this.passage) {
      this.crossGate(this.passage);
      // Once the veil lifts, draw the new controls, portrait and garden
      // together. Otherwise the first caption shifts as the face arrives.
      if (this.passage) {
        this.rafId = window.requestAnimationFrame(this.loop);
        return;
      }
    }
    if (this.introOverlay.isOpen) {
      const view = this.introOverlay.portrait;
      if (view) {
        const reduced = this.currentSettings.reducedMotion;
        this.portrait ??= new GardenerPortrait(view, this.world.getValleySummary().thrivingRegions, reduced,
          this.capeFlowers(), this.chapter !== 'trail');
        this.portrait.draw(this.renderer.renderer, view, this.time.delta, reduced);
      } else if (!this.preparedOpening && this.time.elapsed > .28 && !document.hidden) {
        // Give the title a chance to paint first. Starting right away still works.
        this.preparedOpening = true;
        this.renderer.prepareOpening();
      }
      this.input.clearJumpRequests();
      this.mobileControls.setActive(false);
      this.rafId = window.requestAnimationFrame(this.loop);
      return;
    }
    if (this.farewellOverlay.rolling) {
      // The opaque credits own the screen. Keep the festival music playing
      // without drawing an entire hidden valley behind it.
      this.input.clearJumpRequests();
      this.rafId = window.requestAnimationFrame(this.loop);
      return;
    }
    if (this.portrait) {
      this.portrait.dispose();
      this.portrait = undefined;
    }
    this.moonflowers?.update(this.time.delta, this.currentSettings.reducedMotion);
    this.performanceMonitor.recordFrame(this.time.frameSeconds);
    this.renderer.observeFrame(this.time.frameSeconds);

    if (
      this.reply ||
      this.farewellOverlay.isOpen ||
      this.conversation.isOpen ||
      this.songbook.isOpen ||
      this.fieldPanel.isModal ||
      this.hud.isGuideOpen
    ) {
      this.input.clearJumpRequests();
      this.mobileControls.setActive(false);
      if (this.encounter) this.updateConversation(this.encounter);
      if (this.reply) this.updateReply();
      this.sceneRuntime.tick(
        this.time.delta,
        this.time.elapsed,
        this.renderer.camera,
        this.audio,
        this.player.position,
      );
      this.bloom.update(this.time.delta);
      this.audio.update(this.time.delta, this.player.position, this.cameraRig.yaw);
      this.renderer.render(this.sceneRuntime.scene, this.time.delta);
      this.rafId = window.requestAnimationFrame(this.loop);
      return;
    }

    if (this.shot) {
      const shot = this.shot;
      if (shot.cue) {
        const {speakerId,text} = journeyLines.path;
        shot.say(this.currentSettings.subtitles ? text : '');
        if (!this.audio.muted) this.audio.playDialogueLine(speakerId,text);
      }
      this.input.clearJumpRequests();
      this.audio.update(this.time.delta,this.player.position,this.cameraRig.yaw);
      const done = shot.draw(this.time.frameSeconds,this.audio.holdingCaption,this.sceneRuntime.setAwakening);
      this.drawArrival();
      if (done) this.finishShot();
      this.rafId = window.requestAnimationFrame(this.loop);
      return;
    }

    this.mobileControls.setActive(!this.hud.isGuideOpen && !this.conversation.isOpen);
    const story = !!(this.firstDance || this.escort);
    const guided = this.listeningTo || this.observingGarden || this.walking.active || this.guidedSite;
    const look = this.input.consumeLookDelta(this.time.delta, story ? 'story' : guided ? 'guided' : 'free');
    if (this.input.steering || (this.currentSettings.reducedMotion && !this.observingGarden)) this.cameraRig.cancelTurn();
    if ((this.walking.active || this.guidedSite) &&
        (this.input.steering || Math.abs(look.x) + Math.abs(look.y) > 1)) this.stopWalk();
    if (this.walking.active) {
      const friend = this.guidedSite?.kind === 'animal' ? this.guidedSite : undefined;
      // A friend can cross the path while we approach. Stop there, not at
      // its old perch. Allow one correction on arrival, never an endless chase.
      const met = friend && this.interactionSensor.inReach(friend, this.player.position, this.world);
      if (met) this.walking.stop();
      let direction = this.walking.direction(this.player.position, this.time.delta);
      if (!direction && friend && !met && this.followUpStep && friend.isActive(this.world)) {
        this.followUpStep = false;
        const point = friend.object.getWorldPosition(new Vector3());
        this.walking.start(gardenRoute(this.traversal, this.player.position, point, 1.6));
        direction = this.walking.direction(this.player.position, this.time.delta);
      }
      if (!direction) {
        this.setWalking(false);
        if (!this.trail) this.wayfinder.hide();
        if (this.guidedSite && this.interactionSensor.inReach(this.guidedSite, this.player.position, this.world)) {
          this.audio.playArrival();
          if (!this.currentSettings.reducedMotion) {
            const {kind, object} = this.guidedSite;
            this.cameraRig.faceSite(this.player.position, object.getWorldPosition(new Vector3()),
              kind === 'gate' ? object.rotation.y : undefined);
          }
        }
      } else if (!this.currentSettings.reducedMotion && (this.guidedSite || this.trail)) {
        this.cameraRig.faceWalk(direction, this.time.delta);
      }
    }
    const zoom = this.input.consumeZoomDelta(this.time.delta, story);
    const manualLook = zoom || Math.abs(look.x) + Math.abs(look.y) > .01;
    if (((this.firstDance || this.listeningTo) && (manualLook || this.input.steering || this.walking.active)) ||
        (this.listeningTo && this.dialogue.getFocusSpeakerId() !== this.listeningTo.id)) {
      this.endCharacterShot();
    }
    this.cameraRig.applyLook(look);
    this.cameraRig.applyZoom(zoom);
    const movementYaw = this.cameraRig.walkYaw(this.input, this.time.delta,
      this.currentSettings.cameraFollow && !this.currentSettings.reducedMotion && !story && !guided && !this.animalFocus,
      this.player.isGrounded && this.player.travelSpeed > .1);
    const bloomLeap = this.player.update(this.time.delta, this.input, movementYaw, this.walking.waypoint, this.escort ? .48 : .84);
    if (bloomLeap) {
      this.bloom.spawnBurst(this.player.position, this.profile.color, 0.9);
      this.audio.playFieldNote(2);
    }
    this.updateActiveRegion();
    const landed = this.player.consumeLandedThisFrame();
    const footfall = this.player.figure.footfall;
    const footing = footfall?.footing ?? this.player.footing;
    this.steps?.update(this.time.delta, this.player.position, this.player.isGrounded && footing === 'earth', landed, footfall);
    this.audio.updateMovement(
      footfall?.side ?? 0,
      this.player.travelSpeed,
      this.player.consumeJumpedThisFrame(),
      landed,
      this.player.consumeSprintBurstThisFrame(),
      footing,
    );
    this.audio.update(this.time.delta, this.player.position, this.cameraRig.yaw);

    const activeSpeakerId = this.dialogue.getActiveSpeakerId();
    for (const npc of this.sceneRuntime.npcs) {
      const addressing = npc.id === activeSpeakerId;
      npc.setSpeaking(addressing && this.audio.isDialoguePlaying(), this.player.position, this.currentSettings.reducedMotion, addressing,
        addressing ? this.audio.dialoguePose() : undefined, undefined,
        this.listeningTo === npc ? this.cameraRig.conversationLook : 0);
    }

    for (const interactable of this.sceneRuntime.interactables) {
      interactable.update?.(this.time.elapsed);
    }

    if (!this.walking.active && this.guidedSite &&
        !this.interactionSensor.inReach(this.guidedSite, this.player.position, this.world)) this.guidedSite = undefined;
    this.currentInteractable = this.walking.active ? null : this.interactionSensor.resolve(
      this.player.position, this.sceneRuntime.interactables, this.world, this.cameraRig.yaw,
      this.destination, this.guidedSite ?? this.nearbyStoryContact(),
    );

    const leaveGreeting = this.animalFocus && (manualLook || this.input.steering ||
      this.player.speed > 0 || !this.player.isGrounded || this.time.elapsed > this.interactionFocusExpiresAt);
    if (leaveGreeting || (this.observingGarden && (this.time.elapsed > this.interactionFocusExpiresAt ||
        this.input.steering || this.player.speed > 0.3 || zoom || Math.abs(look.x) + Math.abs(look.y) > 2))) {
      this.clearInteractionFocus();
    }
    const focus = this.resolveCameraFocus();
    this.cameraRig.setFocus(focus.target, focus.strength, this.observingGarden || this.animalFocus);
    const danceAge = this.firstDance?.playhead.age() ?? 0;
    if (danceAge >= festivalReel.duration) {
      this.endCharacterShot();
      // An encore is voluntary: reprise the gardener’s response, not the story or its rewards.
      if (this.chapter === 'farewell') this.startReply();
      else this.escortTo('sable');
    }
    const floor = this.firstDance?.floor;
    if (floor && this.firstDance?.partner) {
      const partner = this.firstDance.partner.object.position;
      const previous = this.firstDance.lastAge;
      this.cameraRig.frameFirstDance(floor.visitor, partner, danceAge, this.sceneRuntime.npcs, floor.reduced);
      if (!floor.reduced) this.steps?.dance(floor.visitor, partner, previous, danceAge);
      if (!floor.reduced && previous < festivalReel.finalNote && danceAge >= festivalReel.finalNote) {
        const between = floor.centre.clone().setY(partner.y + .1);
        this.bloom.spawnBurst(between, '#ffdb94', 1.54);
        this.sceneRuntime.pulse?.(between);
      }
      this.firstDance.lastAge = danceAge;
    } else if (this.listeningTo) {
      const npc = this.listeningTo;
      this.cameraRig.frameConversation(this.player.position, npc.object, this.time.delta, this.currentSettings.reducedMotion,
        window.innerHeight, this.dialogue.frame, npc.figureScale, this.sceneRuntime.npcs);
    } else {
      this.cameraRig.update(this.player.position, this.time.delta);
    }

    if (this.escort && !this.walking.active) {
      const { target } = this.escort;
      if (target !== this.currentInteractable || !this.nearStoryPoint(target, 3.2)) this.stopWalk();
      else if ((this.escort.still += this.time.delta) >= .48) {
        this.stopWalk();
        if (target.id === 'sable') this.openConversation('farewell', target);
        else this.visitBloomArch();
      }
    }
    this.greetAtHeartTree();
    this.updateFieldTrail();
    this.wayfinder.update(this.player.position, this.time.elapsed, this.currentSettings.reducedMotion, this.walking.waypoint);
    if (this.echoTarget && this.trackedEcho && !this.fieldSite && !this.conversation.isOpen && !this.firstDance) {
      this.echoGuide ??= createEchoGuide(this.sceneRuntime.scene);
      const target = this.echoTarget.site.object.position;
      const bearing = this.echoTarget.direction.toward(this.player.position, target);
      const distance = this.echoGuide.update(this.player.position, target, bearing,
        this.time.elapsed, this.currentSettings.reducedMotion, this.trackedEcho.accent);
      this.hud.pointAlongPath(bearing + this.cameraRig.yaw, distance);
    } else {
      this.echoGuide?.hide();
      if (this.wayfinder.group.visible && !this.trail && !this.walking.active) {
        this.hud.pointAlongPath(this.wayfinder.bearing + this.cameraRig.yaw, this.wayfinder.distance);
      } else this.hud.hideBearing();
    }
    const primary = !!this.currentInteractable && this.currentInteractable === this.destination;
    const activity = primary && this.currentInteractable?.kind === 'task'
      && fieldwork[this.currentInteractable.id];
    const greeting = !this.repairReply && this.currentInteractable?.kind === 'animal';
    const prompt = this.firstDance || this.fieldSite || (this.observingGarden && !greeting) ? null
      : activity ? fieldActions[activity.kind]
      : this.storyPrompt() ?? this.currentInteractable?.getPrompt(this.world) ?? null;
    this.hud.setPrompt(prompt, primary && !!prompt);

    this.sceneRuntime.tick(
      this.time.delta,
      this.time.elapsed,
      this.renderer.camera,
      this.audio,
      this.player.position,
    );
    this.bloom.update(this.time.delta);
    const bust = activeSpeakerId && !this.listeningTo && this.currentSettings.subtitles
      ? this.sceneRuntime.npcs.find(npc => npc.id === activeSpeakerId)?.bust : undefined;
    if (bust && !this.conversation.isOpen) {
      if (this.guidePortrait?.source !== bust) this.guidePortrait = new GuidePortrait(bust);
      this.guidePortrait.draw(this.renderer.renderer, this.dialogue.portrait, this.time.elapsed, this.currentSettings.reducedMotion);
      this.dialogue.showPortrait();
    }
    floor?.pose(danceAge);
    this.renderer.render(this.sceneRuntime.scene, this.time.delta);
    floor?.restore();

    this.rafId = window.requestAnimationFrame(this.loop);
  };

  private syncGuideInputState(open = this.hud.isGuideOpen): void {
    if (open) {
      this.stopWalk();
      this.endCharacterShot();
      this.input.setMode('paused');
      // The field guide contains native selects and settings.
      this.input.releasePointerLock();
      this.mobileControls.setActive(false);
      return;
    }

    this.restorePlayableInput();
  }

  private restorePlayableInput(): void {
    const canPlay =
      !this.shot && !this.passage &&
      !this.introOverlay.isOpen &&
      !this.reply &&
      !this.farewellOverlay.isOpen &&
      !this.conversation.isOpen &&
      !this.songbook.isOpen &&
      !this.fieldPanel.isModal &&
      !this.hud.isGuideOpen;

    this.input.clearJumpRequests();
    this.mobileControls.setActive(canPlay);

    if (canPlay) {
      if (this.controller.active && !this.explainedControllerSound && !this.audio.muted &&
          navigator.userActivation?.hasBeenActive === false) {
        this.explainedControllerSound = true;
        this.hud.setToast('Click the garden or press a key for sound.');
      }
      this.input.setMode('play');
      this.renderer.canvas.focus({ preventScroll: true });
    }
  }

  private syncHud(): void {
    this.hud.updatePanel(this.buildHudPanel());
    const destination = this.nextDestination();
    if (this.destination !== destination) this.stopWalk();
    this.destination = destination;
    this.hud.setDestination(destination?.id);
    const inGrove = this.sceneRuntime.id === 'hub' && !this.trackedEcho;
    this.hud.setFestivalActions(this.chapter === 'farewell', inGrove,
      inGrove && (this.chapter === 'gardens' || this.chapter === 'farewell'));
    const charmSummary = this.world.getBloomCharmSummary();
    this.hud.setCharmCount(charmSummary.collected, charmSummary.total);
  }

  private nextDestination(): Interactable | undefined {
    if (this.echoTarget) return this.echoTarget.site;
    if (!this.guideChoice && this.chapter === 'farewell' && this.sceneRuntime.id === 'hub') {
      return this.sceneRuntime.interactables.find(site => site.id === 'bloom_arch');
    }
    const next = this.world.getNextIncompleteTask(this.activeRegionId);
    const garden = typeof this.guideChoice === 'object' ? this.guideChoice.garden : next?.regionId;
    const id = this.getStoryTarget() ?? (this.sceneRuntime.id === 'hub'
      ? garden && `portal_${garden}`
      : next?.regionId === this.activeRegionId ? next.id : `return_to_hub_${this.activeRegionId}`);
    return this.sceneRuntime.interactables.find(item => item.id === id && item.isActive(this.world));
  }

  private setWalking(moving: boolean): void {
    this.hud.setWalking(moving);
    this.fieldPanel.setWalking(moving);
    if (this.guidedSite?.id === 'bloom_arch') this.hud.updatePanel(this.buildHudPanel());
  }

  private readonly stopWalk = (): void => {
    this.escort = undefined;
    this.root.classList.remove('festival-walk');
    if (this.walking.active) {
      this.walking.stop();
      this.setWalking(false);
      if (!this.trail) this.wayfinder.hide();
    }
    this.guidedSite = undefined;
  };

  private readonly toggleWalk = (): void => {
    this.wakeAudio();
    if (this.walking.active) {
      this.stopWalk();
      return;
    }
    const stop = this.trail?.stops[this.trail.step];
    const target = stop ?? this.destination?.object.getWorldPosition(new Vector3());
    if (!target) return;
    this.walkToObjective(target, !!stop);
  };

  private walkToTap(x: number, y: number): void {
    if (this.firstDance || this.reply || this.input.steering) return;
    // A tap in a close-up should never send the gardener off behind a friend.
    if (this.listeningTo) return this.endCharacterShot();
    const bounds = this.renderer.canvas.getBoundingClientRect();
    const stop = this.trail?.stops[this.trail.step];
    const goal = stop ?? this.destination?.object.getWorldPosition(new Vector3());
    const from = this.player.position;
    const u = 2 * (x - bounds.left) / bounds.width - 1, v = 1 - 2 * (y - bounds.top) / bounds.height;
    const site = !stop && tappedSite(this.renderer.camera, u, v, this.sceneRuntime.interactables, this.world);
    if (site) {
      this.stopWalk();
      return this.walkToObjective(site.object.getWorldPosition(new Vector3()), false, site);
    }
    const tap = gardenTap(this.renderer.camera, u, v, from, goal);
    if (!tap) return;
    this.stopWalk();
    if (tap.onGoal) return this.walkToObjective(tap.point, !!stop);
    this.clearInteractionFocus();
    if (!this.trail) this.wayfinder.hide();
    const route = gardenRoute(this.traversal, from, tap.point, .08, 'tap');
    // A tap on the far bank or inside a stone goes as far as a normal step can.
    if (!route.length) {
      const stride = tap.point.clone().sub(from).setY(0);
      route.push(this.traversal.move(from, stride).clone());
    }
    const mark = route[route.length - 1].clone().setY(.01);
    this.bloom.spawnBurst(mark, '#ffe397', .32, 'pulse');
    this.walking.start(route);
    this.setWalking(true);
  }

  private walkToObjective(target: Vector3, stop: boolean, site = this.destination): void {
    this.endCharacterShot();
    this.clearInteractionFocus();
    const from = this.player.position;
    const reach = site ? this.interactionSensor.reach(site, this.world) : 3.2;
    const route = gardenRoute(this.traversal, from, target, stop ? 1.15 : Math.min(2.25, reach - .6));
    if (!route.length && !stop) route.push(...gardenRoute(this.traversal, from, target, reach - .12));
    this.wayfinder.pointAt(target, this.trail?.accent ?? this.trackedEcho?.accent ?? '#ffe6a0',
      stop ? Infinity : this.time.elapsed + 14, !this.echoTarget);
    if (!route.length) return;
    this.walking.start(route);
    this.guidedSite = stop ? undefined : site;
    this.followUpStep = this.guidedSite?.kind === 'animal';
    if (this.currentSettings.reducedMotion) {
      this.cameraRig.arrive(from, Math.atan2(target.x - from.x, target.z - from.z));
    }
    this.setWalking(true);
  }

  private async updatePublicStats(source: Promise<PublicStats | null>): Promise<void> {
    const stats = await source;
    if (!stats?.available) {
      this.hud.setPublicStats(null);
      return;
    }

    this.hud.setPublicStats({
      totalVisitors: stats.totalVisitors ?? 0,
      completions: stats.completions ?? 0,
    });
  }

  private syncNpcStates(): void {
    for (const npc of this.sceneRuntime.npcs) {
      npc.restoreFrom(this.world);
    }
  }

  /** Each garden always has its own place on the hem, in any playing order. */
  private capeFlowers(): number {
    return this.world.getOuterRegionIds().reduce((mask,id,i) =>
      this.world.getRegionStage(id) === 'thriving' ? mask | (1 << i) : mask, 0);
  }

  private syncRendererMood(): void {
    const summary = this.world.getValleySummary();
    this.player.setRestoredWorlds(summary.thrivingRegions, this.capeFlowers());
    const progress =
      summary.totalTasks > 0 ? summary.completedTasks / summary.totalTasks : 0;
    this.renderer.setHealingProgress(progress);
  }

  private syncAudioWorldState(): void {
    const summary = this.world.getValleySummary();
    const valleyProgress =
      summary.totalTasks > 0 ? summary.completedTasks / summary.totalTasks : 0;

    this.audio.updateWorldMix({
      valleyProgress,
      activeRegionId: this.activeRegionId,
      localProgress: this.activeRegionId === 'heart_grove' ? valleyProgress
        : ratio(this.world.getRegionSnapshot(this.activeRegionId).completedTasks.length,
                this.world.getTasksForRegion(this.activeRegionId).length),
      journeyMood: this.sceneRuntime.id !== 'hub' ? 'gardens' :
        this.chapter === 'homecoming' || this.chapter === 'sendoff' ? 'festival' : this.chapter,
      tasks: {
        repairIrrigation: this.world.isTaskComplete('repair_irrigation'),
        freePollinators: this.world.isTaskComplete('free_pollinators'),
        ringWindChimes: this.world.isTaskComplete('ring_wind_chimes'),
        awakenFungiLanterns: this.world.isTaskComplete('awaken_fungi_lanterns'),
        restartWindmill: this.world.isTaskComplete('restart_windmill'),
        guideBirdsSkyward: this.world.isTaskComplete('guide_birds_skyward'),
      },
    }, this.sceneRuntime.scene);
  }

  private updateActiveRegion(): void {
    const nextRegionId = this.sceneRuntime.getActiveRegionId(this.player.position);
    if (nextRegionId === this.activeRegionId) {
      return;
    }

    this.activeRegionId = nextRegionId;
    this.sceneRuntime.setActiveRegion?.(nextRegionId);
    this.syncAudioWorldState();
    this.syncHud();
  }

  private beginSceneTransition(sceneId: GameSceneId, startOnTrail = false): void {
    if (this.passage || (this.sceneRuntime.id === sceneId && !startOnTrail)) return;
    this.stopWalk();
    this.guideChoice = undefined;
    if (startOnTrail) {
      this.mountGarden(sceneId, true);
      this.startShot('path');
      return;
    }
    this.startPassage(sceneId, sceneId === 'hub' ? 'Heart Grove' : this.world.getRegionDefinition(sceneId).displayName);
  }

  private projectedPoint(point: Vector3) {
    point.project(this.renderer.camera);
    if (point.z < -1 || point.z > 1 || Math.max(Math.abs(point.x), Math.abs(point.y)) > 1.1) {
      return { x: .5, y: .48 };
    }
    return { x: .5 + point.x * .5, y: .5 - point.y * .5 };
  }

  private startPassage(sceneId: GameSceneId, title: string) {
    this.input.setMode('paused');
    this.mobileControls.setActive(false);
    this.audio.stopDialogue();
    this.hud.setPrompt(null);
    this.hud.hideBearing();
    this.dialogue.clear();
    this.wayfinder.hide();
    this.endCharacterShot();
    const surface = this.sceneRuntime.portalSurfaces.find(mesh => mesh.userData.destination === sceneId);
    const gate = surface?.parent ?? this.currentInteractable?.object;
    const iris = gate ? this.projectedPoint(gate.localToWorld(new Vector3(0, 1.56, 0))) : { x: .5, y: .48 };
    const cape = this.chapter === 'trail' ? undefined : this.projectedPoint(this.player.sparkPosition());
    if (!(sceneId === 'hub' && this.restingGrove)) warmHorizon(sceneId);
    this.passage = new PortalPassage(this.root, sceneId, title, iris, cape, this.currentSettings.reducedMotion,
      this.world.getRepairFraction(sceneId === 'hub' ? 'heart_grove' : sceneId));
    this.audio.playGate('enter', this.currentSettings.reducedMotion);
  }

  private crossGate(passage: PortalPassage) {
    const phase = passage.advance(performance.now(), horizonReady(passage.destination));
    if (phase === 'change') {
      const previous = this.sceneRuntime;
      this.mountGarden(passage.destination, false);
      // Keep shared shader programs alive through the first draw. Disposing
      // every old material earlier makes the driver relink them all.
      this.drawArrival();
      if (previous !== this.restingGrove?.runtime) previous.dispose?.();
      return;
    }
    if (phase === 'settle') {
      this.drawArrival();
      if (this.chapter !== 'trail') passage.catchSpark(this.projectedPoint(this.player.sparkPosition()));
      this.audio.playGate('leave', this.currentSettings.reducedMotion);
    }
    if (phase === 'leave') {
      // Let the wind, keepers and the spark's landing stitch keep moving
      // as the iris opens, including after a change of screen orientation.
      this.drawArrival();
      if (this.chapter !== 'trail') passage.catchSpark(this.projectedPoint(this.player.sparkPosition()));
    }
    if (phase === 'done') {
      passage.dispose();
      this.passage = undefined;
      this.greetOnArrival(passage.destination);
      this.player.playGesture('arrive');
      if (!this.currentSettings.reducedMotion) {
        this.bloom.spawnBurst(this.player.position.clone().setY(.025), this.profile.color, .88, 'arrival');
      }
      this.restorePlayableInput();
    }
  }

  private drawArrival() {
    for (const npc of this.sceneRuntime.npcs) npc.update(this.time.elapsed);
    this.player.updateConversation(this.time.delta);
    this.sceneRuntime.tick(this.time.delta, this.time.elapsed, this.renderer.camera, this.audio, this.player.position);
    this.renderer.render(this.sceneRuntime.scene, this.time.delta);
  }

  private mountGarden(sceneId: GameSceneId, startOnTrail: boolean) {
    this.festivalCuePending = false;
    this.endCharacterShot();
    this.audio.stopDialogue();
    this.wayfinder.hide();
    this.wayfinder.group.removeFromParent();
    this.guidePortrait = undefined;
    this.sceneRuntime.scene.remove(this.player.group);
    if (startOnTrail) {
      this.restingGrove?.runtime.dispose?.();
      this.restingGrove = undefined;
      this.sceneRuntime.dispose?.();
    } else if (this.sceneRuntime.id === 'hub' && this.renderer.keepGrove) {
      this.steps?.clear();
      this.echoGuide?.hide();
      this.moonflowers?.hide();
      this.restingGrove = {
        runtime: this.sceneRuntime, steps: this.steps,
        echoGuide: this.echoGuide, moonflowers: this.moonflowers,
      };
    }
    const grove = sceneId === 'hub' ? this.restingGrove : undefined;
    if (grove) this.restingGrove = undefined;
    this.echoGuide = grove?.echoGuide;
    this.moonflowers = grove?.moonflowers;
    this.sceneRuntime = grove?.runtime ?? this.sceneRuntimeFactory(this.world, sceneId);
    this.restoreAwakening();
    this.cameraRig.setScene(this.sceneRuntime.scene);
    this.sceneRuntime.scene.add(this.wayfinder.group);
    this.sceneRuntime.scene.add(this.player.group);

    this.traversal.configure(
      this.sceneRuntime.colliders,
      this.sceneRuntime.boundsHalfExtent,
    );
    this.player.setElevationSurfaces(this.sceneRuntime.elevationSurfaces);
    this.player.setBoundsHalfExtent(this.sceneRuntime.boundsHalfExtent);
    const spawn = startOnTrail ? new Vector3(...GROVE_ARRIVAL.spawn) : this.sceneRuntime.spawnPoint;
    const yaw = startOnTrail ? GROVE_ARRIVAL.facingYaw
      : sceneId === 'hub' ? Math.atan2(-spawn.x, -spawn.z) : this.sceneRuntime.spawnFacingYaw;
    this.player.teleport(spawn, yaw);
    this.cameraRig.arrive(this.player.position, this.player.group.rotation.y);

    this.bloom.attachScene(this.sceneRuntime.scene);
    this.steps = grove?.steps ?? new StepGarden(this.sceneRuntime.scene, this.sceneRuntime.waterAt);
    this.steps.setReducedMotion(this.currentSettings.reducedMotion);
    this.steps.setAccent(this.profile.color);
    this.currentInteractable = null;
    this.lastInteractionId = null;
    this.interactionSensor.clear();
    this.clearInteractionFocus();
    this.dialogue.clear();

    this.activeRegionId = sceneId === 'hub' ? 'heart_grove' : sceneId;
    if (sceneId !== 'hub') this.world.completeFirstBloom();
    this.installStoryLantern();
    this.syncGroveStory();
    // High quality binds finishes by walking the scene. Include new guests
    // when reactivating a cached grove as well as on a fresh visit.
    this.renderer.attachScene(this.sceneRuntime.scene);
    this.renderer.setPortalSurfaces(this.sceneRuntime.portalSurfaces);
    this.syncEchoRoute();
    this.regionControllers.forEach((controller) => {
      controller.sync();
    });
    this.sceneRuntime.setActiveRegion?.(this.activeRegionId);
    this.syncNpcStates();
    this.syncHud();
    this.syncRendererMood();
    this.syncAudioWorldState();
  }

  private greetOnArrival(sceneId: GameSceneId) {
    if (sceneId === 'hub' && this.heartPending) {
      this.startShot('hub');
    } else if (sceneId === 'hub') {
      this.beginGroveVisit();
      this.wakeAudio();
    } else if (!this.introductions.has(sceneId) && this.world.getRegionStage(sceneId) === 'blighted') {
      // The keeper calls out across the clearing. No interruption to the first walk.
      const keeper = this.sceneRuntime.npcs[0];
      if (keeper) {
        this.introductions.add(sceneId);
        const npc = this.world.getNpcDefinition(keeper.id);
        const line = this.world.pickNpcDialogue(npc.id, 'blighted', 0);
        this.dialogue.show(npc.displayName, line, { speakerId: npc.id, accent: npc.accent, fieldCaption: true });
        this.audio.playDialogueLine(npc.id, line);
      }
    }
  }

  private buildHudPanel(): HudPanelState {
    const charmSummary = this.world.getBloomCharmSummary();
    if (this.activeRegionId === 'heart_grove') {
      const heart = this.world.getRegionSnapshot('heart_grove');
      const summary = this.world.getValleySummary();
      return {
        title: heart.displayName,
        copy:
          summary.thrivingRegions === summary.totalRegions
            ? `The Night Bloom Festival is underway. All four garden keepers are here, and ${charmSummary.collected} of ${charmSummary.total} Bloom Charms have been gathered.`
            : 'Each garden you tend brings another branch of the Heart Tree into bloom.',
        progressRatio:
          summary.totalTasks === 0 ? 0 : summary.completedTasks / summary.totalTasks,
        progressLabel: `${summary.completedTasks}/${summary.totalTasks} restorations complete`,
        objective: this.buildObjectiveState(),
        journey: this.buildJourneyState(),
        lines: [],
      };
    }

    const snapshot = this.world.getRegionSnapshot(this.activeRegionId);
    const tasks = this.world.getTasksForRegion(this.activeRegionId);
    const nextTask = this.world.getNextIncompleteTask(this.activeRegionId);

    return {
      title: snapshot.displayName,
      copy: tasks.findLast(task => this.world.isTaskComplete(task.id))?.resultDescription ?? snapshot.description,
      progressRatio: snapshot.completionRatio,
      progressLabel: `${snapshot.completedTasks.length} of ${snapshot.totalTasks} flowers open here`,
      objective: this.buildObjectiveState(),
      journey: this.buildJourneyState(),
      lines: tasks.map((task) => {
        return {
          taskId: task.id,
          text: task.displayName,
          tone: this.world.isTaskComplete(task.id)
            ? 'done'
            : nextTask?.id === task.id
              ? 'active'
              : 'idle',
        } as const;
      }),
    };
  }

  private buildJourneyState(): HudPanelState['journey'] {
    const summary = this.world.getValleySummary();
    const charmSummary = this.world.getBloomCharmSummary();
    const guideSummary = this.world.getNpcInteractionSummary();
    const guideTotal = guideSummary.total;
    const guidesHeard = Math.min(guideSummary.talked, guideTotal);
    const creatureCareTasks = CREATURE_CARE_TASK_IDS.filter((taskId) =>
      this.world.isTaskComplete(taskId),
    ).length;
    const creatureInteractions = this.world.getCreatureInteractionCount(
      WILDLIFE_INTERACTION_IDS,
    );
    const creatureMoments = creatureCareTasks + creatureInteractions;

    const taskRatio = ratio(summary.completedTasks, summary.totalTasks);
    return {
      canChooseGarden: this.sceneRuntime.id === 'hub' && !this.trackedEcho &&
        (this.chapter === 'gardens' || this.chapter === 'farewell'),
      ratio: taskRatio,
      label: 'Restored',
      stats: [
        {
          label: 'Gardens',
          value: `${summary.thrivingRegions}/${summary.totalRegions}`,
          detail: 'portal lanterns',
          tone: getProgressTone(summary.thrivingRegions, summary.totalRegions),
        },
        {
          label: 'Flowers',
          value: `${summary.completedTasks}/${summary.totalTasks}`,
          detail: 'in bloom',
          tone: getProgressTone(summary.completedTasks, summary.totalTasks),
        },
        {
          label: 'Charms',
          value: `${charmSummary.collected}/${charmSummary.total}`,
          detail: 'blooms found',
          tone: getProgressTone(charmSummary.collected, charmSummary.total),
        },
        {
          label: 'Guides',
          value: `${guidesHeard}/${guideTotal}`,
          detail: 'memories heard',
          tone: getProgressTone(guidesHeard, guideTotal),
        },
        {
          label: 'Care',
          value: `${creatureMoments}/${CREATURE_CARE_GOAL}`,
          detail: 'care & wildlife',
          tone: getProgressTone(creatureMoments, CREATURE_CARE_GOAL),
        },
      ],
      worlds: this.world.getOuterRegionIds().map((regionId) => {
        const snapshot = this.world.getRegionSnapshot(regionId);
        return {
          id: regionId,
          label: snapshot.displayName,
          accent: snapshot.accent,
          flowers: snapshot.completedTasks.length,
          total: snapshot.totalTasks,
          stage: snapshot.stage,
          tone:
            snapshot.stage === 'thriving'
              ? 'done'
              : snapshot.stage === 'awakening'
                ? 'active'
                : 'idle',
        };
      }),
    };
  }

  private applyProfile(profile: PlayerProfile): void {
    const normalized = normalizePlayerProfile(profile);
    this.profileStore.save(normalized);
    this.profile = normalized;
    this.player.setAccent(normalized.color);
    this.steps?.setAccent(normalized.color);
    this.hud.setPlayerInfo(normalized.username, normalized.color);
    const charmSummary = this.world.getBloomCharmSummary();
    this.hud.setCharmCount(charmSummary.collected, charmSummary.total);
  }

  private captureRegionStages(): void {
    for (const regionId of this.world.getOuterRegionIds()) {
      this.knownRegionStages.set(regionId, this.world.getRegionStage(regionId));
    }
  }

  private resolveCameraFocus(): {
    target: Vector3 | null;
    strength: number;
  } {
    if (this.currentSettings.reducedMotion) {
      return { target: null, strength: 0 };
    }
    if (this.observingGarden && this.time.elapsed <= this.interactionFocusExpiresAt) {
      return {target: this.interactionFocusTarget, strength: this.interactionFocusStrength};
    }
    const activeSpeakerId = this.dialogue.getFocusSpeakerId();
    if (activeSpeakerId) {
      const speaker = this.sceneRuntime.npcs.find((npc) => npc.id === activeSpeakerId);
      if (
        speaker &&
        speaker.object.position.distanceTo(this.player.position) <= ACTIVE_SPEAKER_FOCUS_RANGE
      ) {
        return {
          target: speaker.getFocusTarget?.() ?? speaker.object.position,
          strength: MathUtils.clamp(
            speaker.getFocusStrength?.() ?? 1,
            0,
            NPC_SPEAKER_FOCUS_MAX_STRENGTH,
          ),
        };
      }
    }

    if (
      this.interactionFocusTarget &&
      this.time.elapsed <= this.interactionFocusExpiresAt
    ) {
      return {
        target: this.interactionFocusTarget,
        strength: this.interactionFocusStrength,
      };
    }

    return {
      target: null,
      strength: 0,
    };
  }

  private captureInteractionFocus(interactable: Interactable): void {
    if (this.observingGarden) this.presentRepair();
    this.observingGarden = false;
    this.cameraRig.cancelTurn();
    const target = interactable.getFocusTarget?.() ?? interactable.object.position;
    if (!target) {
      this.clearInteractionFocus();
      return;
    }

    this.animalFocus = interactable.kind === 'animal';
    this.interactionFocusTarget = target.clone();
    this.interactionFocusStrength = MathUtils.clamp(
      interactable.getFocusStrength?.() ?? 0.58,
      0.2,
      TASK_INTERACTION_FOCUS_MAX_STRENGTH,
    );
    this.interactionFocusExpiresAt =
      this.time.elapsed + INTERACTION_FOCUS_HOLD_SECONDS;
  }

  private syncGroveStory(wick?: Vector3): void {
    const summary = this.world.getValleySummary();
    this.chapter = groveChapter(this.world.getGroveMilestone(), summary.completedTasks === summary.totalTasks);
    this.player.setSpark(this.chapter !== 'trail', wick);
    const phase = { trail: 'arrival', lantern: 'lantern', gardens: 'exploring', homecoming: 'homecoming', sendoff: 'farewell', farewell: 'farewell' } as const;
    this.sceneRuntime.setJourneyScene?.(this.heartPending ? 'exploring' : phase[this.chapter]);
  }

  private installStoryLantern(): void {
    if (this.sceneRuntime.id !== 'hub' || this.chapter !== 'trail') return;
    const object = new Object3D();
    object.position.fromArray(GROVE_ARRIVAL.lantern);
    this.sceneRuntime.interactables.push({
      id: 'wick_lantern', object,
      isActive: () => this.chapter === 'trail',
      getPrompt: () => 'E Kindle the path lantern',
      interact: () => this.lightWick(),
    });
  }

  private beginGroveVisit(): void {
    this.chapterGreetingShown = false;
    if (this.sceneRuntime.id !== 'hub') return;
    if (this.chapter === 'homecoming' || this.chapter === 'sendoff' || this.chapter === 'farewell') {
      void prepareSouvenirCard();
    }
    if (this.chapter === 'trail') {
      const { text } = journeyLines.path;
      this.dialogue.show('A voice in the mist', text, { accent: '#efc38a', fieldCaption: true });
    } else if (this.chapter === 'homecoming') {
      this.festivalCuePending = true;
      this.hud.showReward({ kicker: 'Heart Grove', title: 'The Night Bloom Festival', copy: 'Juniper and the garden keepers are waiting under the Heart Tree.', accent: '#f2c982' });
      this.pointToStoryTarget();
    } else if (this.chapter === 'lantern' || this.chapter === 'sendoff') {
      this.pointToStoryTarget();
    }
  }

  private wakeAudio(): void {
    if (this.introOverlay?.isOpen) return;
    if (this.shot) {this.audio.activate();return;}
    this.audio.activate();
    if (this.chapter === 'trail' && !this.pathVoiceStarted && !this.audio.muted) {
      const { speakerId, text } = journeyLines.path;
      this.audio.playDialogueLine(speakerId, text);
      this.dialogue.show('A voice in the mist', text, { accent: '#efc38a', fieldCaption: true });
      this.pathVoiceStarted = true;
    }
    if (this.festivalCuePending && !this.audio.muted) {
      this.audio.playJourneyCue('lantern');
      this.festivalCuePending = false;
    }
  }

  private get danceRequested(): boolean {
    return this.guideChoice === 'dance' && !this.trackedEcho && this.chapter === 'farewell';
  }

  private getStoryTarget(): string | null {
    if (this.danceRequested || (this.guideChoice === 'story' && !this.trackedEcho)) return 'juniper';
    return storyTarget(this.chapter, this.sceneRuntime.id === 'hub', this.activeRegionId);
  }

  private pointToStoryTarget(): Interactable | undefined {
    const id = this.getStoryTarget();
    const target = this.sceneRuntime.interactables.find(item => item.id === id);
    if (target && !this.echoTarget) this.wayfinder.pointAt(target.object.position, '#ffe6a0', this.time.elapsed + 9);
    return target;
  }

  private nearStoryPoint(target: Interactable, range: number): boolean {
    const p = target.object.getWorldPosition(new Vector3());
    return Math.hypot(this.player.position.x - p.x, this.player.position.z - p.z) < range;
  }

  private nearbyStoryContact(): Interactable | undefined {
    if (this.sceneRuntime.id !== 'hub') return;
    const id = this.getStoryTarget();
    if (!id) return;
    const contact = this.sceneRuntime.interactables.find(item => item.id === id);
    if (contact && this.nearStoryPoint(contact, 3.2)) return contact;
  }

  private lightWick(): void {
    if (!this.world.advanceGroveStory('lantern')) return;
    this.audio.stopDialogue();
    this.dialogue.clear();
    this.wayfinder.hide();
    const wick = new Vector3(...GROVE_ARRIVAL.lantern);
    wick.y += 1.25;
    this.player.playGesture('kindle', wick);
    this.bloom.spawnBurst(wick, '#ffdc86', 0.85);
    this.audio.playJourneyCue('lantern');
    this.syncGroveStory(wick);
    this.syncAudioWorldState();
    this.syncHud();
    this.hud.showReward({ kicker: 'Heart Grove', title: 'The lantern glows!', copy: 'A spark caught on your cape. Follow the lights to Juniper.', accent: '#eccb83' });
    this.pointToStoryTarget();
  }

  private greetAtHeartTree(): void {
    if (this.chapterGreetingShown || this.sceneRuntime.id !== 'hub' ||
        (this.chapter !== 'lantern' && this.chapter !== 'homecoming')) return;
    const juniper = this.currentInteractable;
    if (juniper?.id === 'juniper') {
      this.openConversation(this.chapter === 'lantern' ? 'mission' : 'welcome', juniper);
    }
  }

  private storyPrompt(): string | null {
    if (this.sceneRuntime.id !== 'hub') return null;
    const id = this.currentInteractable?.id;
    if (id === 'juniper' && this.chapter === 'lantern') return 'E Meet Juniper';
    if (id === 'juniper' && this.chapter === 'homecoming') return 'E Join the festival';
    if (id === 'juniper' && this.guideChoice === 'story') return 'E Hear the story';
    if (id === 'juniper' && this.danceRequested) return 'E Dance together';
    if (id === 'sable' && this.chapter === 'sendoff') return 'E Talk to Sable';
    if (id?.startsWith('portal_') && (this.chapter === 'trail' || this.chapter === 'lantern')) return 'E Listen at the quiet gate';
    if (id?.startsWith('portal_') && id === this.destination?.id) return 'E Step through';
    return null;
  }

  private tryStoryInteraction(target: Interactable): boolean {
    if (this.sceneRuntime.id !== 'hub') return false;
    if (target.id === 'juniper' && this.guideChoice === 'story') {
      this.guideChoice = undefined;
      this.openConversation('mission', target, true);
      return true;
    }
    if (target.id === 'juniper' && this.danceRequested) {
      this.guideChoice = undefined;
      this.startDance();
      this.syncHud();
      return true;
    }
    if (target.id === 'juniper' && (this.chapter === 'lantern' || this.chapter === 'homecoming')) {
      this.openConversation(this.chapter === 'lantern' ? 'mission' : 'welcome', target);
      return true;
    }
    if (target.id === 'sable' && this.chapter === 'sendoff') {
      this.openConversation('farewell', target);
      return true;
    }
    if (target.id.startsWith('portal_') && (this.chapter === 'trail' || this.chapter === 'lantern')) {
      this.hud.setToast(this.chapter === 'trail' ? 'The gate is quiet. Kindle the lantern on the south path first.' : 'Juniper is waiting by the Heart Tree before you set out.');
      this.pointToStoryTarget();
      return true;
    }
    return false;
  }

  private startDance(): void {
    this.stopWalk();
    this.guideChoice = undefined;
    this.trackedEcho = null;
    this.syncEchoRoute();
    this.festivalCuePending = false;
    const partner = this.sceneRuntime.npcs.find(npc => npc.id === journeyLines.welcome.speakerId);
    const playhead = new ReelPlayhead();
    this.wayfinder.hide();
    this.dialogue.clear();
    this.audio.stopDialogue();
    this.clearInteractionFocus();
    const ferrin = this.sceneRuntime.npcs.find(npc => npc.id === 'ferrin');
    const floor = partner && new FestivalWaltz(this.player.group, partner.object, this.currentSettings.reducedMotion, ferrin?.object);
    this.firstDance = { partner, floor, playhead, lastAge: 0 };
    // Mira saved a ribbon for Ember. Let them find one another in the reel.
    const mira = this.sceneRuntime.npcs.find(npc => npc.id === 'mira');
    const ember = this.sceneRuntime.npcs.find(npc => npc.id === 'ember');
    for (const guest of this.sceneRuntime.npcs) {
      if (guest === partner || !this.currentSettings.reducedMotion) {
        guest.joinFirstDance(playhead, guest === mira ? ember : guest === ember ? mira : undefined);
      }
    }
    if (partner) this.root.classList.add('first-dance');
    this.player.playGesture('dance', partner?.object, playhead);
    this.audio.playJourneyCue('welcome', playhead);
  }

  private endCharacterShot(): void {
    if (this.listeningTo) {
      this.cameraRig.endConversation();
      this.listeningTo = undefined;
      this.root.classList.remove('listening');
    }
    if (!this.firstDance) return;
    this.audio.stopFestivalReel(this.firstDance.playhead);
    this.firstDance.floor?.dispose();
    this.firstDance.playhead.finish();
    this.firstDance = null;
    this.root.classList.remove('first-dance');
  }

  private openConversation(kind: GroveEncounter, speaker: Interactable, retelling = false): void {
    if (this.conversation.isOpen) return;
    this.stopWalk();
    this.endCharacterShot();
    if (kind === 'welcome') this.audio.preloadJourneyCue('welcome');
    this.chapterGreetingShown = true;
    this.encounter = kind;
    this.wayfinder.hide();
    this.dialogue.clear();
    this.audio.stopDialogue();
    this.mobileControls.setActive(false);
    this.pageIndex = 0;
    this.retelling = retelling;
    this.player.playGesture('greet', speaker.object);
    this.root.classList.add('conversation-open');
    this.readPage();
  }

  private updateConversation(kind: GroveEncounter) {
    this.player.updateConversation(this.time.delta);
    const page = storyPages[kind][this.pageIndex];
    const { speakerId } = journeyLines[page.line];
    const still = this.currentSettings.reducedMotion;
    // With sound off the same performance plays against the reading time.
    this.pageAge = this.audio.dialogueTime() ?? this.pageAge + this.time.frameSeconds;
    const direction = storyPerformance(page, this.pageAge, still);
    const duet = this.duet;
    if (duet && (page.line === 'answer' || page.line === 'reunion')) {
      this.cameraRig.frameDuet(duet.juniper.object, duet.ferrin.object, this.conversation.frame, window.innerHeight);
      duet.update(page.line, this.pageAge, still);
    }
    for (const npc of this.sceneRuntime.npcs) {
      const speaks = npc.id === speakerId;
      const pair = duet && (npc === duet.juniper || npc === duet.ferrin);
      const gaze = pair ? duet.audience : this.player.position;
      const response = speaks ? direction : pair
        ? { mood: 'reunion' as const, turn: still ? 0 : npc === duet.juniper ? .32 : -.32 }
        : undefined;
      npc.setSpeaking(speaks && this.audio.isDialoguePlaying(), gaze, still, !!response,
        speaks ? this.audio.dialoguePose() : undefined, response, speaks && !duet ? this.cameraRig.conversationLook : 0);
      npc.update(this.time.elapsed);
      if (speaks && !duet) this.cameraRig.frameConversation(
        this.player.position, npc.object, this.time.delta, still, window.innerHeight, this.conversation.frame, npc.figureScale,
        this.sceneRuntime.npcs,
      );
    }
  }

  private endDuet() {
    if (!this.duet) return;
    this.duet.dispose();
    this.duet = undefined;
    this.player.group.visible = true;
  }

  private readPage() {
    const kind = this.encounter;
    if (!kind) return;
    const pages = storyPages[kind];
    const page = pages[this.pageIndex];
    this.pageAge = page.line === 'answer' ? -answerLead : 0;
    if (page.line === 'answer' || page.line === 'reunion') {
      const juniper = this.sceneRuntime.npcs.find(npc => npc.id === 'juniper');
      const ferrin = this.sceneRuntime.npcs.find(npc => npc.id === 'ferrin');
      if (juniper && ferrin) {
        this.duet ??= new FestivalDuet(this.sceneRuntime.scene, juniper, ferrin);
        // See the exchange through the gardener's eyes, even when the
        // player was standing right between the two marks.
        this.player.group.visible = false;
      }
    } else this.endDuet();
    const { speakerId, text } = journeyLines[page.line];
    const character = this.world.getNpcDefinition(speakerId);
    if (!this.retelling) this.world.recordNpcInteraction(speakerId);
    this.audio.playDialogueLine(speakerId, text, page.line);
    this.conversation.show(groveEncounters[kind].occasion, character.displayName, text,
      this.retelling && this.pageIndex === pages.length - 1 ? { ...page, answer: 'Thank you, Juniper' } : page,
      this.pageIndex, pages.length, this.profile.color, this.audio.muted,
      kind === 'farewell' ? this.buildSouvenirCardData() : undefined);
    this.input.setMode(this.conversation.dialog);
  }

  private closeConversation(accepted: boolean): void {
    const kind = this.encounter;
    if (!kind) return;
    if (accepted && this.pageIndex + 1 < storyPages[kind].length) {
      this.pageIndex++;
      this.readPage();
      return;
    }
    this.encounter = null;
    this.endDuet();
    this.conversation.hide();
    this.cameraRig.endConversation();
    this.root.classList.remove('conversation-open');
    this.audio.stopDialogue();
    this.clearInteractionFocus();
    if (this.currentSettings.reducedMotion) this.cameraRig.arrive(this.player.position, this.player.group.rotation.y);
    if (accepted && !this.retelling && this.world.advanceGroveStory(groveEncounters[kind].next)) {
      this.syncGroveStory();
      this.syncAudioWorldState();
      if (kind === 'mission') {
        this.hud.setToast('Ferrin is in Sunken Garden. All four gates are open.');
        const gate = this.sceneRuntime.interactables.find(item => item.id === 'portal_sunken_garden');
        if (gate) this.wayfinder.pointAt(gate.object.position, '#9ff1dc', this.time.elapsed + 10);
      } else if (kind === 'welcome') {
        this.startDance();
        this.hud.showReward({ kicker: 'The Night Bloom Festival', title: 'Gardener of the four gates', copy: 'Juniper takes the first dance.', accent: '#eccc86' });
      } else {
        this.startReply();
      }
    }
    this.syncHud();
    this.restorePlayableInput();
  }

  private startReply(): void {
    this.stopWalk();
    this.currentInteractable = null;
    this.guideChoice = undefined;
    this.trackedEcho = null;
    this.syncEchoRoute();
    this.syncHud();
    this.input.setMode('paused');
    this.mobileControls.setActive(false);
    this.wayfinder.hide();
    // Answer the whole circle. Keep the camera fixed while her gaze travels.
    const friends = this.sceneRuntime.npcs;
    const toward = new Vector3();
    for (const npc of friends) toward.add(npc.object.position);
    toward.divideScalar(Math.max(1, friends.length)).setY(1.58);
    const from = this.player.position;
    this.player.group.rotation.y = Math.atan2(toward.x - from.x, toward.z - from.z);
    this.reply = { toward, gaze: toward.clone(), age: 0 };
    this.root.classList.add('gardener-reply', 'listening');
    this.player.playGesture('farewell', this.reply.gaze);
    this.dialogue.show(this.profile.username, gardenerFarewell, { accent: this.profile.color, hold: true });
    this.audio.playDialogueLine('gardener', gardenerFarewell);
  }

  private updateReply(): void {
    const reply = this.reply!;
    const still = this.currentSettings.reducedMotion;
    const t = this.audio.dialogueTime() ?? reply.age;
    const from = this.player.position;
    reply.gaze.copy(reply.toward);
    if (!still) {
      const glance = -.12 + .29 * MathUtils.smoothstep(t, .36, 1.67) - .17 * MathUtils.smoothstep(t, 2.72, 4.8);
      reply.gaze.x += (reply.toward.z - from.z) * glance;
      reply.gaze.z -= (reply.toward.x - from.x) * glance;
      reply.gaze.y += 1.1 * (MathUtils.smoothstep(t, 2.1, 2.88) - MathUtils.smoothstep(t, 3.78, 5));
    }
    for (const npc of this.sceneRuntime.npcs) {
      // Release Sable's last speaking pose even if Carry the light was
      // pressed halfway through the line. Let the gathering listen.
      const bow = npc.id === 'sable' && !still ? .14 * Math.sin(Math.PI * MathUtils.smoothstep(t, 1.68, 2.6)) : 0;
      npc.setSpeaking(false, from, still, true, undefined, {mood: 'reunion', bow});
      npc.update(this.time.elapsed);
    }
    this.player.updateConversation(this.time.delta, t);
    const figure = this.player.figure;
    figure.setSpeaking(true, still ? undefined : this.audio.dialoguePose());
    this.cameraRig.frameConversation(reply.toward, figure.group, this.time.delta, still,
      window.innerHeight, this.dialogue.frame, 1, this.sceneRuntime.npcs, 1.51);
    // Hold for silent readers and late audio. A stalled fetch/context must not lock the player.
    reply.age += Math.min(this.time.frameSeconds, .5);
    if (reply.age < 5.65 || (this.audio.holdingCaption && reply.age < 11)) return;
    this.reply = undefined;
    this.audio.stopDialogue();
    this.dialogue.clear();
    this.cameraRig.endConversation();
    this.root.classList.remove('gardener-reply', 'listening');
    this.restorePlayableInput();
    this.escortTo('bloom_arch');
  }

  // Only a natural ending arms automatic interaction. Steering, blur, opening
  // the guide or stopping the walk disarms it; the ordinary Use prompt remains.
  private escortTo(id: 'sable' | 'bloom_arch'): void {
    const target = this.destination;
    if (target?.id !== id || !target.isActive(this.world)) return;
    this.walkToObjective(target.object.position, false);
    if (!this.walking.active && !this.nearStoryPoint(target, 3.2)) return;
    this.escort = { target, still: 0 };
    this.guidedSite = target;
    this.root.classList.add('festival-walk');
  }

  private visitBloomArch(): void {
    if (this.chapter !== 'farewell' || this.farewellOverlay.isOpen || this.reply) return;
    this.stopWalk();
    this.endCharacterShot();
    this.clearInteractionFocus();
    this.audio.stopDialogue();
    this.audio.playJourneyCue('farewell');
    this.dialogue.clear();
    this.wayfinder.hide();
    this.mobileControls.setActive(false);
    this.root.classList.add('farewell-open');
    this.farewellOverlay.show();
    this.input.setMode(this.farewellOverlay.dialog);
  }

  private finishVisit(exit: boolean): void {
    this.root.classList.remove('farewell-open');
    if (exit) {
      this.audio.resetJourney();
      this.root.classList.add('intro-open');
      this.introOverlay.show({ ...this.world.getValleySummary(), chapter: this.chapter });
    } else {
      this.hud.setToast('The Bloom Arch will be here when you’re ready.');
      this.restorePlayableInput();
    }
  }

  private tryInteract(): void {
    if (this.firstDance || this.reply || this.farewellOverlay.isOpen) return;
    const interactable = this.currentInteractable;
    if (!interactable || this.fieldSite || this.hud.isGuideOpen || this.songbook.isOpen || this.walking.active ||
        (this.observingGarden && (this.repairReply || interactable.kind !== 'animal')) ||
        !this.interactionSensor.inReach(interactable, this.player.position, this.world)) {
      return;
    }

    this.stopWalk();
    this.endCharacterShot();
    if (this.tryStoryInteraction(interactable)) return;
    const activity = fieldwork[interactable.id];
    if (activity) {
      this.beginFieldwork(interactable, activity);
      return;
    }

    if (interactable.id !== 'bloom_arch' && this.lastInteractionId === interactable.id && this.audio.isInteractionAudioBusy()) {
      if (WILDLIFE_INTERACTION_IDS.some(id => id === interactable.id)) this.bloom.greet(interactable.object);
      return;
    }

    this.performInteraction(interactable);
  }

  private performInteraction(interactable: Interactable): void {
    this.lastInteractionId = interactable.id;
    this.captureInteractionFocus(interactable);
    const speaker = this.sceneRuntime.npcs.find(npc => npc === interactable);
    if (speaker) {
      this.player.playGesture('greet', speaker.object);
      // Only a deliberate Listen gets the close-up. Replies from across
      // the garden leave the camera on the repair and the path ahead.
      if (!this.input.steering) {
        this.listeningTo = speaker;
        this.root.classList.add('listening');
      }
    }
    interactable.interact({
      visitor: this.player.position,
      offeredFlower: this.player.figure.offeredFlower,
      world: this.world,
      bloom: this.bloom,
      audio: this.audio,
      dialogue: this.dialogue,
      hud: this.hud,
      afterRepair: speak => {
        if (this.repairReply) this.repairReply.speak = speak;
        else speak();
      },
      recordCreatureInteraction: (creatureId) => {
        this.player.playGesture('offer', interactable.object);
        this.bloom.greet(interactable.object);
        if (!this.currentSettings.reducedMotion) {
          this.cameraRig.greet(this.player.position, interactable.object.getWorldPosition(new Vector3()));
          this.interactionFocusStrength = .52;
        }
        this.world.recordCreatureInteraction(creatureId);
        this.syncHud();
      },
      visitBloomArch: () => this.visitBloomArch(),
      beginSceneTransition: (sceneId) => {
        this.beginSceneTransition(sceneId);
      },
    });
  }

  private beginFieldwork(site: Interactable, activity: Fieldwork): void {
    const task = this.world.getTaskDefinition(site.id);
    const region = this.world.getRegionDefinition(task.regionId);
    this.hud.clearFeedback();
    this.fieldSite = site;
    this.wayfinder.hide();
    this.audio.stopDialogue();
    this.dialogue.clear();
    this.hud.setPrompt(null);
    if (activity.kind === 'trail') {
      const origin = site.object.getWorldPosition(new Vector3());
      const stops = activity.stops.map(([x, z]) => new Vector3(origin.x + x, 0, origin.z + z));
      const step = this.trailProgress.get(site.id) ?? 0;
      this.trail = { stops, step, label: activity.waypoint, accent: region.accent };
      this.root.classList.add('field-trail-open');
      this.fieldPanel.openTrail(task.displayName, activity.instruction, region.accent);
      for (let i = 0; i < step; i++) this.wayfinder.markStop(i, stops[i]);
      this.wayfinder.pointAt(stops[step], region.accent);
      // Replace the previous garden's counter and bearing before the trail
      // can be read or its Walk button can be pressed.
      this.updateFieldTrail();
      return;
    }
    this.mobileControls.setActive(false);
    this.root.classList.add('fieldwork-open');
    this.fieldPanel.openDesk(activity, task.displayName, region.displayName, region.accent);
    this.input.setMode(this.fieldPanel.dialog);
  }

  private updateFieldTrail(): void {
    const trail = this.trail;
    if (!trail) return;
    // A step can already be in reach on entry. Show the new destination
    // in the same frame as each mark, including after resuming a trail.
    while (trail.step < trail.stops.length) {
      const stop = trail.stops[trail.step];
      const dx = stop.x - this.player.position.x;
      const dz = stop.z - this.player.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 1.4) {
        this.fieldPanel.updateTrail(trail.label, trail.step, trail.stops.length, Math.ceil(distance), Math.atan2(dx, -dz) + this.cameraRig.yaw);
        return;
      }
      this.stopWalk();
      this.wayfinder.markStop(trail.step, stop);
      this.bloom.spawnBurst(stop, trail.accent, 0.85);
      this.audio.playFieldNote(trail.step);
      trail.step++;
      const next = trail.stops[trail.step];
      if (next) this.wayfinder.pointAt(next, trail.accent);
    }
    this.endFieldwork(true);
  }

  private endFieldwork(completed: boolean): void {
    const site = this.fieldSite;
    if (!site) return;
    this.stopWalk();
    this.fieldSite = null;
    if (!completed && this.trail) this.trailProgress.set(site.id, this.trail.step);
    else this.trailProgress.delete(site.id);
    if (!completed && this.interactionSensor.inReach(site, this.player.position, this.world)) this.guidedSite = site;
    this.trail = null;
    this.wayfinder.hide();
    this.fieldPanel.close();
    this.root.classList.remove('fieldwork-open', 'field-trail-open');
    if (completed && this.world.isTaskComplete(site.id)) {
      // Replays are practice only. Never emit a second task/voice/save event.
      this.hud.setToast('Played again: ' + this.world.getTaskDefinition(site.id).displayName);
    } else if (completed && site.isActive(this.world)) {
      this.performInteraction(site);
      if (this.world.isTaskComplete(site.id)) {
        const bed = site.getRestorationFocus?.();
        this.player.playGesture(this.world.getRegionStage(this.activeRegionId) === 'thriving' ? 'bloom' : 'tend', bed);
        if (bed && site.restorationView) {
          this.root.classList.add('watching-repair');
          this.cameraRig.lookBack(bed, site.restorationView, this.player.position);
        }
        this.interactionFocusTarget = bed ?? null;
        this.interactionFocusStrength = bed ? 0.80 : 0;
        this.interactionFocusExpiresAt = this.time.elapsed + (this.currentSettings.reducedMotion ? 2.25 : 8.5);
        this.observingGarden = true;
      }
    }
    this.restorePlayableInput();
  }

  private openSongbook(): void {
    if (this.fieldSite || this.introOverlay.isOpen || this.conversation.isOpen ||
        this.farewellOverlay.isOpen || this.hud.isGuideOpen || this.songbook.isOpen) return;
    this.wakeAudio();
    this.stopWalk();
    this.endCharacterShot();
    this.mobileControls.setActive(false);
    this.songbook.open(this.activeRegionId, recoveredEchoes(this.world), this.trackedEcho,
      this.chapter !== 'trail' && this.chapter !== 'lantern');
    this.input.setMode(this.songbook.dialog);
  }

  private closeSongbook(): void {
    this.songbook.close();
    this.restorePlayableInput();
  }

  private syncEchoRoute(): void {
    this.echoGuide?.hide();
    const id = this.trackedEcho && echoRoute(this.trackedEcho, this.activeRegionId).id;
    const site = this.sceneRuntime.interactables.find(item => item.id === id);
    this.echoTarget = site && { site, direction: new EchoBearing(this.traversal) };
    this.hud.setEchoTracking(!!this.echoTarget);
  }

  private growMoonflowers(): void {
    this.moonflowers ??= createMoonflowers(this.sceneRuntime.scene);
    this.moonflowers.bloom(this.player.position, this.currentSettings.reducedMotion);
  }

  private triggerPulse(): void {
    this.endCharacterShot();
    this.audio.playGardenPulse(this.activeRegionId);
    // Rapid taps can play a tune without restarting the gesture or piling
    // up flashes. Every tap still refreshes the path and can light the wick.
    if (this.time.elapsed - this.lastRipple > .34) {
      this.lastRipple = this.time.elapsed;
      this.player.playGesture('pulse');
      const footing = this.player.position.clone();
      footing.y -= 1.07;
      this.bloom.spawnBurst(footing, '#b6ffd7', 1.8, 'pulse');
      this.sceneRuntime.pulse?.(footing);
      if (recoveredEchoes(this.world).length === echoes.length) this.growMoonflowers();
      else if (this.player.isGrounded && this.player.footing === 'earth') this.steps?.bloom(this.player.position, 1.95);
    }
    if (this.trail) {
      this.wayfinder.pointAt(this.trail.stops[this.trail.step], this.trail.accent);
      return;
    }
    if (this.echoTarget && this.trackedEcho) {
      this.wayfinder.pointAt(this.echoTarget.site.object.position, this.trackedEcho.accent, this.time.elapsed + 6, false);
      return;
    }
    const storyId = this.getStoryTarget();
    if (storyId) {
      const target = this.pointToStoryTarget();
      if (storyId === 'wick_lantern' && target && this.nearStoryPoint(target, 3.2)) this.lightWick();
      return;
    }
    const target = this.destination;
    if (target) {
      this.wayfinder.pointAt(target.object.getWorldPosition(new Vector3()), '#f0dea5', this.time.elapsed + 10);
    }
  }

  private buildObjectiveState(): HudPanelState['objective'] {
    if (this.trackedEcho && this.echoTarget) {
      const echo = this.trackedEcho;
      const count = recoveredEchoes(this.world).length;
      return {
        kicker: 'The Moth’s Song · ' + echo.name,
        title: echoRoute(echo, this.activeRegionId).title,
        description: this.activeRegionId === echo.regionId ? echo.clue : 'Follow the lantern moth to the arch on the way to ' + echo.region + '.',
        hint: this.controller.active ? 'LB marks the destination. Open Echoes (View) to stop.' :
          this.mobileControls.isVisible ? 'Tap Pulse to mark the destination. Open Echoes to stop.' : 'Q marks the destination. Open Echoes (B) to stop.',
        progressLabel: `${count}/${echoes.length} verses`,
        ratio: count / echoes.length,
      };
    }
    const story = groveObjective(this.chapter, this.sceneRuntime.id === 'hub', this.mobileControls.isVisible, this.controller.active);
    if (story) return story;
    if (this.guideChoice === 'story') {
      return {
        kicker: 'A song across the gate', title: 'Hear Juniper’s story',
        description: 'Find Juniper under the Heart Tree to hear the story again.',
        hint: 'You can choose another place in the guide at any time.',
        progressLabel: 'Heart Grove', ratio: 1,
      };
    }
    if (this.guideChoice === 'dance') {
      return {
        kicker: 'The Night Bloom Festival', title: 'Dance with Juniper',
        description: 'Juniper is waiting under the Heart Tree.',
        hint: 'Choose Dance together when you get close. You can step away whenever you like.',
        progressLabel: 'Four gardens in bloom', ratio: 1,
      };
    }
    if (this.guideChoice && this.sceneRuntime.id === 'hub') {
      const garden = this.world.getRegionSnapshot(this.guideChoice.garden);
      const blooming = garden.stage === 'thriving';
      return {
        kicker: 'My gardens',
        title: `${blooming ? 'Revisit' : 'Enter'} ${garden.displayName}`,
        description: garden.description,
        hint: 'You can choose another garden in the guide at any time.',
        progressLabel: `${garden.completedTasks.length} of ${garden.totalTasks} flowers`,
        ratio: garden.completionRatio,
      };
    }
    const summary = this.world.getValleySummary();
    if (summary.thrivingRegions === summary.totalRegions) {
      return {
        kicker: 'The Night Bloom Festival',
        title: this.walking.active && this.guidedSite?.id === 'bloom_arch'
          ? 'Return to the Bloom Arch'
          : this.sceneRuntime.id === 'hub' ? 'Stay for the festival' : 'Visit the blooming gardens',
        description: 'The valley is yours to wander. Visit the keepers, greet the wildlife, or look for the hidden keepsakes.',
        hint: this.sceneRuntime.id === 'hub'
          ? 'Walk to the Bloom Arch for the credits or keep exploring.' : 'Return to Heart Grove for the festival.',
        progressLabel: `${summary.completedTasks}/${summary.totalTasks} restorations complete`,
        ratio: 1,
      };
    }

    if (this.activeRegionId === 'heart_grove') {
      const nextTask = this.world.getNextIncompleteTask('heart_grove');
      const destination = nextTask
        ? this.world.getRegionDefinition(nextTask.regionId)
        : null;
      return {
        kicker: 'Next restoration',
        title: destination ? `Enter ${destination.displayName}` : 'Choose a pocket world',
        description: nextTask
          ? `${destination?.displayName} is ready for a visit. You can start with any garden.`
          : 'Step through any glowing gate to visit a garden.',
        hint: this.controller.active ? 'Press LB for a path to the gate.' :
          this.mobileControls.isVisible ? 'Tap Pulse for a path to the gate.' : 'Press Q for a path to the gate.',
        progressLabel: `${summary.thrivingRegions} of ${summary.totalRegions} gardens in bloom`,
        ratio: ratio(summary.thrivingRegions, summary.totalRegions),
      };
    }

    const region = this.world.getRegionSnapshot(this.activeRegionId);
    const nextTask = this.world.getNextIncompleteTask(this.activeRegionId);
    if (nextTask?.regionId === this.activeRegionId) {
      return {
        kicker: 'In the garden',
        title: nextTask.displayName,
        description: nextTask.description,
        hint: this.controller.active ? 'Press LB to find the site, then X to begin.' :
          this.mobileControls.isVisible ? 'Follow your Pulse to the site, then tap Use.' : 'Press Q to find the site, then E to begin.',
        progressLabel: `${region.completedTasks.length} of ${region.totalTasks} flowers`,
        ratio: region.completionRatio,
      };
    }

    return {
      kicker: 'In bloom',
      title: 'Return to Heart Grove',
      description:
        'This world is thriving. Its portal lantern is now lit in the central grove.',
      hint: 'Walk back through the gate to visit another garden.',
      progressLabel: 'All three flowers are open',
      ratio: 1,
    };
  }

  // A loaded save has no pending presentation. The final return may reuse
  // a sleeping hub; derive the settled state in either case from saved tasks.
  private restoreAwakening() {
    const id = this.sceneRuntime.id;
    const done = id === 'hub' ? this.chapter === 'homecoming' || this.chapter === 'sendoff' || this.chapter === 'farewell'
      : this.world.getRegionSnapshot(id).completedTasks.length === this.world.getTasksForRegion(id).length;
    this.sceneRuntime.setAwakening?.(done && (id !== 'hub' || !this.heartPending) ? 1 : 0);
  }

  private startShot(id: Shot) {
    this.stopWalk();
    this.mobileControls.setActive(false);
    this.hud.layer.inert = true;
    this.hud.setPrompt(null);
    this.dialogue.clear();
    this.wayfinder.hide();
    this.echoGuide?.hide();
    this.audio.stopDialogue();
    this.audio.activate();
    if (id === 'path') this.pathVoiceStarted = true;
    else this.audio.playRegionBloomCue();
    this.shot = new GardenShot(this.root,this.renderer.camera,this.sceneRuntime.scene,id,
      this.currentSettings.reducedMotion,()=>this.finishShot());
    this.input.setMode(this.shot.overlay);
  }

  private finishShot() {
    const shot = this.shot;
    if (!shot) return;
    shot.dispose();
    this.shot = undefined;
    this.hud.layer.inert = false;
    this.audio.stopDialogue();
    if (shot.id === 'hub') {
      this.heartPending = false;
      this.sceneRuntime.setAwakening?.(1);
      this.syncGroveStory();
      this.beginGroveVisit();
      this.wakeAudio();
    } else if (shot.id !== 'path') {
      this.clearInteractionFocus();
      this.cameraRig.arrive(this.player.position,this.player.group.rotation.y);
    }
    this.restorePlayableInput();
  }

  private presentRepair(): void {
    const reply = this.repairReply;
    this.repairReply = undefined;
    this.root.classList.remove('watching-repair');
    if (reply?.bloom) this.sceneRuntime.setAwakening?.(1);
    reply?.reward();
    reply?.speak?.();
  }

  private clearInteractionFocus(): void {
    if (this.observingGarden) this.presentRepair();
    this.cameraRig.cancelTurn();
    this.observingGarden = false;
    this.animalFocus = false;
    this.interactionFocusTarget = null;
    this.interactionFocusStrength = 0;
    this.interactionFocusExpiresAt = 0;
  }

  private buildSouvenirCardData(): SouvenirCardData {
    const profile = this.profile;
    const summary = this.world.getValleySummary();
    const charmSummary = this.world.getBloomCharmSummary();
    const guideSummary = this.world.getNpcInteractionSummary();
    const creatureCare =
      CREATURE_CARE_TASK_IDS.filter((taskId) =>
        this.world.isTaskComplete(taskId),
      ).length + this.world.getCreatureInteractionCount(WILDLIFE_INTERACTION_IDS);

    return {
      playerName: profile.username,
      accentColor: profile.color,
      achievement: summary.completedTasks === summary.totalTasks ? 'Gardener of the four gates' : 'Travelling gardener',
      phrase: 'Whenever you come back, this gate will know your step.',
      worldsRestored: summary.thrivingRegions,
      totalWorlds: summary.totalRegions,
      actionsCompleted: summary.completedTasks,
      totalActions: summary.totalTasks,
      charmsCollected: charmSummary.collected,
      totalCharms: charmSummary.total,
      guidesHeard: guideSummary.talked,
      totalGuides: guideSummary.total,
      creatureCare,
      totalCreatureCare: CREATURE_CARE_GOAL,
      completedAt: new Date(),
    };
  }

  private resetGame(): void {
    this.root.classList.remove('intro-open');
    if (this.fieldSite) this.endFieldwork(false);
    this.audio.resetJourney();
    this.fieldPanel.resetJourney();
    this.trailProgress.clear();
    this.introductions.clear();
    this.hud.resetJourney();
    this.guideChoice = undefined;
    this.festivalCuePending = false;
    this.trackedEcho = null;
    this.heartPending = false;
    this.repairReply = undefined;
    this.world.restartJourney();
    this.captureRegionStages();
    this.chapter = 'trail';
    this.pathVoiceStarted = false;
    this.player.setBloomLeapUnlocked(false);
    this.performanceMonitor.reset();
    this.beginSceneTransition('hub', true);
  }

  private applySettings(settings: SettingsData): void {
    this.currentSettings = settings;
    this.player.setReducedMotion(settings.reducedMotion);
    document.documentElement.classList.toggle(
      'reduced-motion',
      settings.reducedMotion,
    );
    document.documentElement.classList.toggle(
      'high-contrast',
      settings.highContrast,
    );
    document.documentElement.classList.toggle(
      'large-text',
      settings.textScale === 'large',
    );
    document.documentElement.classList.toggle(
      'subtitles-off',
      !settings.subtitles,
    );
    this.bloom.setReducedMotion(settings.reducedMotion);
    this.steps?.setReducedMotion(settings.reducedMotion);
  }

  destroy(): void {
    window.cancelAnimationFrame(this.rafId);
    this.shot?.dispose();
    this.endDuet();
    this.passage?.dispose();
    this.audio.stopUiNarration();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('blur', this.stopWalk);
    this.eventUnsubscribers.forEach((unsub) => unsub());
    this.eventUnsubscribers.length = 0;
    this.songbook.dispose();
    this.fieldPanel.dispose();
    this.wayfinder.dispose();
    this.portrait?.dispose();
    this.controller.dispose();
    this.input.dispose();
    this.endCharacterShot();
    this.bloom.clear();
    this.restingGrove?.runtime.dispose?.();
    this.sceneRuntime.dispose?.();
    this.renderer.dispose();
    this.regionControllers.forEach((controller) => controller.dispose());
    this.hud.dispose();
    this.dialogue.dispose();
    this.mobileControls.dispose();
    this.introOverlay.dispose();
    this.farewellOverlay.dispose();
    this.conversation.dispose();
    this.audio.dispose();
  }
}

function ratio(current: number, total: number): number {
  if (total <= 0) {
    return 1;
  }
  return Math.max(0, Math.min(1, current / total));
}

function getProgressTone(current: number, total: number): 'done' | 'active' | 'idle' {
  if (total > 0 && current >= total) {
    return 'done';
  }
  return current > 0 ? 'active' : 'idle';
}

import { mothMark } from './EchoInlays';
import { taskPictures } from './FieldworkArt';
import { blossom, keycap, marks, pathLantern, showWalking, walkButton } from './GardenMarks';
import { browserStorage } from '../core/BrowserStorage';
import { prefersTouchControls } from '../utils/device';
import type { SettingsStore } from '../core/SettingsStore';
import { SettingsPanel } from './SettingsPanel';

type HudTone = 'done' | 'active' | 'idle';

export interface HudJourneyStat {
  label: string;
  value: string;
  detail: string;
  tone: HudTone;
}

export interface HudWorldProgress {
  id: string;
  label: string;
  accent: string;
  flowers: number;
  total: number;
  stage: string;
  tone: HudTone;
}

export interface HudJourneyState {
  canChooseGarden?: boolean;
  ratio: number;
  label: string;
  stats: HudJourneyStat[];
  worlds: HudWorldProgress[];
}

export interface HudObjectiveState {
  kicker: string;
  title: string;
  description: string;
  hint: string;
  progressLabel: string;
  ratio: number;
}

export type GuideChoice = { garden: string } | 'dance' | 'story';

export interface HudRewardState {
  kicker: string;
  title: string;
  copy: string;
  accent: string;
}

export interface HudPanelState {
  title: string;
  copy: string;
  progressRatio: number;
  progressLabel: string;
  objective: HudObjectiveState;
  journey: HudJourneyState;
  lines: Array<{
    taskId?: string;
    text: string;
    tone: HudTone;
  }>;
}

export interface HudPublicStats {
  totalVisitors: number;
  completions: number;
}

export class Hud {
  readonly layer = document.createElement('div');
  private readonly useTouchControls = prefersTouchControls();
  private readonly header = document.createElement('section');
  private readonly playerLine = document.createElement('div');
  private readonly charmLine = document.createElement('div');
  private readonly valleyStatsLine = document.createElement('div');
  private readonly medallion = document.createElement('span');
  private readonly actions = document.createElement('div');
  private readonly walk = walkButton(this.useTouchControls);
  private hasDestination = false;
  private readonly pulse = document.createElement('button');
  private readonly scoreToggle = document.createElement('button');
  private readonly regionName = document.createElement('div');
  private readonly objective = document.createElement('section');
  private readonly objectiveKicker = document.createElement('div');
  private readonly objectiveTitle = document.createElement('strong');
  private readonly objectiveDescription = document.createElement('div');
  private readonly objectiveHint = document.createElement('div');
  private readonly objectiveProgressLabel = document.createElement('span');
  private readonly objectiveProgressFill = document.createElement('span');
  private readonly regionCopy = document.createElement('div');
  private readonly progressLabel = document.createElement('div');
  private readonly progressFill = document.createElement('span');
  private readonly journeyRing = document.createElement('div');
  private readonly journeyPercent = document.createElement('strong');
  private readonly journeyLabel = document.createElement('span');
  private readonly journeyStats = document.createElement('div');
  private readonly detailsToggle = document.createElement('button');
  private readonly detailsPanel = document.createElement('div');
  private readonly worldTrack = document.createElement('div');
  private readonly gardenHint = document.createElement('p');
  private choosePlace?: (choice?: GuideChoice) => void;
  private readonly taskList = document.createElement('ul');
  private readonly prompt = document.createElement('button');
  private lastPrompt: string | null = null;
  private primaryPrompt = false;
  private readonly echoesButton = document.createElement('button');
  private readonly bearing = document.createElement('span');
  private readonly needle = document.createElement('i');
  private readonly distance = document.createElement('span');
  private readonly helpToggle = document.createElement('button');
  private readonly corner = document.createElement('dialog');
  private readonly pages = document.createElement('div');
  private readonly saveStatus = document.createElement('p');
  private readonly toastLine = document.createElement('div');
  private readonly muteButton = document.createElement('button');
  private readonly resetButton = document.createElement('button');
  private readonly keepsakeButton = document.createElement('button');
  private readonly storyButton = document.createElement('button');
  private readonly archButton = document.createElement('button');
  private readonly danceButton = document.createElement('button');
  private readonly keepsakeStatus = document.createElement('p');
  private readonly reward = document.createElement('section');
  private readonly rewardKicker = document.createElement('div');
  private readonly rewardTitle = document.createElement('strong');
  private readonly rewardCopy = document.createElement('div');
  private toastTimer = 0;
  private rewardTimer = 0;
  private helpOpen = false;
  private detailsOpen = false;
  private scoreOpen = true;
  private readonly guideToggleHandlers = new Set<(open: boolean) => void>();
  private readonly settingsPanel: SettingsPanel;

  constructor(
    parent: HTMLElement,
    settingsStore: SettingsStore,
  ) {
    this.layer.className = 'hud-layer';

    this.header.className = 'hud-card hud-header';

    const eyebrowRow = document.createElement('div');
    eyebrowRow.className = 'hud-eyebrow-row';

    this.medallion.className = 'hud-medallion';
    this.medallion.setAttribute('aria-hidden', 'true');
    this.scoreToggle.type = 'button';
    this.scoreToggle.className = 'hud-score-toggle';
    this.scoreToggle.setAttribute('aria-controls', 'hud-current-objective');
    this.scoreToggle.addEventListener('click', () => this.setScoreOpen(!this.scoreOpen));
    const location = document.createElement('div');
    location.className = 'hud-location';
    location.append(this.regionName, this.objectiveKicker, this.objectiveTitle);
    eyebrowRow.append(this.medallion, location, this.scoreToggle);

    this.playerLine.className = 'hud-player';
    this.charmLine.className = 'hud-charm-line';
    this.charmLine.textContent = 'Bloom Charms 0 / 18';
    this.valleyStatsLine.className = 'hud-valley-stats';
    this.valleyStatsLine.hidden = true;

    this.regionName.className = 'hud-region';
    this.objective.id = 'hud-current-objective';
    this.objective.className = 'hud-objective';
    this.objective.setAttribute('aria-label', 'Current objective');
    this.objectiveKicker.className = 'hud-objective-kicker';
    this.objectiveTitle.className = 'hud-objective-title';
    this.objectiveDescription.className = 'hud-objective-description';
    this.objectiveHint.className = 'hud-objective-hint';
    const objectiveProgress = document.createElement('div');
    objectiveProgress.className = 'hud-objective-progress';
    objectiveProgress.appendChild(this.objectiveProgressFill);
    const objectiveFooter = document.createElement('div');
    objectiveFooter.className = 'hud-objective-footer';
    this.bearing.className = 'hud-bearing';
    this.bearing.hidden = true;
    this.bearing.append(this.needle, this.distance);
    objectiveFooter.append(this.objectiveProgressLabel, objectiveProgress);
    this.actions.className = 'hud-actions';
    this.pulse.type = 'button';
    this.pulse.className = 'hud-pulse';
    this.pulse.setAttribute('aria-keyshortcuts', 'Q');
    this.pulse.title = 'Life Pulse shows the way (Q)';
    this.pulse.setAttribute('aria-label', 'Life Pulse');
    this.pulse.innerHTML = '<span class="pulse-label">' + marks.Pulse + 'Pulse</span>';
    this.pulse.firstElementChild!.append(keycap('Q', false), keycap('LB'));
    this.actions.append(this.walk);
    if (this.useTouchControls) this.actions.append(this.bearing);
    else {
      this.pulse.append(this.bearing);
      this.actions.append(this.pulse);
    }
    this.objective.append(this.actions);
    const entry = document.createElement('section');
    entry.className = 'hud-entry';
    entry.append(this.objectiveDescription, this.objectiveHint, objectiveFooter);
    this.regionCopy.className = 'hud-copy';
    this.progressLabel.className = 'hud-progress-label';

    const progress = document.createElement('div');
    progress.className = 'hud-progress';
    progress.appendChild(this.progressFill);

    const journey = document.createElement('section');
    journey.className = 'hud-journey';
    journey.setAttribute('aria-label', 'Journey progress');

    this.journeyRing.className = 'hud-journey-ring';
    this.journeyRing.style.setProperty('--journey-angle', '0deg');
    this.journeyPercent.className = 'hud-journey-percent';
    this.journeyPercent.textContent = '0%';
    this.journeyLabel.className = 'hud-journey-label';
    this.journeyRing.append(this.journeyPercent, this.journeyLabel);

    const journeyBody = document.createElement('div');
    journeyBody.className = 'hud-journey-body';
    this.journeyStats.className = 'hud-journey-stats';
    this.worldTrack.className = 'hud-world-track';
    journeyBody.append(this.journeyStats);
    journey.append(this.journeyRing, journeyBody);
    const totals = document.createElement('details');
    totals.className = 'hud-totals';
    const summary = document.createElement('summary');
    summary.textContent = 'Journey totals';
    totals.append(summary, journey, this.progressLabel, progress);
    this.gardenHint.className = 'hud-copy hud-garden-hint';
    this.gardenHint.textContent = 'Choose a picture to walk to its gate.';

    this.detailsToggle.type = 'button';
    this.detailsToggle.className = 'hud-details-toggle';
    this.detailsToggle.setAttribute('aria-controls', 'hud-details-panel');
    this.detailsToggle.addEventListener('click', () => {
      this.setDetailsOpen(!this.detailsOpen);
    });

    this.detailsPanel.id = 'hud-details-panel';
    this.detailsPanel.className = 'hud-details-panel is-collapsed';
    this.detailsPanel.append(
      this.gardenHint,
      this.worldTrack,
      this.regionCopy,
      this.taskList,
      totals,
    );

    this.taskList.className = 'hud-tasks';
    this.toastLine.className = 'toast-line';

    this.header.append(eyebrowRow, this.objective);

    this.echoesButton.hidden = true;
    this.echoesButton.className = 'hud-card hud-echoes';
    this.echoesButton.innerHTML = mothMark + 'Echoes';
    this.echoesButton.append(keycap('View'));
    this.echoesButton.setAttribute('aria-haspopup', 'dialog');
    this.echoesButton.setAttribute('aria-keyshortcuts', 'B');
    this.echoesButton.title = this.useTouchControls ? 'The Moth’s Song' : 'The Moth’s Song (B)';
    this.helpToggle.type = 'button';
    this.helpToggle.className = 'hud-help-toggle';
    this.helpToggle.innerHTML = marks.book + 'Guide';
    this.helpToggle.append(keycap('Menu'));
    this.helpToggle.setAttribute('aria-controls', 'hud-guide-panel');
    this.helpToggle.setAttribute('aria-haspopup', 'dialog');
    this.helpToggle.setAttribute('aria-keyshortcuts', 'Escape');
    this.helpToggle.title = this.useTouchControls ? 'Field guide and settings' : 'Field guide and settings (Esc)';
    this.helpToggle.addEventListener('click', () => this.toggleGuide());

    this.saveStatus.className = 'hud-save-status';
    this.saveStatus.setAttribute('role', 'status');
    this.corner.id = 'hud-guide-panel';
    this.corner.className = 'hud-card hud-corner';
    this.corner.setAttribute('aria-labelledby', 'hud-guide-title');
    this.corner.addEventListener('cancel', event => {
      event.preventDefault();
      this.setGuideOpen(false);
    });
    const masthead = document.createElement('header');
    masthead.className = 'hud-guide-heading';
    const guideTitle = document.createElement('h2');
    guideTitle.id = 'hud-guide-title';
    guideTitle.className = 'hud-guide-title';
    guideTitle.textContent = 'Field guide';
    const identity = document.createElement('div');
    identity.className = 'hud-identity';
    identity.append(this.playerLine, this.charmLine);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'hud-guide-close';
    close.setAttribute('aria-label', 'Close field guide');
    close.title = 'Close field guide';
    close.autofocus = true;
    close.addEventListener('click', () => this.setGuideOpen(false));
    const settings = document.createElement('button');
    settings.className = 'hud-settings-jump';
    settings.type = 'button';
    settings.textContent = 'Settings';
    settings.setAttribute('aria-controls', 'guide-settings');
    settings.addEventListener('click', () => {
      const title = this.settingsPanel.element.querySelector('h3')!;
      title.focus({ preventScroll: true });
      title.scrollIntoView({ block: 'start' });
    });
    masthead.append(guideTitle, settings, identity, close);
    const controls = document.createElement('details');
    controls.className = 'hud-controls';
    const controlTips = this.useTouchControls
      ? [['Stick', 'Move'], ['Drag', 'Look around'], ['Dash', 'Hold to sprint'], ['Jump', 'Leap'], ['Use', 'Interact'], ['Pulse', 'Find a path']]
      : [['WASD', 'Move'], ['Arrows', 'Look around'], ['Shift', 'Hold to sprint'], ['Space', 'Jump'], ['E', 'Interact'], ['Q', 'Life Pulse'], ['F', 'Walk or stop'], ['M', 'Toggle sound'], ['C', 'Recenter'], ['Esc', 'Field guide']];
    const padTips = [
      ['Left stick', 'Move'], ['Right stick', 'Look around'],
      ['A / ×', 'Jump or confirm'], ['X / □', 'Use or advance'],
      ['Y / △', 'Walk there'], ['B / ○', 'Back or stop'],
      ['LB / L1', 'Life Pulse'], ['RB / R1', 'Hold to sprint'],
      ['LT / L2', 'Zoom out'], ['RT / R2', 'Zoom in'],
      ['R3', 'Recenter'], ['Menu / Options', 'Guide'],
    ];
    const grid = (tips: string[][]) => `<div class="hud-controls-grid">
      ${tips.map(([key, action]) => `<div><kbd>${key}</kbd><span>${action}</span></div>`).join('')}
    </div>`;
    controls.innerHTML = `
      <summary class="hud-details-toggle">Controls</summary>
      <div class="without-gamepad">
        ${grid(controlTips)}
        <p class="hud-copy">${this.useTouchControls
          ? 'Tap the ground to walk, or choose Walk there to follow your objective. Steer to stop. Pinch to zoom. Tap Use or the gold prompt when you arrive.'
          : 'Press F to walk to your objective. Steer to stop. When you arrive, press E or choose the gold prompt.'}</p>
        ${this.useTouchControls ? '' : '<p class="hud-copy">Click the garden for mouse look. Use the pointer on cards and puzzles. Esc frees the mouse, then closes an activity or toggles the guide. Scroll or use + and − to zoom.</p>'}
      </div>
      <div class="gamepad-only">
        <p class="hud-copy"><strong>Controller</strong> · Xbox / PlayStation</p>
        ${grid(padTips)}
        <p class="hud-copy">Use the D-pad or left stick to navigate and the right stick to scroll.
          Press LB or RB to move between controls. Press left or right to change a setting.</p>
        <p class="hud-copy">Press the right stick (R3) to center the camera behind your gardener. Press A or X to skip the opening scene.</p>
      </div>
      <p class="hud-copy"><strong>Bloom leap.</strong> Find a Bloom Charm, then
        <span class="without-gamepad">${this.useTouchControls ? 'tap Jump' : 'press Space'}</span><span class="gamepad-only">press A (×)</span> again in midair.</p>
    `;
    const credits = document.createElement('a');
    credits.className = 'hud-credits-link';
    credits.href = '/credits.html?from=game';
    credits.target = '_blank';
    credits.rel = 'noopener noreferrer';
    credits.textContent = 'About & credits';
    credits.setAttribute('aria-label', 'About & credits (opens in a new tab)');
    this.settingsPanel = new SettingsPanel(settingsStore);

    const buttons = document.createElement('div');
    buttons.className = 'hud-buttons';
    buttons.setAttribute('role', 'group');
    buttons.setAttribute('aria-label', 'Audio and save controls');

    this.muteButton.setAttribute('aria-keyshortcuts', 'M');
    this.muteButton.textContent = 'Mute sound';
    this.muteButton.type = 'button';
    this.muteButton.className = 'hud-utility-button';
    this.resetButton.textContent = 'Start new game';
    this.resetButton.type = 'button';
    this.resetButton.className = 'hud-reset-button';
    this.resetButton.hidden = true;
    this.resetButton.setAttribute('aria-haspopup', 'dialog');
    this.keepsakeButton.type = 'button';
    this.keepsakeButton.className = 'hud-keepsake-button';
    this.keepsakeButton.innerHTML = blossom + 'Save a keepsake';
    this.keepsakeButton.hidden = true;
    this.danceButton.type = 'button';
    this.danceButton.className = 'hud-dance-button';
    this.danceButton.innerHTML = marks.walk + 'Dance with Juniper';
    this.danceButton.hidden = true;
    this.danceButton.addEventListener('click', () => {
      this.setGuideOpen(false);
      this.choosePlace?.('dance');
    });
    this.storyButton.type = 'button';
    this.storyButton.className = 'hud-story-button';
    this.storyButton.innerHTML = marks.book + 'Juniper’s story';
    this.storyButton.hidden = true;
    this.storyButton.addEventListener('click', () => {
      this.setGuideOpen(false);
      this.choosePlace?.('story');
    });
    this.archButton.type = 'button';
    this.archButton.innerHTML = marks.walk + 'Walk to the Bloom Arch';
    this.archButton.hidden = true;
    this.archButton.addEventListener('click', () => {
      this.setGuideOpen(false);
      this.choosePlace?.(); // Restore the normal post-festival destination.
    });
    const festival = document.createElement('div');
    festival.className = 'hud-festival';
    festival.append(this.storyButton, this.danceButton, this.archButton, this.keepsakeButton);
    this.keepsakeStatus.className = 'hud-keepsake-status';
    this.keepsakeStatus.setAttribute('role', 'status');
    buttons.append(this.muteButton, this.resetButton);
    this.pages.className = 'hud-guide-pages';
    this.pages.append(festival, this.keepsakeStatus, entry, this.detailsToggle, this.detailsPanel, controls,
      this.settingsPanel.element, this.valleyStatsLine, buttons, this.saveStatus, credits);
    this.corner.append(masthead, this.pages);

    this.prompt.className = 'hud-prompt is-hidden';
    this.prompt.type = 'button';
    this.prompt.setAttribute('aria-keyshortcuts', 'E');
    this.prompt.setAttribute('aria-live', 'polite');
    this.prompt.setAttribute('aria-atomic', 'true');

    this.toastLine.setAttribute('role', 'status');
    this.toastLine.setAttribute('aria-live', 'polite');

    this.reward.className = 'hud-reward';
    this.reward.setAttribute('role', 'status');
    this.reward.setAttribute('aria-live', 'polite');
    this.reward.setAttribute('aria-hidden', 'true');
    this.rewardKicker.className = 'hud-reward-kicker';
    this.rewardTitle.className = 'hud-reward-title';
    this.rewardCopy.className = 'hud-reward-copy';
    this.reward.append(this.rewardKicker, this.rewardTitle, this.rewardCopy);

    // The toast stays in the field of view even when the journal is folded.
    this.layer.append(this.header, this.helpToggle, this.echoesButton, this.corner, this.prompt, this.reward, this.toastLine);
    parent.appendChild(this.layer);
    this.setGuideOpen(false);
    this.setDetailsOpen(true);
    this.setScoreOpen(true);
  }

  onWalk(handler: () => void): void { this.walk.addEventListener('click', handler); }
  onChoosePlace(handler: (choice?: GuideChoice) => void): void { this.choosePlace = handler; }
  onUse(handler: () => void): void { this.prompt.addEventListener('click', handler); }
  onPulse(handler: () => void): void { this.pulse.addEventListener('click', handler); }

  setWalking(moving: boolean): void {
    showWalking(this.walk, moving);
    this.walk.hidden = !moving && !this.hasDestination;
    if (moving) this.setScoreOpen(true);
  }

  setDestination(id?: string): void {
    this.hasDestination = !!id;
    this.walk.hidden = !id && !this.walk.classList.contains('walking');
    const echo = this.echoesButton.classList.contains('tracking');
    this.medallion.dataset.world = !echo && id?.startsWith('portal_') ? id.slice(7) : '';
    const picture = id && taskPictures[id];
    this.medallion.classList.toggle('is-task', !!picture);
    this.medallion.innerHTML = echo ? mothMark : this.medallion.dataset.world ? ''
      : id === 'wick_lantern' ? pathLantern : picture || blossom;
  }

  onSongbook(handler: () => void): void {
    const tip = document.createElement('p');
    tip.className = 'hud-copy without-gamepad';
    tip.textContent = this.useTouchControls
      ? 'Tap Echoes to read clues, follow the lantern moth or replay a verse.'
      : 'Press B for Echoes. Use 1–5 to select a keepsake, then track it or replay its verse.';
    const padTip = document.createElement('p');
    padTip.className = 'hud-copy gamepad-only';
    padTip.textContent = 'Press View (Share or Create) to open Echoes. Choose a keepsake to track it or replay its verse.';
    this.corner.querySelector('.hud-controls')?.append(tip, padTip);
    this.echoesButton.hidden = false;
    this.echoesButton.addEventListener('click', handler);
  }

  setEchoTracking(active: boolean): void {
    this.echoesButton.classList.toggle('tracking', active);
    if (active) this.setScoreOpen(true);
  }

  hideBearing(): void {
    if (this.bearing.hidden) return;
    this.bearing.hidden = true;
    this.pulse.setAttribute('aria-label', 'Life Pulse');
  }

  pointAlongPath(angle: number, distance: number): void {
    const meters = Math.ceil(distance) + ' m';
    if (this.bearing.hidden || this.distance.textContent !== meters) {
      this.bearing.hidden = false;
      this.distance.textContent = meters;
      this.pulse.setAttribute('aria-label', 'Life Pulse, ' + meters + ' to go');
    }
    this.needle.style.transform = 'rotate(' + angle + 'rad)';
  }

  onToggleMute(handler: () => void): void {
    this.muteButton.addEventListener('click', handler);
  }

  onReset(handler: (button: HTMLButtonElement) => void): void {
    this.resetButton.hidden = false;
    this.resetButton.addEventListener('click', () => handler(this.resetButton));
  }

  onSaveKeepsake(handler: () => boolean): void {
    this.keepsakeButton.addEventListener('click', () => {
      try {
        this.keepsakeStatus.textContent = handler()
          ? 'Keepsake download started.'
          : 'The image could not be saved. Try again.';
      } catch {
        this.keepsakeStatus.textContent = 'The image could not be saved. Try again.';
      }
    });
  }

  setFestivalActions(available: boolean, canDance: boolean, canReplay: boolean): void {
    this.storyButton.hidden = !canReplay;
    this.keepsakeButton.hidden = !available;
    this.archButton.hidden = this.danceButton.hidden = !available || !canDance;
    if (!available) this.keepsakeStatus.textContent = '';
  }

  onGuideToggle(handler: (open: boolean) => void): void {
    this.guideToggleHandlers.add(handler);
  }

  setMuted(muted: boolean): void {
    this.muteButton.textContent = muted ? 'Turn sound on' : 'Mute sound';
  }

  setPlayerInfo(name: string, color: string): void {
    const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : '#cccccc';
    this.layer.style.setProperty('--hud-accent', safeColor);
    const swatch = document.createElement('span');
    swatch.className = 'hud-player-swatch';
    swatch.style.background = safeColor;
    this.playerLine.replaceChildren(swatch, document.createTextNode(name));
  }

  setCharmCount(collected: number, total: number): void {
    this.charmLine.textContent = `Bloom Charms ${collected} / ${total}`;
  }

  setPublicStats(stats: HudPublicStats | null): void {
    if (!stats) {
      this.valleyStatsLine.hidden = true;
      this.valleyStatsLine.textContent = '';
      return;
    }

    const visitors = formatCount(stats.totalVisitors);
    const completions = formatCount(stats.completions);
    this.valleyStatsLine.hidden = false;
    this.valleyStatsLine.textContent =
      `${visitors} visiting ${stats.totalVisitors === 1 ? 'gardener' : 'gardeners'} · ${completions} ${stats.completions === 1 ? 'valley' : 'valleys'} restored`;
  }

  updatePanel(state: HudPanelState): void {
    const localRatio = clamp01(state.progressRatio);
    const journeyRatio = clamp01(state.journey.ratio);

    this.regionName.textContent = state.title;
    this.regionCopy.textContent = state.copy;
    this.progressLabel.textContent = state.progressLabel;
    this.progressFill.style.width = `${localRatio * 100}%`;
    this.objectiveKicker.textContent = state.objective.kicker;
    this.objectiveKicker.hidden = state.objective.kicker !== 'Next restoration';
    this.objectiveTitle.textContent = state.objective.title;
    this.objectiveDescription.textContent = state.objective.description;
    this.objectiveHint.textContent = state.objective.hint;
    this.objectiveProgressLabel.textContent = state.objective.progressLabel;
    this.objectiveProgressFill.style.width =
      `${clamp01(state.objective.ratio) * 100}%`;

    this.journeyRing.style.setProperty('--journey-angle', `${journeyRatio * 360}deg`);
    this.journeyPercent.textContent = `${Math.round(journeyRatio * 100)}%`;
    this.journeyLabel.textContent = state.journey.label;
    this.journeyStats.replaceChildren(
      ...state.journey.stats.map((stat) => {
        const item = document.createElement('div');
        item.className = `hud-journey-stat is-${stat.tone}`;

        const value = document.createElement('strong');
        value.textContent = stat.value;
        const label = document.createElement('span');
        label.textContent = stat.label;
        const detail = document.createElement('small');
        detail.textContent = stat.detail;

        item.append(value, label, detail);
        return item;
      }),
    );
    this.gardenHint.hidden = !state.journey.canChooseGarden;
    this.worldTrack.replaceChildren(
      ...state.journey.worlds.map((world) => {
        const node = state.journey.canChooseGarden
          ? document.createElement('button') : document.createElement('div');
        node.className = `hud-world-node is-${world.tone}`;
        node.dataset.world = world.id;
        node.style.setProperty('--world-accent', world.accent);

        const art = document.createElement('span');
        art.className = 'hud-world-art';
        art.setAttribute('aria-hidden', 'true');
        const label = document.createElement('span');
        label.className = 'hud-world-label';
        label.textContent = world.label;
        const stage = document.createElement('span');
        stage.className = 'hud-world-stage';
        stage.textContent = world.stage === 'thriving' ? 'In bloom' : world.stage === 'awakening' ? 'Growing' : 'In bud';
        const flowers = document.createElement('span');
        flowers.className = 'hud-world-flowers';
        flowers.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < world.total; i++) {
          const flower = document.createElement('i');
          if (i < world.flowers) flower.innerHTML = blossom;
          flowers.append(flower);
        }
        node.append(art, flowers, label, stage);
        const count = `${world.flowers} of ${world.total} flowers`;
        if (node instanceof HTMLButtonElement) {
          node.type = 'button';
          node.setAttribute('aria-label', `Walk to ${world.label} gate, ${count}`);
          node.addEventListener('click', () => {
            this.setGuideOpen(false);
            this.choosePlace?.({ garden: world.id });
          });
        } else {
          const status = document.createElement('span');
          status.className = 'hud-reader-text';
          status.textContent = count;
          node.append(status);
        }
        return node;
      }),
    );

    this.taskList.replaceChildren(
      ...state.lines.map((line) => {
        const item = document.createElement('li');
        item.className = `hud-task-item is-${line.tone}`;
        const dot = document.createElement('span');
        dot.className = 'hud-task-dot';
        dot.textContent = line.tone === 'done' ? '✓' : line.tone === 'active' ? '›' : '·';
        dot.setAttribute('aria-hidden', 'true');
        const picture = line.taskId && taskPictures[line.taskId];
        if (picture) dot.insertAdjacentHTML('afterbegin', picture);
        const status = document.createElement('span');
        status.className = 'hud-reader-text';
        status.textContent = line.tone === 'done' ? 'Complete. ' : line.tone === 'active' ? 'Next. ' : 'Upcoming. ';
        const text = document.createElement('span');
        text.className = 'hud-task-text';
        text.textContent = line.text;
        item.append(dot, status, text);
        return item;
      }),
    );
  }

  setPrompt(text: string | null, primary = false): void {
    if (this.lastPrompt === text && this.primaryPrompt === primary) return;
    this.lastPrompt = text;
    this.primaryPrompt = primary;
    this.placePrompt();
    this.prompt.replaceChildren();
    this.prompt.classList.toggle('is-hidden', !text);
    if (!text) return;

    if (text.startsWith('E ')) {
      this.prompt.innerHTML = marks.Use;
      this.prompt.append(document.createTextNode(text.slice(2)));
      if (!this.useTouchControls) this.prompt.append(keycap('E', false));
      this.prompt.append(keycap('X'));
    } else {
      this.prompt.textContent = text;
    }
  }

  private placePrompt(): void {
    const inline = this.scoreOpen && this.primaryPrompt;
    if (inline && this.prompt.parentElement !== this.actions) this.actions.prepend(this.prompt);
    if (!inline && this.prompt.parentElement !== this.layer) this.layer.append(this.prompt);
  }

  setToast(text: string): void {
    this.toastLine.textContent = text;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastLine.textContent = '';
    }, 2600);
  }

  clearFeedback(): void {
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.rewardTimer);
    this.toastLine.textContent = '';
    this.reward.classList.remove('is-visible');
    this.reward.setAttribute('aria-hidden', 'true');
  }

  resetJourney(): void {
    this.clearFeedback();
    this.setGuideOpen(false);
    this.setDetailsOpen(true);
    this.setScoreOpen(true);
  }

  showReward(state: HudRewardState): void {
    const safeAccent = /^#[0-9a-fA-F]{3,8}$/.test(state.accent)
      ? state.accent
      : '#f0c56b';
    this.reward.style.setProperty('--reward-accent', safeAccent);
    this.rewardKicker.textContent = state.kicker;
    this.rewardTitle.textContent = state.title;
    this.rewardCopy.textContent = state.copy;
    this.reward.classList.add('is-visible');
    this.reward.setAttribute('aria-hidden', 'false');
    window.clearTimeout(this.rewardTimer);
    this.rewardTimer = window.setTimeout(() => {
      this.reward.classList.remove('is-visible');
      this.reward.setAttribute('aria-hidden', 'true');
    }, 4200);
  }

  dispose(): void {
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.rewardTimer);
    this.settingsPanel.dispose();
    this.layer.remove();
  }

  get isGuideOpen(): boolean {
    return this.helpOpen;
  }

  toggleGuide(): boolean {
    this.setGuideOpen(!this.helpOpen);
    return this.helpOpen;
  }

  private setGuideOpen(open: boolean): void {
    const changed = this.helpOpen !== open;
    this.helpOpen = open;
    this.layer.classList.toggle('guide-open', open);
    if (open && !this.corner.open) {
      this.corner.showModal();
      this.pages.scrollTop = 0;
    }
    if (!open && this.corner.open) this.corner.close();
    this.keepsakeStatus.textContent = '';
    if (open) {
      this.saveStatus.classList.toggle('is-temporary', browserStorage.temporary);
      this.saveStatus.textContent = browserStorage.temporary
        ? 'This browser can only keep progress while this tab is open.'
        : 'Your journey saves automatically in this browser.';
    }
    this.helpToggle.setAttribute('aria-expanded', String(open));

    if (changed) {
      this.guideToggleHandlers.forEach((handler) => handler(open));
    }
  }

  private setDetailsOpen(open: boolean): void {
    this.detailsOpen = open;
    this.detailsPanel.classList.toggle('is-collapsed', !open);
    this.detailsPanel.setAttribute('aria-hidden', String(!open));
    this.detailsToggle.classList.toggle('is-open', open);
    this.detailsToggle.textContent = 'My gardens';
    this.detailsToggle.setAttribute('aria-expanded', String(open));
  }

  private setScoreOpen(open: boolean): void {
    this.scoreOpen = open;
    this.placePrompt();
    this.header.classList.toggle('is-score-collapsed', !open);
    this.scoreToggle.classList.toggle('is-open', open);
    const label = open ? 'Hide current objective' : 'Show current objective';
    this.scoreToggle.setAttribute('aria-label', label);
    this.scoreToggle.title = label;
    this.scoreToggle.setAttribute('aria-expanded', String(open));
  }
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function formatCount(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}m`;
  }
  if (value >= 10_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}k`;
  }
  return value.toLocaleString();
}

import { FullscreenControl } from './FullscreenControl';
import type { SettingsStore } from '../core/SettingsStore';
import type { SettingsData } from '../world/types';

const qualityHints: Record<SettingsData['quality'], string> = {
  auto: 'Starts with a level suited to your device. If play stays slow, Auto lowers detail for this session.',
  economy: 'Lowest resolution. Skips real-time shadows and effects like bloom to reduce graphics load.',
  low: 'Lower resolution and simpler scenery, without real-time shadows. Keeps effects like bloom.',
  high: 'Full scenery, sharper detail and real-time shadows. Try Low or Economy if movement stutters.',
};

export class SettingsPanel {
  readonly element = document.createElement('section');
  private readonly fullscreen = new FullscreenControl();
  private readonly unsubscribe: () => void;
  private readonly subtitles: HTMLInputElement;
  private readonly cameraFollow: HTMLInputElement;
  private readonly reducedMotion: HTMLInputElement;
  private readonly highContrast: HTMLInputElement;
  private readonly textScale: HTMLSelectElement;
  private readonly quality: HTMLSelectElement;
  private readonly qualityHint = document.createElement('p');

  constructor(private readonly store: SettingsStore) {
    this.element.className = 'settings-panel';
    const title = document.createElement('h3');
    title.id = 'guide-settings';
    title.tabIndex = -1;
    this.element.setAttribute('aria-labelledby', title.id);
    title.className = 'hud-title';
    title.textContent = 'Accessibility & display';

    this.subtitles = this.createCheckbox(
      'subtitles',
      'Subtitles',
      'Show captions for voices in the garden.',
      (checked) => this.store.update({ subtitles: checked }),
    );
    this.reducedMotion = this.createCheckbox(
      'reduced-motion',
      'Reduced motion',
      'Reduce camera movement, bursts and transitions.',
      (checked) => this.store.update({ reducedMotion: checked }),
    );
    this.cameraFollow = this.createCheckbox(
      'camera-follow',
      'Follow camera',
      'Ease behind diagonal walks. Reduced motion turns this off.',
      (checked) => this.store.update({ cameraFollow: checked }),
    );
    this.highContrast = this.createCheckbox(
      'high-contrast',
      'High contrast',
      'Strengthen panels, text, and focus outlines.',
      (checked) => this.store.update({ highContrast: checked }),
    );
    this.textScale = this.createSelect(
      'text-scale',
      'Text size',
      [
        ['default', 'Default'],
        ['large', 'Large'],
      ],
      (value) => {
        this.store.update({ textScale: value === 'large' ? 'large' : 'default' });
      },
    );
    this.quality = this.createSelect(
      'quality',
      'Graphics quality',
      [
        ['auto', 'Auto'],
        ['economy', 'Economy'],
        ['low', 'Low'],
        ['high', 'High'],
      ],
      (value) => {
        this.store.update({
          quality: value === 'economy' || value === 'low' || value === 'high' ? value : 'auto',
        });
      },
    );

    this.qualityHint.className = 'settings-quality-hint';
    this.qualityHint.id = 'quality-hint';
    this.qualityHint.setAttribute('role', 'status');
    this.quality.setAttribute('aria-describedby', this.qualityHint.id);
    this.element.append(
      title,
      this.subtitles.closest('label')!,
      this.reducedMotion.closest('label')!,
      this.cameraFollow.closest('label')!,
      this.highContrast.closest('label')!,
      this.textScale.closest('label')!,
      this.quality.closest('label')!,
      this.qualityHint,
      this.fullscreen.element,
    );

    this.unsubscribe = this.store.subscribe((settings) => {
      this.sync(settings);
    });
  }

  dispose(): void {
    this.unsubscribe();
    this.fullscreen.dispose();
    this.element.remove();
  }

  private createCheckbox(
    setting: string,
    label: string,
    description: string,
    onChange: (checked: boolean) => void,
  ): HTMLInputElement {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.setting = setting;
    const row = document.createElement('label');
    row.className = 'settings-row settings-check';
    const copy = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = label;
    const detail = document.createElement('small');
    detail.textContent = description;
    copy.append(name, detail);
    row.append(copy, input);
    input.addEventListener('change', () => onChange(input.checked));
    return input;
  }

  private createSelect(
    setting: string,
    label: string,
    options: Array<[string, string]>,
    onChange: (value: string) => void,
  ): HTMLSelectElement {
    const select = document.createElement('select');
    select.dataset.setting = setting;
    options.forEach(([value, text]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      select.appendChild(option);
    });
    const row = document.createElement('label');
    row.className = 'settings-row';
    const name = document.createElement('strong');
    name.textContent = label;
    row.append(name, select);
    select.addEventListener('change', () => onChange(select.value));
    return select;
  }

  private sync(settings: SettingsData): void {
    this.subtitles.checked = settings.subtitles;
    this.reducedMotion.checked = settings.reducedMotion;
    this.cameraFollow.checked = settings.cameraFollow && !settings.reducedMotion;
    this.cameraFollow.disabled = settings.reducedMotion;
    this.highContrast.checked = settings.highContrast;
    this.textScale.value = settings.textScale;
    this.quality.value = settings.quality;
    const hint = qualityHints[settings.quality];
    if (this.qualityHint.textContent !== hint) this.qualityHint.textContent = hint;
  }
}

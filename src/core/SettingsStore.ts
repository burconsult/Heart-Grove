import { browserStorage } from './BrowserStorage';
import type { SettingsData } from '../world/types';

const SETTINGS_KEY = 'bloombound-settings';

export const DEFAULT_SETTINGS: SettingsData = {
  muted: false,
  subtitles: true,
  cameraFollow: true,
  reducedMotion:
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
  highContrast:
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-contrast: more)').matches === true,
  textScale: 'default',
  quality: 'auto',
};

export class SettingsStore {
  private settings = this.read();
  private readonly listeners = new Set<(settings: SettingsData) => void>();

  load(): SettingsData {
    return { ...this.settings };
  }

  update(patch: Partial<SettingsData>): SettingsData {
    return this.save({ ...this.settings, ...patch });
  }

  save(settings: SettingsData): SettingsData {
    this.settings = normalizeSettings(settings);
    browserStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    const snapshot = this.load();
    this.listeners.forEach((listener) => listener(snapshot));
    return snapshot;
  }

  subscribe(listener: (settings: SettingsData) => void): () => void {
    this.listeners.add(listener);
    listener(this.load());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private read(): SettingsData {
    const raw = browserStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }

    try {
      return normalizeSettings(JSON.parse(raw) as Partial<SettingsData>);
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }
}

function normalizeSettings(value: Partial<SettingsData>): SettingsData {
  return {
    cameraFollow: typeof value.cameraFollow === 'boolean' ? value.cameraFollow : DEFAULT_SETTINGS.cameraFollow,
    muted: typeof value.muted === 'boolean' ? value.muted : DEFAULT_SETTINGS.muted,
    subtitles:
      typeof value.subtitles === 'boolean'
        ? value.subtitles
        : DEFAULT_SETTINGS.subtitles,
    reducedMotion:
      typeof value.reducedMotion === 'boolean'
        ? value.reducedMotion
        : DEFAULT_SETTINGS.reducedMotion,
    highContrast:
      typeof value.highContrast === 'boolean'
        ? value.highContrast
        : DEFAULT_SETTINGS.highContrast,
    textScale: value.textScale === 'large' ? 'large' : 'default',
    quality:
      value.quality === 'economy' || value.quality === 'low' || value.quality === 'high'
        ? value.quality
        : 'auto',
  };
}

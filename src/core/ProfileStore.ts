import { browserStorage } from './BrowserStorage';
export interface PlayerProfile {
  username: string;
  color: string;
}

const PROFILE_KEY = 'bloombound-profile';
const MAX_USERNAME_LENGTH = 24;

const defaultProfile: PlayerProfile = {
  username: 'Gardener',
  color: '#f5d48b',
};

const namedColors: Record<string, string> = {
  red: '#ff5a6e',
  green: '#64d98b',
  yellow: '#f6c56d',
};

export function normalizePlayerName(value: string | null | undefined): string {
  const cleaned =
    value
      ?.replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_USERNAME_LENGTH) ?? '';
  return cleaned || defaultProfile.username;
}

export function normalizePlayerColor(value: string | null | undefined): string {
  const raw = value?.trim().toLowerCase() ?? '';
  if (Object.hasOwn(namedColors, raw)) {
    return namedColors[raw];
  }

  const shortHex = /^#([0-9a-f]{3})$/i.exec(raw);
  if (shortHex) {
    return `#${shortHex[1]
      .split('')
      .map((digit) => digit + digit)
      .join('')}`;
  }

  const fullHex = /^#[0-9a-f]{6}$/i.exec(raw);
  if (fullHex) {
    return raw;
  }

  return defaultProfile.color;
}

export function normalizePlayerProfile(profile: Partial<PlayerProfile>): PlayerProfile {
  return {
    username: normalizePlayerName(profile.username),
    color: normalizePlayerColor(profile.color),
  };
}

export class ProfileStore {
  load(): PlayerProfile {
    const raw = browserStorage.getItem(PROFILE_KEY);
    if (!raw) {
      return { ...defaultProfile };
    }

    try {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      return normalizePlayerProfile(parsed);
    } catch {
      return { ...defaultProfile };
    }
  }

  save(profile: PlayerProfile): void {
    browserStorage.setItem(PROFILE_KEY, JSON.stringify(normalizePlayerProfile(profile)));
  }
}

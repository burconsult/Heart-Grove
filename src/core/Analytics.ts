import { browserStorage } from './BrowserStorage';
import { inject, track } from '@vercel/analytics';

export interface PublicStats {
  available: boolean;
  totalVisitors?: number;
  totalVisits?: number;
  completions?: number;
}

type StatsEvent = 'visit' | 'game_complete';

const VISITOR_ID_KEY = 'bloombound-visitor-id';

export function initializeVercelAnalytics(): void {
  if (isLocalHost()) {
    return;
  }

  try {
    inject({
      mode: import.meta.env.DEV ? 'development' : 'production',
    });
  } catch (error) {
    console.warn('Vercel Web Analytics did not initialize.', error);
  }
}

export class GameAnalytics {
  async recordVisit(): Promise<PublicStats | null> {
    return this.record('visit');
  }

  async recordGameComplete(): Promise<PublicStats | null> {
    return this.record('game_complete');
  }

  async fetchPublicStats(): Promise<PublicStats | null> {
    if (!shouldUsePublicStatsApi()) {
      return null;
    }

    try {
      const response = await fetch('/api/stats', {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        return null;
      }
      return (await response.json()) as PublicStats;
    } catch {
      return null;
    }
  }

  private async record(event: StatsEvent): Promise<PublicStats | null> {
    if (isLocalHost()) return null;
    // Standard page views work on every plan. Custom events require Pro or Enterprise.
    if (import.meta.env.VITE_HEART_GROVE_EVENTS === 'true') {
      try {
        track(event);
      } catch {
        // A blocked analytics script must not interfere with play or optional counters.
      }
    }
    if (!shouldUsePublicStatsApi()) {
      return null;
    }

    try {
      const response = await fetch('/api/stats', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          event,
          visitorId: getOrCreateVisitorId(),
        }),
        keepalive: true,
      });
      if (!response.ok) {
        return null;
      }
      return (await response.json()) as PublicStats;
    } catch {
      return null;
    }
  }

}

function shouldUsePublicStatsApi(): boolean {
  return import.meta.env.HEART_GROVE_COUNTERS === true && !isLocalHost();
}

function isLocalHost(): boolean {
  return ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(window.location.hostname);
}

function getOrCreateVisitorId(): string {
  const existing = browserStorage.getItem(VISITOR_ID_KEY);
  if (existing) {
    return existing;
  }

  const next =
    crypto.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  browserStorage.setItem(VISITOR_ID_KEY, next);
  return next;
}

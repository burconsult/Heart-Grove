import { afterEach, expect, it, vi } from 'vitest';
import { inject, track } from '@vercel/analytics';
import { GameAnalytics, initializeVercelAnalytics } from '../../src/core/Analytics';

vi.mock('@vercel/analytics', () => ({ inject: vi.fn(), track: vi.fn() }));

function openSite(hostname: string) {
  const storage = { getItem: vi.fn(), setItem: vi.fn() };
  const request = vi.fn();
  vi.stubGlobal('window', { location: { hostname } });
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('fetch', request);
  initializeVercelAnalytics();
  return { game: new GameAnalytics(), request, storage };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it.each(['127.0.0.1', 'localhost', '[::1]'])('keeps local play offline at %s', async host => {
  const { game, request, storage } = openSite(host);
  await game.recordVisit();
  await game.recordGameComplete();
  expect(inject).not.toHaveBeenCalled();
  expect(track).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
  expect(storage.getItem).not.toHaveBeenCalled();
});

it('registers page views and anonymous game milestones without enabling a counter', async () => {
  const { game, request, storage } = openSite('grove.example');
  expect(inject).toHaveBeenCalledOnce();
  await game.recordVisit();
  await game.recordGameComplete();
  expect(vi.mocked(track).mock.calls).toEqual([['visit'], ['game_complete']]);
  expect(request).not.toHaveBeenCalled();
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
});

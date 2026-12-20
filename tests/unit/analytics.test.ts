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
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it.each(['127.0.0.1', 'localhost', '[::1]'])('keeps local play offline at %s', async host => {
  vi.stubEnv('VITE_HEART_GROVE_EVENTS', 'true');
  const { game, request, storage } = openSite(host);
  await game.recordVisit();
  await game.recordGameComplete();
  expect(inject).not.toHaveBeenCalled();
  expect(track).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
  expect(storage.getItem).not.toHaveBeenCalled();
});

it.each([undefined, 'false'])('keeps standard page views without paid events when configured with %s', async value => {
  vi.stubEnv('VITE_HEART_GROVE_EVENTS', value);
  const { game, request, storage } = openSite('grove.example');
  expect(inject).toHaveBeenCalledOnce();
  await game.recordVisit();
  await game.recordGameComplete();
  expect(track).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
});

it('registers game milestones only on an opted-in deployment', async () => {
  vi.stubEnv('VITE_HEART_GROVE_EVENTS', 'true');
  const { game, request, storage } = openSite('grove.example');
  expect(inject).toHaveBeenCalledOnce();
  await game.recordVisit();
  await game.recordGameComplete();
  expect(vi.mocked(track).mock.calls).toEqual([['visit'], ['game_complete']]);
  expect(request).not.toHaveBeenCalled();
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
});

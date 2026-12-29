import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Controller, Pad, stick } from '../../src/core/Gamepad';
import { SettingsStore } from '../../src/core/SettingsStore';

function device(held: number[] = [], axes = [0, 0, 0, 0], index = 1) {
  return {
    axes, index, connected: true, mapping: 'standard', id: 'Test',
    buttons: Array.from({ length: 17 }, (_, i) => ({
      pressed: held.includes(i), value: Number(held.includes(i)), touched: held.includes(i),
    })),
  } as Gamepad;
}

describe('controller', () => {
  let pad: Controller;
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
    pad = new Controller();
  });
  afterEach(() => { pad.dispose(); vi.unstubAllGlobals(); });

  it('filters drift and preserves partial pressure and diagonal direction', () => {
    expect(stick(.11, -.12)).toEqual({ x: 0, y: 0 });
    expect(stick(.59, 0).x).toBeCloseTo(.5);
    expect(stick(1, -1).x).toBeCloseTo(Math.SQRT1_2);
    expect(stick(1, -1).y).toBeCloseTo(-Math.SQRT1_2);
    expect(pad.sample([null, device([], [.01, -.03, 0, .08])], 0)).toBeUndefined();
    expect(pad.active).toBe(false);
    const frame = pad.sample([device([], undefined, 0), device([Pad.right, 7], [0, -1, .59, 0])], 10);
    expect(frame?.move.y).toBe(1);
    expect(frame?.look.x).toBeCloseTo(.5);
    expect(frame?.zoom).toBe(-1);
    expect(frame?.sprint).toBe(true);
  });

  it('repeats directions but never carries a press through dialog transitions', () => {
    const held = device([Pad.confirm, Pad.west]);
    const first = pad.sample([null, held], 1, true)!;
    expect(first.pressed(Pad.confirm)).toBe(true);
    expect(first.dx).toBe(-1);
    expect(pad.sample([null, held], 150, true)!.dx).toBe(0);
    const next = pad.sample([null, held], 420, true)!;
    expect(next.dx).toBe(-1);
    expect(next.pressed(Pad.confirm)).toBe(false);
    expect(pad.sample([null, held], 605)!.pressed(Pad.confirm)).toBe(false);
  });

  it('releases menu axes independently before resuming a guided walk', () => {
    const held = device([Pad.confirm, 6], [.7, 0, 0, .6]);
    expect(pad.sample([held], 1, true)!.dx).toBe(1);
    const next = pad.sample([held], 2)!;
    expect(next.move.x).toBe(0);
    expect(next.look.y).toBe(0);
    expect(next.zoom).toBe(0);
    pad.sample([device([], [0, 0, 0, .6])], 3);
    const fresh = pad.sample([held], 4)!;
    expect(fresh.move.x).toBeGreaterThan(0);
    expect(fresh.zoom).toBe(1);
    expect(fresh.look.y).toBe(0);
  });

  it('ignores accidental stick movement on a recenter click until neutral', () => {
    const axes = [0, -1, .33, .21];
    const first = pad.sample([device([Pad.recenter], axes)], 1)!;
    expect(first.pressed(Pad.recenter)).toBe(true);
    expect(first.look.x).toBe(0);
    expect(pad.sample([device([], axes)], 2)!.look.x).toBe(0);
    pad.sample([device()], 3);
    expect(pad.sample([device([], axes)], 4)!.look.x).toBeGreaterThan(0);
  });

  it('requires release after losing focus and drops input on disconnect', () => {
    const held = device([Pad.walk]);
    pad.sample([null, held], 0);
    window.dispatchEvent(new Event('blur'));
    expect(pad.sample([null, held], 1)).toBeUndefined();
    pad.sample([null, device()], 2);
    expect(pad.sample([null, held], 3)!.pressed(Pad.walk)).toBe(true);
    expect(pad.sample([null], 4)).toBeUndefined();
    expect(pad.active).toBe(false);
    expect(pad.sample([{ ...held, mapping: '' }], 5)).toBeUndefined();
  });

  it('keeps playing when the browser denies the Gamepad API', () => {
    vi.stubGlobal('document', { hasFocus: () => true });
    const getGamepads = vi.fn(() => { throw new DOMException('Forbidden', 'SecurityError'); });
    vi.stubGlobal('navigator', { getGamepads });
    expect(pad.poll(false)).toBeUndefined();
    expect(pad.poll(false)).toBeUndefined();
    expect(getGamepads).toHaveBeenCalledTimes(1);
  });

  it('keeps a saved camera preference when reduced motion changes', () => {
    let value = JSON.stringify({ quality: 'low', subtitles: false });
    vi.stubGlobal('localStorage', { getItem: () => value, setItem: (_: string, data: string) => { value = data; } });
    const store = new SettingsStore();
    expect(store.load()).toMatchObject({ cameraFollow: true, quality: 'low', subtitles: false });
    store.update({ cameraFollow: false, reducedMotion: true });
    expect(new SettingsStore().update({ reducedMotion: false }).cameraFollow).toBe(false);
  });
});

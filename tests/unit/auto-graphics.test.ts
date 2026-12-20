import { describe, expect, it } from 'vitest';
import { AutoGraphicsQuality } from '../../src/render/AutoGraphicsQuality';
import { Time } from '../../src/core/Time';

describe('automatic graphics', () => {
  it('starts software rendering in economy even on a high-core machine', () => {
    const software = new AutoGraphicsQuality('ANGLE (SwiftShader Device)', 12, 16);
    expect(software.detail).toBe('economy');
    expect(new AutoGraphicsQuality('Generic', 4, 0).detail).toBe('low');
  });

  it('retains a sleeping grove only when the device can hold two scenes', () => {
    expect(new AutoGraphicsQuality('Generic', 8, 4).keepGrove).toBe(false);
    expect(new AutoGraphicsQuality('Generic', 4, 8).keepGrove).toBe(false);
    expect(new AutoGraphicsQuality('Generic', 8, 8).keepGrove).toBe(true);
  });

  it('preserves full rendering through isolated stalls and downgrades only under sustained load', () => {
    const auto = new AutoGraphicsQuality('Hardware', 12, 16);
    for (let i = 0; i < 160; i++) auto.observe(i % 40 === 0 ? 1.8 : 0.016);
    expect(auto.detail).toBe('full');
    const steps = [];
    for (let i = 0; i < 250; i++) {
      if (auto.observe(0.07)) steps.push({ frame: i, detail: auto.detail });
    }
    expect(steps.map((step) => step.detail)).toEqual(['low', 'economy']);
    expect(steps[1].frame - steps[0].frame).toBeGreaterThan(35);
  });

  it('measures real frame intervals while bounding simulation steps', () => {
    const time = new Time();
    const start = performance.now();
    time.tick(start);
    time.tick(start + 400);
    expect(time.frameSeconds).toBeCloseTo(0.4);
    expect(time.delta).toBe(0.05);
  });
});

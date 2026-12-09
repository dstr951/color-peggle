import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RULES } from '../src/game-rules.js';
import { BASE_HZ, ComboTone, comboToneHz, comboToneSemitones } from '../src/game/combo-tone.js';

// A fake AudioContext that records every oscillator the ping creates.
function fakeContext() {
  const oscillators = [];
  return {
    currentTime: 1, destination: {}, oscillators,
    createOscillator() {
      const o = { type: '', hz: 0, started: false, stopped: null, frequency: { setValueAtTime(v) { o.hz = v; } },
        connect: (n) => n, start() { o.started = true; }, stop(t) { o.stopped = t; } };
      oscillators.push(o); return o;
    },
    createGain() {
      const g = { ramps: [], gain: { setValueAtTime() {}, exponentialRampToValueAtTime(v, t) { g.ramps.push([v, t]); } }, connect: (n) => n };
      return g;
    },
  };
}

const saved = structuredClone({ features: RULES.features, feel: RULES.feel, combo: RULES.scoring.combo });
beforeEach(() => { RULES.features.sound = true; RULES.features.comboTone = true; RULES.scoring.combo.enabled = true; RULES.feel.comboToneVolume = 0.1; });
afterEach(() => { Object.assign(RULES.features, saved.features); Object.assign(RULES.feel, saved.feel); Object.assign(RULES.scoring.combo, saved.combo); });

describe('pitch mapping', () => {
  it('starts at the base pitch and rises with every hit', () => {
    expect(comboToneHz(1)).toBeCloseTo(BASE_HZ);
    let prev = 0;
    for (let h = 1; h <= 25; h++) { const hz = comboToneHz(h); expect(hz).toBeGreaterThan(prev); prev = hz; }
  });
  it('rises one semitone per hit, two octaves at most from hits alone', () => {
    expect(comboToneSemitones(2) - comboToneSemitones(1)).toBe(1);
    expect(comboToneSemitones(1000)).toBe(comboToneSemitones(25));
  });
  it('is higher at a higher tier and at the jackpot', () => {
    expect(comboToneHz(6, 2)).toBeGreaterThan(comboToneHz(6, 1));
    expect(comboToneHz(15, 3, true)).toBeGreaterThan(comboToneHz(15, 3, false));
  });
});

describe('ComboTone pings', () => {
  it('plays one short ping per hit, each higher than the last (T1)', () => {
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    for (const h of [1, 2, 3, 4]) tone.ping(h);
    const mains = ctx.oscillators.filter((_, i) => i % 2 === 0).map((o) => o.hz); // each ping = note + octave overtone
    expect(ctx.oscillators).toHaveLength(8);
    expect(mains).toEqual([1, 2, 3, 4].map((h) => comboToneHz(h)));
    expect(mains).toEqual([...mains].sort((a, b) => a - b));
  });
  it('every ping dies away by itself and stops within half a second (T2)', () => {
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    tone.ping(3);
    for (const o of ctx.oscillators) { expect(o.started).toBe(true); expect(o.stopped - ctx.currentTime).toBeLessThan(0.5); }
  });
  it('starts again from the base pitch on a new shot (T4)', () => {
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    tone.ping(9); tone.ping(1);
    expect(ctx.oscillators[2].hz).toBeCloseTo(BASE_HZ);
  });
  it.each([['sound'], ['comboTone']])('makes no ping when features.%s is off (T3)', (key) => {
    RULES.features[key] = false;
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    expect(tone.enabled).toBe(false);
    tone.ping(4);
    expect(ctx.oscillators).toHaveLength(0);
  });
  it('makes no ping when the combo is off or the volume is 0 (T3)', () => {
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    RULES.scoring.combo.enabled = false; tone.ping(4);
    RULES.scoring.combo.enabled = true; RULES.feel.comboToneVolume = 0; tone.ping(4);
    expect(ctx.oscillators).toHaveLength(0);
  });
  it('does nothing when audio is unavailable', () => {
    expect(() => new ComboTone(() => null).ping(3)).not.toThrow();
  });
});

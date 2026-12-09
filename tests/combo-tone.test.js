import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RULES } from '../src/game-rules.js';
import { BASE_HZ, ComboTone, comboToneHz, comboToneSemitones } from '../src/game/combo-tone.js';

// A fake AudioContext that records what the tone asks of it.
function fakeContext() {
  const log = { oscillators: [], gains: [] };
  const param = (name, record) => ({
    value: 0,
    setValueAtTime(v, t) { this.value = v; record.push([name, 'set', v, t]); },
    linearRampToValueAtTime(v, t) { record.push([name, 'ramp', v, t]); },
    setTargetAtTime(v, t) { record.push([name, 'target', v, t]); },
    cancelScheduledValues(t) { record.push([name, 'cancel', t]); },
  });
  const ctx = {
    currentTime: 1, destination: {}, log,
    createOscillator() {
      const calls = [];
      const o = { type: '', calls, frequency: param('freq', calls), connect: (n) => n, started: false, stopped: null,
        start() { this.started = true; }, stop(t) { this.stopped = t; } };
      log.oscillators.push(o); return o;
    },
    createGain() { const calls = []; const g = { calls, gain: param('gain', calls), connect: (n) => n }; log.gains.push(g); return g; },
  };
  return ctx;
}

const saved = structuredClone({ features: RULES.features, feel: RULES.feel, combo: RULES.scoring.combo });
beforeEach(() => { RULES.features.sound = true; RULES.features.comboTone = true; RULES.scoring.combo.enabled = true; RULES.feel.comboToneVolume = 0.05; });
afterEach(() => { Object.assign(RULES.features, saved.features); Object.assign(RULES.feel, saved.feel); Object.assign(RULES.scoring.combo, saved.combo); });

describe('pitch mapping', () => {
  it('starts at the base pitch and rises with every hit', () => {
    expect(comboToneHz(1)).toBeCloseTo(BASE_HZ);
    let prev = 0;
    for (let h = 1; h <= 24; h++) { const hz = comboToneHz(h); expect(hz).toBeGreaterThan(prev); prev = hz; }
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

describe('ComboTone', () => {
  it('starts on the first hit and glides up on later hits (T1)', () => {
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    tone.update(1); tone.update(5); tone.update(12);
    expect(ctx.log.oscillators).toHaveLength(1); // one continuous voice
    const o = ctx.log.oscillators[0];
    expect(o.started).toBe(true);
    const targets = o.calls.filter((c) => c[1] === 'target').map((c) => c[2]);
    expect(targets).toEqual([comboToneHz(5), comboToneHz(12)]);
    expect(targets[1]).toBeGreaterThan(targets[0]);
    expect(targets[0]).toBeGreaterThan(o.calls.find((c) => c[1] === 'set')[2]);
  });
  it('fades out and releases when stopped (T2)', () => {
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    tone.update(3);
    tone.stop();
    expect(tone.playing).toBe(false);
    const o = ctx.log.oscillators[0], g = ctx.log.gains[0];
    expect(o.stopped).not.toBeNull();
    expect(o.stopped - ctx.currentTime).toBeLessThan(0.3);
    expect(g.calls.some((c) => c[1] === 'ramp' && c[2] < 0.001)).toBe(true);
    tone.stop(); // stopping twice is harmless
  });
  it.each([['sound', 'features'], ['comboTone', 'features']])('makes no tone when %s is off (T3)', (key, group) => {
    RULES[group][key] = false;
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    tone.update(4);
    expect(ctx.log.oscillators).toHaveLength(0);
  });
  it('makes no tone when the combo is off or the volume is 0 (T3)', () => {
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    RULES.scoring.combo.enabled = false; tone.update(4);
    RULES.scoring.combo.enabled = true; RULES.feel.comboToneVolume = 0; tone.update(4);
    expect(ctx.log.oscillators).toHaveLength(0);
  });
  it('stops a playing tone when the switch is turned off mid-shot', () => {
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    tone.update(2); RULES.features.comboTone = false; tone.update(3);
    expect(tone.playing).toBe(false);
  });
  it('sync() silences a playing tone as soon as a switch is turned off (no hit needed)', () => {
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    tone.update(2); tone.sync();
    expect(tone.playing).toBe(true);
    RULES.features.sound = false; tone.sync();
    expect(tone.playing).toBe(false);
  });
  it('restarts from the base pitch on the next shot (T4)', () => {
    const ctx = fakeContext(), tone = new ComboTone(() => ctx);
    tone.update(9); tone.stop(); tone.update(1);
    expect(ctx.log.oscillators).toHaveLength(2);
    expect(ctx.log.oscillators[1].calls.find((c) => c[1] === 'set')[2]).toBeCloseTo(BASE_HZ);
  });
  it('does nothing when audio is unavailable', () => {
    const tone = new ComboTone(() => null);
    expect(() => tone.update(3)).not.toThrow();
    expect(tone.playing).toBe(false);
  });
});

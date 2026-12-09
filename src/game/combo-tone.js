// Combo tone: a soft sustained note that starts with the first bucket a shot breaks and glides up in pitch as
// the combo grows. It sits under the one-off blips in scene.js. Switches and volume: RULES.features.comboTone,
// RULES.feel.comboToneVolume (src/game-rules.js).
import { RULES } from '../game-rules.js';
import { audio } from './fx.js';

export const BASE_HZ = 220;   // pitch at the first hit
const HIT_STEPS = 24;         // semitones: one per hit, up to two octaves
const TIER_STEPS = 2;         // extra semitones for every combo tier reached (NICE, GREAT, AMAZING)
const JACKPOT_STEPS = 4;      // extra semitones once the jackpot has fired
const GLIDE = 0.05;           // seconds (time constant) the pitch takes to slide to the next note
const FADE_IN = 0.04, FADE_OUT = 0.1;

/** Pitch of the combo tone, in semitones above BASE_HZ, after `hits` buckets (tier: 0..3, jackpot: boolean). */
export const comboToneSemitones = (hits, tier = 0, jackpot = false) =>
  Math.min(Math.max(hits, 1) - 1, HIT_STEPS) + tier * TIER_STEPS + (jackpot ? JACKPOT_STEPS : 0);

export const comboToneHz = (hits, tier = 0, jackpot = false) => BASE_HZ * 2 ** (comboToneSemitones(hits, tier, jackpot) / 12);

export class ComboTone {
  /** `getContext` gives the AudioContext (or null when audio is unavailable); tests pass a fake. */
  constructor(getContext = audio) {
    this.getContext = getContext;
    this.voice = null; // { osc, gain, ctx } while a tone is playing
  }

  get playing() { return this.voice !== null; }

  /** Is the tone allowed right now? Checked on every hit and every frame, so switching it off silences it at once. */
  get enabled() {
    return Boolean(RULES.features.sound && RULES.features.comboTone && RULES.scoring.combo.enabled && RULES.feel.comboToneVolume > 0);
  }

  /** Call every frame: stops a tone whose switch was turned off mid-shot. */
  sync() { if (this.voice && !this.enabled) this.stop(); }

  /** Call after every bucket the ball breaks, with the shot's hits so far, the tier reached and the jackpot flag. */
  update(hits, tier = 0, jackpot = false) {
    if (!this.enabled || hits < 1) { this.stop(); return; }
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const now = ctx.currentTime, hz = comboToneHz(hits, tier, jackpot), vol = RULES.feel.comboToneVolume;
      if (!this.voice) {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol, now + FADE_IN);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        this.voice = { osc, gain, ctx };
      } else {
        this.voice.osc.frequency.setTargetAtTime(hz, now, GLIDE);
        this.voice.gain.gain.setTargetAtTime(vol, now, GLIDE);
      }
    } catch { this.voice = null; /* audio is optional */ }
  }

  /** Fade the tone out and release it. Safe to call when nothing is playing. */
  stop() {
    const v = this.voice;
    if (!v) return;
    this.voice = null;
    try {
      const now = v.ctx.currentTime;
      v.gain.gain.cancelScheduledValues(now);
      v.gain.gain.setValueAtTime(v.gain.gain.value, now);
      v.gain.gain.linearRampToValueAtTime(0.0001, now + FADE_OUT);
      v.osc.stop(now + FADE_OUT + 0.02);
    } catch { /* audio is optional */ }
  }
}

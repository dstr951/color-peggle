// Combo pings: every bucket a shot breaks plays one short ping, and each ping in the shot is higher than the
// last, so a combo climbs like a scale. Pitch: one semitone per hit (up to two octaves), plus a lift for each
// combo tier reached and for the jackpot. Switches and volume: RULES.features.comboTone and
// RULES.feel.comboToneVolume (src/game-rules.js). With the switch off, scene.js plays its old plain blip instead.
import { RULES } from '../game-rules.js';
import { audio } from './fx.js';

export const BASE_HZ = 262;   // pitch of the first ping (middle C)
const HIT_STEPS = 24;         // semitones: one per hit, up to two octaves
const TIER_STEPS = 2;         // extra semitones for every combo tier reached (NICE, GREAT, AMAZING)
const JACKPOT_STEPS = 4;      // extra semitones once the jackpot has fired
const LENGTH = 0.22;          // seconds a ping rings

/** Pitch of a ping, in semitones above BASE_HZ, for the `hits`-th bucket of a shot (tier: 0..3, jackpot: boolean). */
export const comboToneSemitones = (hits, tier = 0, jackpot = false) =>
  Math.min(Math.max(hits, 1) - 1, HIT_STEPS) + tier * TIER_STEPS + (jackpot ? JACKPOT_STEPS : 0);

export const comboToneHz = (hits, tier = 0, jackpot = false) => BASE_HZ * 2 ** (comboToneSemitones(hits, tier, jackpot) / 12);

export class ComboTone {
  /** `getContext` gives the AudioContext (or null when audio is unavailable); tests pass a fake. */
  constructor(getContext = audio) { this.getContext = getContext; }

  /** Is the ping on right now? */
  get enabled() {
    return Boolean(RULES.features.sound && RULES.features.comboTone && RULES.scoring.combo.enabled && RULES.feel.comboToneVolume > 0);
  }

  /** Call after every bucket the ball breaks, with the shot's hits so far, the tier reached and the jackpot flag. */
  ping(hits, tier = 0, jackpot = false) {
    if (!this.enabled || hits < 1) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const now = ctx.currentTime, hz = comboToneHz(hits, tier, jackpot), vol = RULES.feel.comboToneVolume;
      // a bell-like ping: the note, plus a quieter note an octave up, both with a quick strike and a long fade
      for (const [mult, level] of [[1, 1], [2, 0.3]]) {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz * mult, now);
        gain.gain.setValueAtTime(vol * level, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + LENGTH);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + LENGTH + 0.02);
      }
    } catch { /* audio is optional */ }
  }
}

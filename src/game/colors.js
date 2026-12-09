// Colour IDs → real colours, and how "different" two colour IDs are.
// The colours come from RULES.paints (src/game-rules.js): 0 is the empty bucket, 1..max_colors the paints.
import { RULES, paintRule } from '../game-rules.js';

export const NEUTRAL = 0x9aa0b8;
const hex = s => parseInt(s.slice(1), 16);
// The paint of a colour ID as a number, or null when the bucket has no paint (no splash)
export const paintOf = id => { const c = paintRule(id).color; return c == null ? null : hex(c); };
// A colour to draw things with (glows, ball, trail): the paint, or neutral grey when there is none
export const colorOf = id => paintOf(id) ?? NEUTRAL;
// Every paint colour, for rainbow bursts and confetti
export const HUES = Object.values(RULES.paints).filter(p => p.color != null).map(p => hex(p.color));
export const css = n => '#' + n.toString(16).padStart(6, '0');

// 0 = same colour (or neutral), 1 = opposite side of the level's wheel.
export function difference(a, b, n) {
  if (!a || !b || a === b) return 0;
  if (n <= 3) return 1;
  const d = Math.abs(a - b), c = Math.min(d, n - d);
  return c / Math.floor(n / 2);
}

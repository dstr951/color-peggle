// Colour IDs → real colours, and how "different" two colour IDs are.
// 0 is neutral (blank). 1..4 are Gura's sprite colours: red, blue, yellow, green (assets/*_0001.png).
// IDs above 4 reuse the blank sprites tinted with the extra colours below.
export const NEUTRAL = 0xc9c3bb;
export const SPRITE = ['blank', 'red', 'blue', 'yellow', 'green'];
export const HUES = [0xe0281e, 0x1f4fe0, 0xf5a300, 0x3fbf1f, 0x9b3fd0, 0xff6a00, 0x00b3a4, 0xf04aa0];
export const colorOf = id => (id ? HUES[(id - 1) % HUES.length] : NEUTRAL);
export const css = n => '#' + n.toString(16).padStart(6, '0');
// sprite key for a ball or bucket of colour id, and the tint to put on it (0xffffff = none)
export const spriteOf = (kind, id) => (id < SPRITE.length ? { key: `${kind}-${SPRITE[id]}`, tint: 0xffffff } : { key: `${kind}-blank`, tint: colorOf(id) });

// 0 = same colour (or neutral), 1 = opposite side of the level's wheel.
export function difference(a, b, n) {
  if (!a || !b || a === b) return 0;
  if (n <= 3) return 1;
  const d = Math.abs(a - b), c = Math.min(d, n - d);
  return c / Math.floor(n / 2);
}

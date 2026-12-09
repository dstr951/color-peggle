// Colour IDs → real colours, and how "different" two colour IDs are.
// 0 is neutral. 1..max_colors sit evenly on a colour wheel, in this fixed order.
export const NEUTRAL = 0xc5c5c5; // Gura's blank bucket
// 1-4 are the paint colours of Gura's sprites (assets/bucket_<colour>_0001.png): red, blue, yellow, green.
export const HUES = [0xca0101, 0x002b9c, 0xffb92e, 0x6eff00, 0x9b5de5, 0xfb5607, 0x06d6a0, 0xf15bb5];
export const SPRITE = ['blank', 'red', 'blue', 'yellow', 'green']; // colour id -> Gura's sprite name
export const colorOf = id => (id ? HUES[(id - 1) % HUES.length] : NEUTRAL);
export const css = n => '#' + n.toString(16).padStart(6, '0');

// 0 = same colour (or neutral), 1 = opposite side of the level's wheel.
export function difference(a, b, n) {
  if (!a || !b || a === b) return 0;
  if (n <= 3) return 1;
  const d = Math.abs(a - b), c = Math.min(d, n - d);
  return c / Math.floor(n / 2);
}

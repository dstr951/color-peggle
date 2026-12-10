// Small presentation helpers: synth sounds, star shapes, and the light pixel look.
import { RULES } from '../game-rules.js';
import { FONT } from './rules.js';

let AC = null;
/** The shared AudioContext, made on first use (null when the browser has none). */
export function audio() {
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  if (AC.state === 'suspended') AC.resume?.();
  return AC;
}
export function beep(f, d = 0.09, type = 'triangle', v = 0.12) {
  if (!RULES.features.sound) return;
  try {
    audio();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d);
  } catch (e) { /* audio is optional */ }
}

export function star(g, cx, cy, r, fill) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r;
    pts.push({ x: cx + q * Math.cos(a), y: cy + q * Math.sin(a) });
  }
  g.fillStyle(fill, 1); g.fillPoints(pts, true);
}

// ---- light pixel look: with block size s > 0, paint and particles are drawn as square blocks on an s-px grid;
// with s = 0 they are smooth circles. Walls, cannon and text stay smooth either way.
export const snapTo = (v, s) => (s ? Math.round(v / s) * s : v);
export function disc(g, x, y, r, color, alpha, s) {
  g.fillStyle(color, alpha);
  if (!s) { g.fillCircle(x, y, r); return; }
  const cx = snapTo(x, s), cy = snapTo(y, s), R = Math.max(s, Math.round(r / s) * s);
  for (let yy = -R; yy < R; yy += s) {
    const m = yy + s / 2, w = Math.round(Math.sqrt(Math.max(0, R * R - m * m)) / s) * s;
    if (w > 0) g.fillRect(cx - w, cy + yy, w * 2, s);
  }
}
export function dot(g, x, y, r, color, alpha, s) { // one particle / paint drop
  g.fillStyle(color, alpha);
  if (!s) { g.fillCircle(x, y, r); return; }
  const k = r > 2.6 ? 2 * s : s; g.fillRect(snapTo(x, s) - k / 2, snapTo(y, s) - k / 2, k, k);
}

// A big rounded button. `width` sets how wide it is (label centred, the side padding grows or shrinks); left out, it fits its label.
export function button(scene, x, y, label, size, fill, hover, width = 0) {
  const bg = scene.add.graphics();   // drawn apart from the text: a text background cannot have round corners
  const pad = { x: Math.round(size * 0.7), y: Math.round(size * 0.4) };
  const t = scene.add.text(x, y, label, { fontFamily: FONT, fontSize: size + 'px', fontStyle: '800', color: '#2b2722', padding: pad })
    .setOrigin(0.5);
  if (width) { const side = Math.max(0, pad.x + (width - t.width) / 2); t.setPadding(side, pad.y, side, pad.y); }
  t.setInteractive({ useHandCursor: true });   // after the padding, so the whole button takes the click
  const box = t.getBounds(), paint = c => bg.clear().fillStyle(c, 1).fillRoundedRect(box.x, box.y, box.width, box.height, 10);
  paint(fill);
  t.on('pointerover', () => paint(hover)).on('pointerout', () => paint(fill));
  return t;
}

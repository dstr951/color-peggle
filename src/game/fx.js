// Small presentation helpers: synth sounds and star shapes.

let AC = null;
export function beep(f, d = 0.09, type = 'triangle', v = 0.12) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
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

// ---- pixel-art drawing: everything snaps to a PX grid and is made of square blocks ----
export const PX = 4;
export const snap = v => Math.round(v / PX) * PX;
// filled pixel circle
export function pxDisc(g, x, y, r, color, alpha = 1) {
  const cx = snap(x), cy = snap(y), R = Math.max(PX / 2, Math.round(r / PX) * PX);
  g.fillStyle(color, alpha);
  for (let yy = -R; yy < R; yy += PX) {
    const m = yy + PX / 2, w = Math.round(Math.sqrt(Math.max(0, R * R - m * m)) / PX) * PX;
    if (w > 0) g.fillRect(cx - w, cy + yy, w * 2, PX);
  }
}
// pixel ring of square blocks
export function pxRing(g, x, y, r, size, color, alpha = 1) {
  const n = Math.max(10, Math.round(2 * Math.PI * r / size)), s = Math.max(PX, snap(size));
  g.fillStyle(color, alpha);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.fillRect(snap(x + Math.cos(a) * r) - s / 2, snap(y + Math.sin(a) * r) - s / 2, s, s); }
}
// pixel line (staircase of blocks); gap > 0 makes it dotted
export function pxLine(g, x1, y1, x2, y2, size, color, alpha = 1, gap = 0) {
  const len = Math.hypot(x2 - x1, y2 - y1), s = Math.max(PX, snap(size)), stepL = Math.max(PX / 2, s / 2) + gap;
  g.fillStyle(color, alpha);
  for (let d = 0; d <= len; d += stepL) {
    const t = len ? d / len : 0;
    g.fillRect(snap(x1 + (x2 - x1) * t) - s / 2, snap(y1 + (y2 - y1) * t) - s / 2, s, s);
  }
}
export function pxSquare(g, x, y, size, color, alpha = 1) {
  const s = Math.max(PX, snap(size)); g.fillStyle(color, alpha); g.fillRect(snap(x) - s / 2, snap(y) - s / 2, s, s);
}

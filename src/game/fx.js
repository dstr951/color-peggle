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

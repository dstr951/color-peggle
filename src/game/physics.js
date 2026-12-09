// Ball physics: gravity, colour pull/push, walls, level lines and peg bounces.
// Pure functions with no Phaser, so tests and tools can run the exact same rules.
import { R, W } from './rules.js';
import { difference } from './colors.js';

// Acceleration on ball b from one peg, or null if the peg exerts none.
// Same colour pushes; a different colour pulls, harder the more different it is. Neutral pegs do nothing.
export function pegForce(b, p, n) {
  if (!p.color || !b.color || p.gone) return null;
  const dx = p.x - b.x, dy = p.y - b.y, d2 = dx * dx + dy * dy;
  if (d2 > R.pullRange ** 2) return null;
  const d = Math.sqrt(d2) || 1, same = p.color === b.color;
  const k = same ? 1 : R.diffMin + (1 - R.diffMin) * difference(b.color, p.color, n);
  const f = Math.min(R.pullK * k / (d2 + 400), same ? R.pushMax : R.pullMax * k) * (same ? -1 : 1);
  return [f * dx / d, f * dy / d, same];
}

function bounceOff(b, cx, cy, rr, e) {
  const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy) || 0.01, nx = dx / d, ny = dy / d;
  b.x = cx + nx * rr; b.y = cy + ny * rr;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
}

// Advance ball b by dt seconds in level lv ({pegs, lines, colors}).
// onHit(peg) is called on every peg contact (dead buckets too: they stay, the scene only shows a bump); returning true stops the step.
export function step(b, lv, dt, onHit) {
  let ax = 0, ay = R.gravity;
  for (const p of lv.pegs) { const f = pegForce(b, p, lv.colors); if (f) { ax += f[0]; ay += f[1]; } }
  b.vx += ax * dt; b.vy += ay * dt;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > R.maxSpeed) { b.vx *= R.maxSpeed / sp; b.vy *= R.maxSpeed / sp; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < R.ballR) { b.x = R.ballR; b.vx = Math.abs(b.vx) * 0.9; }
  if (b.x > W - R.ballR) { b.x = W - R.ballR; b.vx = -Math.abs(b.vx) * 0.9; }
  if (b.y < R.ballR) { b.y = R.ballR; b.vy = Math.abs(b.vy) * 0.9; }
  const rl = R.ballR + R.lineW / 2;
  for (const L of lv.lines) {
    const ex = L.x2 - L.x1, ey = L.y2 - L.y1;
    const t = Math.max(0, Math.min(1, ((b.x - L.x1) * ex + (b.y - L.y1) * ey) / (ex * ex + ey * ey)));
    const cx = L.x1 + ex * t, cy = L.y1 + ey * t;
    if ((b.x - cx) ** 2 + (b.y - cy) ** 2 < rl * rl) bounceOff(b, cx, cy, rl, R.wallBounce);
  }
  const rr = R.ballR + R.pegR;
  for (const p of lv.pegs) {
    if (p.gone || (b.x - p.x) ** 2 + (b.y - p.y) ** 2 >= rr * rr) continue;
    bounceOff(b, p.x, p.y, rr, R.bounce);
    if (onHit(p) === true) return true;
  }
  return false;
}

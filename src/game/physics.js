// Ball physics: gravity, colour pull/push, walls, level lines, dots and peg bounces.
// Pure functions with no Phaser, so tests and tools can run the exact same rules.
import { R, FIELD } from './rules.js';
import { RULES } from '../game-rules.js';

// Acceleration on ball b from one peg, or null if the peg exerts none. Third value: true when it pushes.
// What same/different colours do, and how strong, comes from RULES.colorForce (src/game-rules.js).
export function pegForce(b, p) {
  const F = RULES.colorForce;
  if (!F.enabled || !p.color || !b.color || p.gone) return null;
  const dx = p.x - b.x, dy = p.y - b.y, d2 = dx * dx + dy * dy;
  const same = p.color === b.color, mode = same ? F.sameColor : F.differentColor;
  if (mode !== 'pull' && mode !== 'push') return null;
  if (d2 > (mode === 'pull' ? F.pullRange : F.pushRange) ** 2) return null;
  const k = same ? 1 : F.differences[b.color]?.[p.color] ?? 1;
  const pull = mode === 'pull', d = Math.sqrt(d2) || 1;
  const f = Math.min(F.strength * k / (d2 + F.softening), (pull ? F.maxPull : F.maxPush) * k) * (pull ? 1 : -1);
  return [f * dx / d, f * dy / d, !pull];
}

function bounceOff(b, cx, cy, rr, e) {
  const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy) || 0.01, nx = dx / d, ny = dy / d;
  b.x = cx + nx * rr; b.y = cy + ny * rr;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
}

// bounciness of a level line or dot
const wallBounceOf = w => (w.type === 'bouncy' ? R.bouncyBounce : R.wallBounce);

// Low gravity after a hit: b.lowT = seconds since the ball last touched a bucket (null = never this shot).
// Gravity share: lowGMin while lowT < lowGHold, then climbs in a straight line to 1 over lowGReturn seconds.
export function gravityFactor(b) {
  if (!R.lowG || b.lowT == null) return 1;
  const t = b.lowT - R.lowGHold;
  if (t < 0) return R.lowGMin;
  return t >= R.lowGReturn ? 1 : R.lowGMin + (1 - R.lowGMin) * (t / R.lowGReturn);
}

// Advance ball b by dt seconds in level lv ({pegs, lines, dots, colors}).
// onHit(peg, vx, vy) (vx, vy: the ball's velocity at impact, before the bounce) is called on every peg contact (dead buckets too: they stay, the scene only shows a bump); returning true stops the step.
export function step(b, lv, dt, onHit) {
  if (b.lowT != null) b.lowT += dt;
  let ax = 0, ay = R.gravity * gravityFactor(b);
  for (const p of lv.pegs) { const f = pegForce(b, p); if (f) { ax += f[0]; ay += f[1]; } }
  b.vx += ax * dt; b.vy += ay * dt;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > R.maxSpeed) { b.vx *= R.maxSpeed / sp; b.vy *= R.maxSpeed / sp; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < FIELD.x0 + R.ballR) { b.x = FIELD.x0 + R.ballR; b.vx = Math.abs(b.vx) * R.edgeBounce; }
  if (b.x > FIELD.x1 - R.ballR) { b.x = FIELD.x1 - R.ballR; b.vx = -Math.abs(b.vx) * R.edgeBounce; }
  if (b.y < R.ballR) { b.y = R.ballR; b.vy = Math.abs(b.vy) * R.edgeBounce; }
  const rl = R.ballR + R.lineW / 2;
  for (const L of lv.lines) {
    const ex = L.x2 - L.x1, ey = L.y2 - L.y1;
    const t = Math.max(0, Math.min(1, ((b.x - L.x1) * ex + (b.y - L.y1) * ey) / (ex * ex + ey * ey)));
    const cx = L.x1 + ex * t, cy = L.y1 + ey * t;
    if ((b.x - cx) ** 2 + (b.y - cy) ** 2 < rl * rl) bounceOff(b, cx, cy, rl, wallBounceOf(L));
  }
  const rd = R.ballR + R.dotR;
  for (const D of lv.dots ?? []) {
    if ((b.x - D.x) ** 2 + (b.y - D.y) ** 2 < rd * rd) bounceOff(b, D.x, D.y, rd, wallBounceOf(D));
  }
  const rr = R.ballR + R.pegR;
  for (const p of lv.pegs) {
    if (p.gone || (b.x - p.x) ** 2 + (b.y - p.y) ** 2 >= rr * rr) continue;
    const ivx = b.vx, ivy = b.vy; // velocity at impact, before the bounce
    bounceOff(b, p.x, p.y, rr, R.bounce);
    if (onHit(p, ivx, ivy) === true) return true;
  }
  return false;
}

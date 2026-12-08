// Ball physics: gravity, colour pull/push, walls, peg bounces.
// Pure functions with no Phaser: the aim preview runs the same code, so the preview is exact.
import { R, W } from './rules.js';

// Peg colours: 'n' neutral, 'b' black, 'w' white. Ball colours: 'b' or 'w'.
// Opposite colours pull, same colours push. Neutral and lit pegs exert no force.
export function acceleration(b, pegs) {
  let ax = 0, ay = R.gravity;
  for (const p of pegs) {
    if (p.c === 'n' || p.lit || p.gone) continue;
    const dx = p.x - b.x, dy = p.y - b.y, d2 = dx * dx + dy * dy;
    if (d2 > R.pullRange ** 2) continue;
    const d = Math.sqrt(d2) || 1, same = p.c === b.c;
    const f = Math.min(R.pullK / (d2 + 400), same ? R.pushMax : R.pullMax) * (same ? -1 : 1);
    ax += f * dx / d; ay += f * dy / d;
  }
  return [ax, ay];
}

// Advance ball b by dt seconds. onHit(peg) is called on every contact;
// if it returns true the step stops (the aim preview uses this to stop at the first peg).
export function step(b, pegs, dt, onHit) {
  const [ax, ay] = acceleration(b, pegs);
  b.vx += ax * dt; b.vy += ay * dt;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > R.maxSpeed) { b.vx *= R.maxSpeed / sp; b.vy *= R.maxSpeed / sp; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < R.ballR) { b.x = R.ballR; b.vx = Math.abs(b.vx) * 0.9; }
  if (b.x > W - R.ballR) { b.x = W - R.ballR; b.vx = -Math.abs(b.vx) * 0.9; }
  if (b.y < R.ballR) { b.y = R.ballR; b.vy = Math.abs(b.vy) * 0.9; }
  const rr = R.ballR + R.pegR;
  for (const p of pegs) {
    if (p.gone) continue;
    const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) continue;
    const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d;
    b.x = p.x + nx * rr; b.y = p.y + ny * rr;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + R.bounce) * vn * nx; b.vy -= (1 + R.bounce) * vn * ny; }
    if (onHit(p) === true) return true;
  }
  return false;
}

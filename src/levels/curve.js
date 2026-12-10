// Curved lines: a line may carry a control point (cx, cy), which makes it a quadratic Bezier from (x1, y1) to
// (x2, y2). Without it the line is straight. Pure math, no imports, shared by the game and the level editor.

export const isCurved = (l) => l.cx !== undefined && l.cy !== undefined;

/** The point on the line halfway along the curve (t = 0.5). For a straight line, its centre. */
export function curveMid(l) {
  if (!isCurved(l)) return { x: (l.x1 + l.x2) / 2, y: (l.y1 + l.y2) / 2 };
  return { x: (l.x1 + 2 * l.cx + l.x2) / 4, y: (l.y1 + 2 * l.cy + l.y2) / 4 };
}

/** The control point that makes the curve pass through (mx, my) at t = 0.5. Inverse of curveMid. */
export const controlFor = (l, mx, my) => ({ cx: 2 * mx - (l.x1 + l.x2) / 2, cy: 2 * my - (l.y1 + l.y2) / 2 });

/**
 * The line as straight pieces [[x, y], ...], from start to end. A straight line gives its two ends.
 * `tolerance` is how far (in the line's own units) the pieces may stray from the true curve.
 */
export function flatten(l, tolerance = 1) {
  if (!isCurved(l)) return [[l.x1, l.y1], [l.x2, l.y2]];
  // Chord error of a uniform split of a quadratic into n pieces is |P0 - 2 C + P2| / (4 n^2).
  const bend = Math.hypot(l.x1 - 2 * l.cx + l.x2, l.y1 - 2 * l.cy + l.y2);
  const n = Math.min(64, Math.max(1, Math.ceil(Math.sqrt(bend / (4 * Math.max(tolerance, 1e-6))))));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([u * u * l.x1 + 2 * u * t * l.cx + t * t * l.x2, u * u * l.y1 + 2 * u * t * l.cy + t * t * l.y2]);
  }
  return pts;
}

/** The line as straight segments {x1, y1, x2, y2, type?}, for collision and drawing. */
export function toSegments(l, tolerance = 1) {
  const pts = flatten(l, tolerance), out = [];
  for (let i = 1; i < pts.length; i++) {
    out.push({ x1: pts[i - 1][0], y1: pts[i - 1][1], x2: pts[i][0], y2: pts[i][1], type: l.type, white: l.white });
  }
  return out;
}

/** Distance from (px, py) to the line (to the curve, if it has one). */
export function distanceTo(l, px, py, tolerance = 1) {
  const pts = flatten(l, tolerance);
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
    best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return best;
}

// ---- editing helpers for the level editor. They change the line object they are given. ----

const round2 = (v) => Math.round(v * 100) / 100;
const clampTo = (v, hi) => Math.min(hi, Math.max(0, v));

/** Makes the line straight again. */
export function straighten(l) {
  delete l.cx;
  delete l.cy;
}

/**
 * Bends the line so its curve passes through (mx, my) at the middle. The control point is kept inside the
 * level (width x height). A target within `straightenWithin` units of the straight middle (default 1)
 * straightens the line instead.
 */
export function bendTo(l, mx, my, width, height, straightenWithin = 1) {
  const mid = { x: (l.x1 + l.x2) / 2, y: (l.y1 + l.y2) / 2 };
  if (Math.hypot(mx - mid.x, my - mid.y) < straightenWithin) return straighten(l);
  const c = controlFor(l, mx, my);
  l.cx = round2(clampTo(c.cx, width));
  l.cy = round2(clampTo(c.cy, height));
}

/** Gives a line a starting bend: its middle pushed sideways by a fifth of its length. */
export function addBend(l, width, height) {
  const mx = (l.x1 + l.x2) / 2 - (l.y2 - l.y1) * 0.2, my = (l.y1 + l.y2) / 2 + (l.x2 - l.x1) * 0.2;
  bendTo(l, mx, my, width, height);
}

/** Moves the whole line, control point included, by (dx, dy). */
export function translate(l, dx, dy) {
  l.x1 += dx; l.x2 += dx; l.y1 += dy; l.y2 += dy;
  if (isCurved(l)) { l.cx += dx; l.cy += dy; }
}

/** The (dx, dy) limited so that every point of the line, control point included, stays inside the level. */
export function clampDelta(l, dx, dy, width, height) {
  const xs = [l.x1, l.x2], ys = [l.y1, l.y2];
  if (isCurved(l)) { xs.push(l.cx); ys.push(l.cy); }
  // A point already outside the level may not move further out, but moving back in stays free.
  const range = (vs, size, d) => Math.min(Math.max(0, size - Math.max(...vs)), Math.max(Math.min(0, -Math.min(...vs)), d));
  return { dx: range(xs, width, dx), dy: range(ys, height, dy) };
}

/** Moves one end (1 or 2) to (x, y). The control point follows by half the move, so the bend keeps its shape. */
export function moveEnd(l, end, x, y, width, height) {
  const dx = x - l[`x${end}`], dy = y - l[`y${end}`];
  l[`x${end}`] = x;
  l[`y${end}`] = y;
  if (isCurved(l)) {
    l.cx = round2(clampTo(l.cx + dx / 2, width));
    l.cy = round2(clampTo(l.cy + dy / 2, height));
  }
}

/** Scales every point of the line, control point included (when the level is resized). */
export function scaleLine(l, sx, sy) {
  for (const k of ['x1', 'x2', 'cx']) if (l[k] !== undefined) l[k] = Math.round(l[k] * sx);
  for (const k of ['y1', 'y2', 'cy']) if (l[k] !== undefined) l[k] = Math.round(l[k] * sy);
}

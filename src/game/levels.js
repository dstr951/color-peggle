// Loads every level in src/levels/ (format: docs/level-format.md, owned by the level designer),
// checks it the same way scripts/validate-levels.js does, and scales it into the play area.
// A broken file is skipped with its problems listed, never a crash.
import { AREA, PORTRAIT, H, W, fitWidth } from './rules.js';
import { RULES, pegRule, MAX_PAINT } from '../game-rules.js';

const files = import.meta.glob(['../levels/*.json', '!../levels/level.schema.json'], { eager: true, import: 'default' });
import { checkLevelRules } from '../levels/level-rules.js';
import { toSegments } from '../levels/curve.js';
import { LESSONS } from './lesson.js';

const CURVE_TOLERANCE = 0.75; // px: how far the straight pieces of a curved wall may stray from the true curve

// Same checks as scripts/validate-levels.js: the shape from level.schema.json (written out here, because the
// schema library compiles code at runtime, which the browser page may forbid), then Daniel's shared rule checks.
const num = v => typeof v === 'number' && Number.isFinite(v);
const KEYS = { top: ['$schema', 'width', 'height', 'max_colors', 'mid_flight_color', 'tutorial', 'pegs', 'lines', 'dots'], peg: ['x', 'y', 'type', 'color', 'step'], line: ['x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'type', 'white'], dot: ['x', 'y', 'type'] };
const WALL_TYPES = ['normal', 'bouncy'];
const extra = (o, keys, path, err) => Object.keys(o).forEach(k => { if (!keys.includes(k)) err.push(`${path} must NOT have additional properties '${k}'`); });

export function validate(lv) {
  const err = [];
  if (!lv || typeof lv !== 'object' || Array.isArray(lv)) return ['(root) must be object'];
  extra(lv, KEYS.top, '(root)', err);
  if (!(num(lv.width) && lv.width > 0)) err.push('width must be a number > 0');
  if (!(num(lv.height) && lv.height > 0)) err.push('height must be a number > 0');
  if (!(Number.isInteger(lv.max_colors) && lv.max_colors >= 0)) err.push('max_colors must be an integer >= 0');
  else if (lv.max_colors > MAX_PAINT) err.push(`max_colors ${lv.max_colors} has no bucket asset (highest colour in RULES.paints is ${MAX_PAINT})`);
  if (lv.mid_flight_color !== undefined && typeof lv.mid_flight_color !== 'boolean') err.push('mid_flight_color must be boolean');
  if (lv.tutorial !== undefined && !Object.hasOwn(LESSONS, lv.tutorial)) err.push(`tutorial must be one of ${Object.keys(LESSONS).join(', ')}`);
  if (!Array.isArray(lv.pegs)) err.push('pegs must be array');
  if (!Array.isArray(lv.lines)) err.push('lines must be array');
  if (lv.dots !== undefined && !Array.isArray(lv.dots)) err.push('dots must be array');
  if (err.length) return err;
  lv.pegs.forEach((p, i) => {
    if (!p || typeof p !== 'object') return err.push(`pegs[${i}] must be object`);
    extra(p, KEYS.peg, `pegs[${i}]`, err);
    if (!num(p.x) || !num(p.y)) err.push(`pegs[${i}] needs numeric x and y`);
    if (typeof p.type !== 'string' || !p.type) err.push(`pegs[${i}].type must be a non-empty string`);
    if (!Number.isInteger(p.color) || p.color < 0) err.push(`pegs[${i}].color must be an integer >= 0`);
    if (p.step !== undefined && !(Number.isInteger(p.step) && p.step >= 1)) err.push(`pegs[${i}].step must be an integer >= 1`);
  });
  lv.lines.forEach((l, i) => {
    if (!l || typeof l !== 'object') return err.push(`lines[${i}] must be object`);
    extra(l, KEYS.line, `lines[${i}]`, err);
    if (![l.x1, l.y1, l.x2, l.y2].every(num)) err.push(`lines[${i}] needs numeric x1 y1 x2 y2`);
    if ([l.cx, l.cy].some(v => v !== undefined && !num(v))) err.push(`lines[${i}] needs numeric cx and cy`);
    if (l.type !== undefined && !WALL_TYPES.includes(l.type)) err.push(`lines[${i}].type must be one of ${WALL_TYPES.join(', ')}`);
    if (l.white !== undefined && !['left', 'right'].includes(l.white)) err.push(`lines[${i}].white must be left or right`);
  });
  lv.dots?.forEach((d, i) => {
    if (!d || typeof d !== 'object') return err.push(`dots[${i}] must be object`);
    extra(d, KEYS.dot, `dots[${i}]`, err);
    if (!num(d.x) || !num(d.y)) err.push(`dots[${i}] needs numeric x and y`);
    if (d.type !== undefined && !WALL_TYPES.includes(d.type)) err.push(`dots[${i}].type must be one of ${WALL_TYPES.join(', ')}`);
  });
  if (err.length) return err;
  return checkLevelRules(lv).map(e => `${e.path} ${e.message}`);
}

const title = f => f.replace(/\.json$/, '').replace(/^\d+[-_]?/, '').replace(/[-_]+/g, ' ').trim() || f;

export const LEVELS = [];
export const LEVEL_ERRORS = [];
for (const path of Object.keys(files).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
  const file = path.split('/').pop(), lv = files[path], err = validate(lv);
  if (err.length) { LEVEL_ERRORS.push({ file, err }); console.warn(`Level ${file} skipped:\n  ` + err.join('\n  ')); continue; }
  const s = Math.min(AREA.w / lv.width, AREA.h / lv.height);
  // phone upright: the level sits right under the cannon (the extra height is below it); elsewhere it is centred
  const ox = AREA.x + (AREA.w - lv.width * s) / 2, oy = PORTRAIT ? AREA.y + 20 : AREA.y + (AREA.h - lv.height * s) / 2;
  LEVELS.push({
    file, name: title(file), colors: lv.max_colors, bottom: oy + lv.height * s,
    midFlight: !!lv.mid_flight_color, tutorial: lv.tutorial ?? null,
    pegs: lv.pegs.map(p => ({ x: ox + p.x * s, y: oy + p.y * s, type: p.type, color: p.color, step: p.step ?? 1 })),
    dots: (lv.dots ?? []).map(d => ({ x: ox + d.x * s, y: oy + d.y * s, type: d.type })),
    // a curved line becomes a chain of short straight walls, so drawing and collision treat every wall alike
    lines: lv.lines.flatMap(l => toSegments({ x1: ox + l.x1 * s, y1: oy + l.y1 * s, x2: ox + l.x2 * s, y2: oy + l.y2 * s,
      cx: l.cx === undefined ? undefined : ox + l.cx * s, cy: l.cy === undefined ? undefined : oy + l.cy * s, type: l.type, white: l.white }, CURVE_TOLERANCE)),
  });
}

// Called when a scene starts: widen (or narrow) the board to the window and keep every level in its middle
export function fitScreen(scene) {
  const old = W;
  if (!fitWidth()) return;
  const dx = (W - old) / 2;
  for (const lv of LEVELS) {
    for (const o of [...lv.pegs, ...lv.dots]) o.x += dx;
    for (const L of lv.lines) { L.x1 += dx; L.x2 += dx; }
  }
  scene.scale.setGameSize(W, H);
}

// "TUTORIAL", or "LEVEL n" counting only the other levels
export const levelCount = levels => levels.filter(l => !l.tutorial).length;
export const levelLabel = (levels, i) => (levels[i].tutorial ? 'TUTORIAL' : `LEVEL ${levelCount(levels.slice(0, i + 1))}`);

// The ending screen's totals: best stars and scores over the scored levels (tutorials are not scored)
export const totals = (levels, best) => levels.filter(l => !l.tutorial).reduce((t, l) => ({
  stars: t.stars + (best[l.file]?.stars ?? 0), maxStars: t.maxStars + 3, score: t.score + (best[l.file]?.score ?? 0),
}), { stars: 0, maxStars: 0, score: 0 });

// Fresh runtime copy for one play of a level
// A dead bucket (RULES.neutral.deadBuckets): neutral colour and a type that is not must-clear and gives no
// balls (so "normal" and any type the rules file does not list). It never breaks: it stays and only bounces.
export const isDead = p => RULES.neutral.deadBuckets && !p.color && !pegRule(p.type).mustClear && !(pegRule(p.type).extraBalls > 0);
// Score needed for stars 2 and 3: RULES.stars × the level's base points (every bucket's plain points, no multipliers)
export const starScores = pegs => {
  const base = pegs.reduce((n, p) => n + Math.round(pegRule(p.type).points * (p.color ? 1 : RULES.neutral.pointsMultiplier)), 0);
  return { two: Math.round(base * RULES.stars.two), three: Math.round(base * RULES.stars.three) };
};
// Stars for a finished level: 0 when it was lost, 1 for clearing every bucket, +1 / +1 for the score thresholds
export const starsFor = (won, score, th) => (won ? 1 + (score >= th.two ? 1 : 0) + (score >= th.three ? 1 : 0) : 0);
export const playOf = lv => ({ ...lv, lines: lv.lines.map(L => ({ ...L })), pegs: lv.pegs.map(p => ({ ...p, gone: false, pulse: 0, dead: isDead(p), hp: Math.max(1, pegRule(p.type).hits), cool: 0 })) });

// Best result per level file, kept in localStorage: { [file]: { stars, score } }
const STORE = 'color-peggle.best';
export const loadBest = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
const wonNow = new Set(); // also remembered here, for a browser that does not let us save
export const hasWon = file => wonNow.has(file) || !!loadBest()[file];
export function saveBest(file, stars, score) {
  wonNow.add(file);
  const all = loadBest(), old = all[file] || { stars: 0, score: 0 };
  all[file] = { stars: Math.max(old.stars, stars), score: Math.max(old.score, score) };
  try { localStorage.setItem(STORE, JSON.stringify(all)); } catch { /* storage is optional */ }
}

// Loads every level in src/levels/ (format: docs/level-format.md, owned by the level designer),
// checks it the same way scripts/validate-levels.js does, and scales it into the play area.
// A broken file is skipped with its problems listed, never a crash.
import { AREA } from './rules.js';

const files = import.meta.glob(['../levels/*.json', '!../levels/level.schema.json'], { eager: true, import: 'default' });
const num = v => typeof v === 'number' && Number.isFinite(v);

export function validate(lv) {
  const err = [];
  if (!lv || typeof lv !== 'object') return ['file is not a JSON object'];
  if (!(num(lv.width) && lv.width > 0)) err.push('width must be a number > 0');
  if (!(num(lv.height) && lv.height > 0)) err.push('height must be a number > 0');
  if (!(Number.isInteger(lv.max_colors) && lv.max_colors >= 0)) err.push('max_colors must be a whole number ≥ 0');
  if (!Array.isArray(lv.pegs)) err.push('pegs must be a list');
  if (!Array.isArray(lv.lines)) err.push('lines must be a list');
  if (err.length) return err;
  const inside = (x, y) => x >= 0 && x <= lv.width && y >= 0 && y <= lv.height;
  lv.pegs.forEach((p, i) => {
    if (!p || !num(p.x) || !num(p.y)) return err.push(`pegs[${i}] needs numeric x and y`);
    if (typeof p.type !== 'string' || !p.type) err.push(`pegs[${i}].type must be a non-empty string`);
    if (!Number.isInteger(p.color) || p.color < 0 || p.color > lv.max_colors) err.push(`pegs[${i}].color must be 0..${lv.max_colors}`);
    if (!inside(p.x, p.y)) err.push(`pegs[${i}] (${p.x}, ${p.y}) is outside the level`);
  });
  lv.lines.forEach((l, i) => {
    if (!l || ![l.x1, l.y1, l.x2, l.y2].every(num)) return err.push(`lines[${i}] needs numeric x1 y1 x2 y2`);
    if (!inside(l.x1, l.y1) || !inside(l.x2, l.y2)) err.push(`lines[${i}] is outside the level`);
    if (l.x1 === l.x2 && l.y1 === l.y2) err.push(`lines[${i}] has zero length`);
  });
  return err;
}

const title = f => f.replace(/\.json$/, '').replace(/^\d+[-_]?/, '').replace(/[-_]+/g, ' ').trim() || f;

export const LEVELS = [];
export const LEVEL_ERRORS = [];
for (const path of Object.keys(files).sort()) {
  const file = path.split('/').pop(), lv = files[path], err = validate(lv);
  if (err.length) { LEVEL_ERRORS.push({ file, err }); console.warn(`Level ${file} skipped:\n  ` + err.join('\n  ')); continue; }
  const s = Math.min(AREA.w / lv.width, AREA.h / lv.height);
  const ox = AREA.x + (AREA.w - lv.width * s) / 2, oy = AREA.y + (AREA.h - lv.height * s) / 2;
  LEVELS.push({
    file, name: title(file), colors: lv.max_colors,
    pegs: lv.pegs.map(p => ({ x: ox + p.x * s, y: oy + p.y * s, type: p.type, color: p.color })),
    lines: lv.lines.map(l => ({ x1: ox + l.x1 * s, y1: oy + l.y1 * s, x2: ox + l.x2 * s, y2: oy + l.y2 * s, type: l.type })),
  });
}

// Fresh runtime copy for one play of a level
export const playOf = lv => ({ ...lv, pegs: lv.pegs.map(p => ({ ...p, gone: false, pulse: 0 })) });

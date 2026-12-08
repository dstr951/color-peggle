// Loads every level file in src/levels/ (sorted by file name) and checks it.
// Format: docs/LEVEL-FORMAT.md. A broken file is skipped and its problems are reported, never a crash.
import { R, W, PLAY } from './rules.js';

const files = import.meta.glob('../levels/*.json', { eager: true, import: 'default' });

export function validate(lv) {
  const err = [];
  if (!lv || typeof lv !== 'object') return ['file is not a JSON object'];
  if (typeof lv.name !== 'string' || !lv.name.trim()) err.push('"name" must be a non-empty string');
  if (lv.balls !== undefined && !(Number.isInteger(lv.balls) && lv.balls >= 1 && lv.balls <= 99)) err.push('"balls" must be a whole number 1–99');
  if (lv.stars !== undefined && !(Array.isArray(lv.stars) && lv.stars.length === 2 && lv.stars.every(Number.isFinite) && lv.stars[0] <= lv.stars[1]))
    err.push('"stars" must be [score for 2 stars, score for 3 stars], smallest first');
  if (!Array.isArray(lv.pegs) || !lv.pegs.length) return [...err, '"pegs" must be a non-empty list'];
  lv.pegs.forEach((p, i) => {
    const at = `peg ${i + 1}`;
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) { err.push(`${at}: needs numeric x and y`); return; }
    if (!['n', 'b', 'w'].includes(p.c)) err.push(`${at}: "c" must be "n", "b" or "w"`);
    if (p.x < R.pegR || p.x > W - R.pegR) err.push(`${at}: x=${p.x} is outside ${R.pegR}–${W - R.pegR}`);
    if (p.y < PLAY.top || p.y > PLAY.bottom) err.push(`${at}: y=${p.y} is outside ${PLAY.top}–${PLAY.bottom}`);
  });
  if (err.length) return err;
  const min = 2 * R.pegR + 2;
  for (let i = 0; i < lv.pegs.length; i++) for (let j = i + 1; j < lv.pegs.length; j++) {
    const a = lv.pegs[i], b = lv.pegs[j];
    if (Math.hypot(a.x - b.x, a.y - b.y) < min) err.push(`pegs ${i + 1} and ${j + 1} overlap (closer than ${min}px)`);
  }
  if (!lv.pegs.some(p => p.c !== 'n')) err.push('needs at least one black ("b") or white ("w") peg');
  return err;
}

export const LEVELS = [];
export const LEVEL_ERRORS = [];
for (const path of Object.keys(files).sort()) {
  const file = path.split('/').pop(), lv = files[path], err = validate(lv);
  if (err.length) { LEVEL_ERRORS.push({ file, err }); console.warn(`Level ${file} skipped:\n  ` + err.join('\n  ')); }
  else LEVELS.push({ file, name: lv.name, balls: lv.balls ?? R.balls, stars: lv.stars ?? R.stars, pegs: lv.pegs.map(p => ({ x: p.x, y: p.y, c: p.c })) });
}

// Fresh runtime pegs for one play of a level
export const pegsOf = lv => lv.pegs.map(p => ({ ...p, lit: false, gone: false, a: 1, fadeAt: 0 }));

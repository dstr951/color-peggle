// Describes the difference between two versions of a level in one short line, for the
// History panel. Works from the data alone, so any edit gets a label without the code that
// made it having to name it.

const NOUN = { pegs: 'peg', lines: 'line' };
const POSITION = { pegs: ['x', 'y'], lines: ['x1', 'y1', 'x2', 'y2'] };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const show = (v) => (typeof v === 'string' ? `“${v}”` : String(v));
const plural = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** "x 3 → 5", "set name to “a”" or "removed name". */
function fieldChange(name, from, to) {
  if (to === undefined) return `removed ${name}`;
  if (from === undefined) return `set ${name} to ${show(to)}`;
  return `${name} ${show(from)} → ${show(to)}`;
}

function where(kind, o) {
  return kind === 'pegs' ? `(${o.x}, ${o.y})` : `(${o.x1}, ${o.y1}) → (${o.x2}, ${o.y2})`;
}

function objectChange(kind, index, a, b) {
  const name = `${NOUN[kind]} #${index}`;
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !same(a[k], b[k]));
  if (keys.every((k) => POSITION[kind].includes(k))) return `Moved ${name} to ${where(kind, b)}`;
  return `${name[0].toUpperCase()}${name.slice(1)}: ${keys.map((k) => fieldChange(k, a[k], b[k])).join(', ')}`;
}

function listChange(kind, a = [], b = []) {
  const noun = NOUN[kind];
  const first = a.findIndex((o, i) => !same(o, b[i]));
  const at = first === -1 ? Math.min(a.length, b.length) : first;
  if (b.length > a.length) {
    const n = b.length - a.length;
    return n === 1 ? `Added ${noun} #${at} at ${where(kind, b[at])}` : `Added ${plural(n, noun)}`;
  }
  if (b.length < a.length) {
    const n = a.length - b.length;
    return n === 1 ? `Deleted ${noun} #${at}` : `Deleted ${plural(n, noun)}`;
  }
  const changed = a.map((o, i) => i).filter((i) => !same(a[i], b[i]));
  if (changed.length === 1) return objectChange(kind, changed[0], a[changed[0]], b[changed[0]]);
  if (changed.length > 1) return `Changed ${plural(changed.length, noun)}`;
  return null;
}

/** One line describing how level `a` became level `b`. */
export function describeChange(a, b) {
  // Resizing scales every position too, so the size is the whole story.
  if (a.width !== b.width || a.height !== b.height) return `Resized level to ${b.width} × ${b.height}`;

  const parts = [];
  const top = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !(k in NOUN));
  for (const k of top) if (!same(a[k], b[k])) parts.push(`Level ${fieldChange(k, a[k], b[k])}`);
  for (const kind of Object.keys(NOUN)) {
    const text = listChange(kind, a[kind], b[kind]);
    if (text) parts.push(text);
  }
  return parts.join('; ') || 'Changed level';
}

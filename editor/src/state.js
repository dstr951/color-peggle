// Editor state: the level being edited, selection, tool, undo/redo and autosave.
// Mutate the level only through change() / record(), so undo and autosave stay in sync.

import { describeChange } from './changelog.js';
import { schemaErrors, validate } from './io.js';

const STORAGE_KEY = 'color-peggle-editor';
const MAX_UNDO = 200;

export const newLevelData = () => ({ width: 1600, height: 900, max_colors: 3, pegs: [], lines: [] });

export const state = {
  level: newLevelData(),
  fileName: 'level.json',
  selection: null, // { kind: 'pegs' | 'lines', index }
  tool: 'select', // 'select' | 'peg' | 'line'
  newPeg: { type: 'normal', color: 1 }, // used by the Peg tool
  grid: { show: true, snap: false, size: 25 },
  cursor: null, // { x, y } in level units, or null when the pointer is off the canvas
  pendingLine: null, // start point while drawing a line
  errors: [], // validate() result for the current level
};

// History: every version of the level, oldest first, and the one being shown. Undo and redo
// move `position`; a new edit drops the versions after it. Each entry is
// { json, label, time }, where label describes the edit that produced it.
let history = [];
let position = 0;
let version = 0; // bumped on every history change, so views can tell when to redraw
const listeners = new Set();

export const subscribe = (fn) => listeners.add(fn);

/** Revalidates and notifies listeners. Call after any state change. */
export function emit() {
  state.errors = validate(state.level);
  for (const fn of listeners) fn();
}

export const snapshot = () => JSON.stringify(state.level);
export const canUndo = () => position > 0;
export const canRedo = () => position < history.length - 1;

/** The change log, oldest first, the index of the version being shown, and a change counter. */
export const getHistory = () => ({ entries: history, position, version });

/** Starts a new history whose only entry is the current level. */
function resetHistory(label) {
  history = [{ json: snapshot(), label, time: Date.now() }];
  position = 0;
  version++;
}
resetHistory('New level');

/**
 * Records an undo step from a snapshot taken before the level was changed.
 * `label` describes the edit; without one it is worked out from the difference.
 */
export function record(before, label) {
  const after = snapshot();
  if (before !== after) {
    label ??= describeChange(JSON.parse(before), state.level);
    history.splice(position + 1);
    history.push({ json: after, label, time: Date.now() });
    if (history.length > MAX_UNDO + 1) history.shift();
    position = history.length - 1;
    version++;
    save();
  }
  emit();
}

/** Applies fn(level) as one undoable step. */
export function change(fn, label) {
  const before = snapshot();
  fn(state.level);
  record(before, label);
}

/** Shows the version at `index` in the history (undo / redo by any number of steps). */
export function goTo(index) {
  if (index < 0 || index >= history.length || index === position) return;
  position = index;
  version++;
  state.level = JSON.parse(history[index].json);
  const s = state.selection;
  if (s && !state.level[s.kind][s.index]) state.selection = null;
  state.pendingLine = null;
  save();
  emit();
}

export const undo = () => goTo(position - 1);
export const redo = () => goTo(position + 1);

export function select(selection) {
  state.selection = selection;
  emit();
}

export function setTool(tool) {
  state.tool = tool;
  state.pendingLine = null;
  emit();
}

/** Replaces the whole level (New / Open). Undoable. */
export function replaceLevel(level, fileName, label) {
  const before = snapshot();
  state.level = level;
  state.fileName = fileName;
  state.selection = null;
  state.pendingLine = null;
  record(before, label);
  save();
}

export function deleteSelected() {
  const s = state.selection;
  if (!s) return;
  state.selection = null;
  change((level) => level[s.kind].splice(s.index, 1));
}

/** Changes the level size and scales every position by the same factors. */
export function resizeLevel(width, height) {
  change((level) => {
    const sx = width / level.width;
    const sy = height / level.height;
    level.width = width;
    level.height = height;
    for (const p of level.pegs) {
      p.x = Math.round(p.x * sx);
      p.y = Math.round(p.y * sy);
    }
    for (const l of level.lines) {
      l.x1 = Math.round(l.x1 * sx);
      l.y1 = Math.round(l.y1 * sy);
      l.x2 = Math.round(l.x2 * sx);
      l.y2 = Math.round(l.y2 * sy);
    }
  });
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Limits a move (dx, dy) of a whole line so both ends stay inside the level. */
export function clampLineDelta(line, dx, dy, width, height) {
  return {
    dx: clamp(dx, Math.max(-line.x1, -line.x2), Math.min(width - line.x1, width - line.x2)),
    dy: clamp(dy, Math.max(-line.y1, -line.y2), Math.min(height - line.y1, height - line.y2)),
  };
}

/** Moves the selected object by (dx, dy), keeping it inside the level. */
export function nudgeSelected(dx, dy) {
  const s = state.selection;
  if (!s) return;
  change((level) => {
    const o = level[s.kind][s.index];
    if (s.kind === 'pegs') {
      o.x = clamp(o.x + dx, 0, level.width);
      o.y = clamp(o.y + dy, 0, level.height);
    } else {
      const d = clampLineDelta(o, dx, dy, level.width, level.height);
      o.x1 += d.dx;
      o.x2 += d.dx;
      o.y1 += d.dy;
      o.y2 += d.dy;
    }
  });
}

// ---- autosave -------------------------------------------------------------

export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ level: state.level, fileName: state.fileName }));
  } catch {
    // Storage full or blocked: autosave is a convenience, editing still works.
  }
}

/** Restores the last session if it is still a schema-valid level. */
export function loadAutosave() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (data && schemaErrors(data.level).length === 0) {
      state.level = data.level;
      state.fileName = data.fileName || 'level.json';
      resetHistory('Restored last session');
    }
  } catch {
    // Ignore a corrupt autosave and start with a new level.
  }
}

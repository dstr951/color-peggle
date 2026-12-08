import './style.css';
import { download, formatLevel, parseLevelText } from './io.js';
import { createHistoryPanel } from './history.js';
import { createLevelPanel, createPropertiesPanel } from './properties.js';
import {
  canRedo,
  canUndo,
  deleteSelected,
  emit,
  loadAutosave,
  newLevelData,
  nudgeSelected,
  redo,
  replaceLevel,
  select,
  setTool,
  state,
  subscribe,
  undo,
} from './state.js';
import { attachTools } from './tools.js';
import { createView } from './view.js';

const $ = (id) => document.getElementById(id);

const canvas = $('canvas');
const view = createView(canvas);
attachTools(canvas, view);
const levelPanel = createLevelPanel($('level-panel'));
const propsPanel = createPropertiesPanel($('props-panel'));
const historyPanel = createHistoryPanel($('history-panel'));

// ---- Toolbar -----------------------------------------------------------------

const toolButtons = [...document.querySelectorAll('[data-tool]')];
for (const b of toolButtons) b.addEventListener('click', () => setTool(b.dataset.tool));
$('delete').addEventListener('click', deleteSelected);
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', redo);

$('grid-show').addEventListener('change', (e) => {
  state.grid.show = e.target.checked;
  emit();
});
$('grid-snap').addEventListener('change', (e) => {
  state.grid.snap = e.target.checked;
  emit();
});
$('grid-size').addEventListener('change', (e) => {
  const n = Math.round(Number(e.target.value));
  if (n >= 1) state.grid.size = n;
  emit();
});

$('new').addEventListener('click', () => replaceLevel(newLevelData(), 'level.json', 'New level'));

const fileInput = $('file-input');
$('open').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  if (!file) return;
  const result = parseLevelText(await file.text());
  if (result.errors) {
    const shown = result.errors.slice(0, 15);
    const more = result.errors.length > shown.length ? `\n…and ${result.errors.length - shown.length} more` : '';
    alert(`Can't open ${file.name}: it doesn't match the level schema.\n\n${shown.join('\n')}${more}`);
    return;
  }
  replaceLevel(result.level, file.name, `Opened ${file.name}`);
});

function exportLevel() {
  const n = state.errors.length;
  if (n && !confirm(`This level has ${n} validation error${n === 1 ? '' : 's'}. Export anyway?`)) return;
  download(formatLevel(state.level), state.fileName);
}
$('export').addEventListener('click', exportLevel);

// ---- Keyboard ----------------------------------------------------------------

window.addEventListener('keydown', (e) => {
  const t = e.target;
  const typing =
    (t.tagName === 'INPUT' && t.type !== 'checkbox') || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA';
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();

  if (mod && key === 's') {
    e.preventDefault();
    exportLevel();
    return;
  }
  if (typing) return; // let inputs keep their own undo, arrows, etc.
  if (mod && key === 'z') {
    e.preventDefault();
    if (e.shiftKey) redo();
    else undo();
    return;
  }
  if (mod && key === 'y') {
    e.preventDefault();
    redo();
    return;
  }
  if (mod || e.altKey) return;

  const step = e.shiftKey ? 10 : 1;
  const actions = {
    v: () => setTool('select'),
    p: () => setTool('peg'),
    l: () => setTool('line'),
    delete: deleteSelected,
    backspace: deleteSelected,
    escape: () => {
      if (state.pendingLine) {
        state.pendingLine = null;
        emit();
      } else select(null);
    },
    arrowleft: () => nudgeSelected(-step, 0),
    arrowright: () => nudgeSelected(step, 0),
    arrowup: () => nudgeSelected(0, -step),
    arrowdown: () => nudgeSelected(0, step),
  };
  if (actions[key]) {
    e.preventDefault();
    actions[key]();
  }
});

// ---- Rendering ---------------------------------------------------------------

const TOOL_HINTS = {
  select: 'Click to select, drag to move. Drag a line’s square handles to move its ends. Arrows nudge (Shift = 10).',
  peg: 'Click inside the level to add a peg. Type and color come from “New pegs”.',
  line: 'Click the start point, then the end point. Esc cancels.',
};

let errorsKey = null;
function renderErrors() {
  const key = JSON.stringify(state.errors);
  if (key === errorsKey) return;
  errorsKey = key;
  $('errors').replaceChildren(
    ...state.errors.map((err) => {
      const li = document.createElement('li');
      li.textContent = `${err.path} ${err.message}`;
      if (err.target) {
        li.className = 'clickable';
        li.title = 'Select this object';
        li.addEventListener('click', () => {
          setTool('select');
          select({ ...err.target });
        });
      }
      return li;
    }),
  );
}

function renderStatus() {
  const { level, cursor, errors } = state;
  const parts = [
    cursor ? `x ${cursor.x}, y ${cursor.y}` : 'x –, y –',
    `${level.width} × ${level.height}`,
    `${level.pegs.length} pegs, ${level.lines.length} lines`,
  ];
  const status = $('status');
  status.replaceChildren(
    ...parts.map((p) => Object.assign(document.createElement('span'), { textContent: p })),
    Object.assign(document.createElement('span'), {
      className: errors.length ? 'bad' : 'ok',
      textContent: errors.length ? `${errors.length} error${errors.length === 1 ? '' : 's'}` : 'valid',
    }),
    Object.assign(document.createElement('span'), { textContent: TOOL_HINTS[state.tool] }),
  );
}

function renderToolbar() {
  for (const b of toolButtons) b.classList.toggle('active', b.dataset.tool === state.tool);
  $('delete').disabled = !state.selection;
  $('undo').disabled = !canUndo();
  $('redo').disabled = !canRedo();
  $('grid-show').checked = state.grid.show;
  $('grid-snap').checked = state.grid.snap;
  if (document.activeElement !== $('grid-size')) $('grid-size').value = state.grid.size;
}

let frame = 0;
function render() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    view.draw(state);
    levelPanel.update();
    propsPanel.update();
    historyPanel.update();
    renderErrors();
    renderStatus();
    renderToolbar();
  });
}

subscribe(render);
new ResizeObserver(render).observe(canvas);

loadAutosave();
emit();

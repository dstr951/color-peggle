// Side panels. Fields are generated from level.schema.json, so a property added to the
// schema shows up here without code changes. The only special case is `color`, whose
// upper bound (max_colors) lives in the level rather than in the schema.

import { fieldsOf, objectDef, resolve, schema } from './io.js';
import { change, deleteSelected, emit, resizeLevel, save, state } from './state.js';
import { colorFor } from './view.js';
import { addBend, isCurved, straighten } from '../../src/levels/curve.js';

let uid = 0;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

/** Reads an input's value as the field's type. Returns undefined if it isn't valid. */
function parseValue(field, raw) {
  if (field.type === 'number' || field.type === 'integer') {
    if (raw.trim() === '') return undefined;
    let n = Number(raw);
    if (!Number.isFinite(n)) return undefined;
    if (field.type === 'integer') n = Math.round(n);
    if (field.minimum !== undefined && n < field.minimum) return undefined;
    if (field.exclusiveMinimum !== undefined && n <= field.exclusiveMinimum) return undefined;
    return n;
  }
  const s = raw.trim();
  if (field.minLength !== undefined && s.length < field.minLength) return undefined;
  return s;
}

const defaultValue = (field) =>
  field.examples?.[0] ?? (field.type === 'number' || field.type === 'integer' ? field.minimum ?? 0 : '');

/**
 * One labelled input for one schema field.
 * access: { get() → value | undefined, set(value), remove?(), maxColors?() }
 * Returns { row, refresh } — call refresh() whenever the state may have changed.
 */
function createField(field, access, { label = field.name, alwaysRequired = false } = {}) {
  const id = `f${++uid}`;
  // a list of choices needs no "include" box: left out means the first choice
  const optional = !field.required && !alwaysRequired && field.default === undefined;
  const isColor = field.name === 'color' && field.type === 'integer';
  const row = el('div', { class: 'field' });
  row.append(el('label', { htmlFor: id, title: field.description ?? '' }, label));

  let input;
  let swatch = null;
  if (isColor) {
    input = el('select', { id });
    swatch = el('span', { class: 'swatch' });
  } else if (field.type === 'boolean') {
    input = el('input', { id, type: 'checkbox' }); // unchecked = the property is left out
  } else if (field.enum) {
    input = el('select', { id }, ...field.enum.map((v) => el('option', { value: v }, v)));
  } else if (field.type === 'number' || field.type === 'integer') {
    input = el('input', { id, type: 'number', step: field.type === 'integer' ? '1' : 'any' });
    if (field.minimum !== undefined) input.min = field.minimum;
  } else {
    input = el('input', { id, type: 'text' });
    if (field.examples?.length) {
      const list = el('datalist', { id: `${id}-list` }, ...field.examples.map((v) => el('option', { value: v })));
      input.setAttribute('list', list.id);
      row.append(list);
    }
  }

  let include = null;
  if (optional && field.type !== 'boolean') {
    include = el('input', { type: 'checkbox', title: `Include ${field.name} (optional)` });
    include.addEventListener('change', () => (include.checked ? access.set(defaultValue(field)) : access.remove()));
  }

  const control = el('div', { class: 'control' });
  if (include) control.append(include);
  control.append(input);
  if (swatch) control.append(swatch);
  row.append(control);

  input.addEventListener('change', () => {
    if (field.type === 'boolean') return input.checked || !access.remove ? access.set(input.checked) : access.remove();
    const value = parseValue(field, input.value);
    if (value === undefined) refresh(true);
    else access.set(value);
  });

  let optionsKey = '';
  function refresh(force = false) {
    const value = access.get();
    const present = value !== undefined;
    if (include) {
      include.checked = present;
      input.disabled = !present;
    }
    if (isColor) {
      const max = access.maxColors();
      const key = `${max}:${value > max ? value : ''}`;
      if (key !== optionsKey) {
        optionsKey = key;
        const ids = Array.from({ length: max + 1 }, (_, i) => i);
        if (value > max) ids.push(value);
        input.replaceChildren(
          ...ids.map((i) =>
            el('option', { value: String(i) }, i === 0 ? '0 (neutral)' : i > max ? `${i} (over max_colors)` : String(i)),
          ),
        );
      }
      swatch.style.background = present ? colorFor(value) : 'transparent';
    }
    if (field.type === 'boolean') input.checked = value === true;
    else if (force || document.activeElement !== input) input.value = present ? String(value) : field.enum?.[0] ?? '';
  }

  return { row, refresh };
}

// ---- Level panel ------------------------------------------------------------

const PRESETS = [
  { id: '16:9', width: 1600, height: 900 },
  { id: '4:3', width: 1000, height: 750 },
  { id: '3:4', width: 750, height: 1000 },
  { id: '9:16', width: 900, height: 1600 },
];

export function createLevelPanel(container) {
  const fields = [];

  // File name used by Export
  const fileInput = el('input', { type: 'text', id: 'file-name', spellcheck: false });
  fileInput.addEventListener('change', () => {
    state.fileName = fileInput.value.trim() || 'level.json';
    save();
    emit();
  });

  // Screen ratio presets
  let customMode = false;
  const presetSelect = el(
    'select',
    { id: 'ratio' },
    ...PRESETS.map((p) => el('option', { value: p.id }, `${p.id}  (${p.width} × ${p.height})`)),
    el('option', { value: 'custom' }, 'Custom'),
  );
  presetSelect.addEventListener('change', () => {
    const preset = PRESETS.find((p) => p.id === presetSelect.value);
    customMode = !preset;
    if (preset) resizeLevel(preset.width, preset.height);
    else emit();
  });

  container.append(
    el('h2', {}, 'Level'),
    el('div', { class: 'field' }, el('label', { htmlFor: 'file-name' }, 'file name'), fileInput),
    el('div', { class: 'field' }, el('label', { htmlFor: 'ratio' }, 'screen ratio'), presetSelect),
  );

  // Top-level scalar properties from the schema (width, height, max_colors, ...)
  const required = schema.required ?? [];
  for (const [name, prop] of Object.entries(schema.properties)) {
    const field = { ...resolve(prop), name, required: required.includes(name) };
    if (name === '$schema' || field.type === 'array') continue;
    const f = createField(field, {
      get: () => state.level[name],
      set: (v) => {
        if (name === 'width' || name === 'height') {
          customMode = true;
          const size = { width: state.level.width, height: state.level.height, [name]: v };
          resizeLevel(size.width, size.height);
        } else {
          change((level) => (level[name] = v));
        }
      },
      remove: () => change((level) => delete level[name]),
    });
    fields.push(f);
    container.append(f.row);
  }
  container.append(
    el('p', { class: 'hint' }, 'Changing the size scales every position, so the layout keeps its shape.'),
  );

  // Settings for new pegs, built from the peg definition in the schema
  container.append(el('h2', {}, 'New pegs'));
  for (const field of fieldsOf(objectDef('pegs')).filter((f) => f.name === 'type' || f.name === 'color')) {
    const f = createField(
      field,
      {
        get: () => (field.name === 'color' ? Math.min(state.newPeg.color, state.level.max_colors) : state.newPeg.type),
        set: (v) => {
          state.newPeg[field.name] = v;
          emit();
        },
        maxColors: () => state.level.max_colors,
      },
      { alwaysRequired: true },
    );
    fields.push(f);
    container.append(f.row);
  }

  function update() {
    if (document.activeElement !== fileInput) fileInput.value = state.fileName;
    const match = PRESETS.find((p) => p.width === state.level.width && p.height === state.level.height);
    presetSelect.value = customMode || !match ? 'custom' : match.id;
    for (const f of fields) f.refresh();
  }

  return { update };
}

// ---- Properties panel (selected object) --------------------------------------

export function createPropertiesPanel(container) {
  let key = null;
  let fields = [];
  let errorList = null;
  let bendButton = null;

  function build(sel) {
    container.replaceChildren();
    fields = [];
    errorList = null;
    bendButton = null;
    if (!sel) {
      container.append(
        el('h2', {}, 'Properties'),
        el('p', { class: 'hint' }, 'Nothing selected. Use Select (V) and click a peg, line or dot.'),
      );
      return;
    }
    const name = { pegs: 'Peg', lines: 'Line', dots: 'Dot' }[sel.kind];
    container.append(el('h2', {}, `${name} #${sel.index}`));
    const obj = () => state.level[sel.kind][sel.index];
    for (const field of fieldsOf(objectDef(sel.kind))) {
      const f = createField(field, {
        get: () => obj()?.[field.name],
        set: (v) => change(() => (obj()[field.name] = v)),
        remove: () => change(() => delete obj()[field.name]),
        maxColors: () => state.level.max_colors,
      });
      fields.push(f);
      container.append(f.row);
    }
    errorList = el('ul', { class: 'object-errors' });
    if (sel.kind === 'lines') {
      bendButton = el('button', {
        type: 'button',
        onclick: () => {
          const { width, height } = state.level;
          change(() => (isCurved(obj()) ? straighten(obj()) : addBend(obj(), width, height)));
        },
      });
      container.append(
        bendButton,
        el('p', { class: 'hint' }, 'Drag the round handle in the middle of a selected line to bend it. Drag it back to the middle to straighten.'),
      );
    }
    container.append(
      errorList,
      el('button', { type: 'button', class: 'danger', onclick: deleteSelected }, `Delete ${name.toLowerCase()}`),
    );
  }

  function update() {
    const sel = state.selection;
    const valid = sel && state.level[sel.kind]?.[sel.index];
    const k = valid ? `${sel.kind}:${sel.index}` : '';
    if (k !== key) {
      key = k;
      build(valid ? sel : null);
    }
    for (const f of fields) f.refresh();
    if (bendButton) bendButton.textContent = isCurved(state.level.lines[sel.index]) ? 'Straighten line' : 'Bend line';
    if (errorList) {
      const mine = state.errors.filter((e) => e.target?.kind === sel.kind && e.target.index === sel.index);
      const text = mine.map((e) => `${e.path} ${e.message}`);
      if (errorList.dataset.text !== text.join('\n')) {
        errorList.dataset.text = text.join('\n');
        errorList.replaceChildren(...text.map((t) => el('li', {}, t)));
      }
    }
  }

  return { update };
}

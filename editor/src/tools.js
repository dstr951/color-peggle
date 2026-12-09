// Pointer behaviour of the Select, Peg, Line and Dot tools.

import { change, clamp, emit, record, select, snapshot, state } from './state.js';
import { bendTo, clampDelta, curveMid, moveEnd, translate } from '../../src/levels/curve.js';

/** Puts a line back to how it was when the drag began, curve included. */
function resetTo(obj, orig) {
  delete obj.cx;
  delete obj.cy;
  Object.assign(obj, orig);
}

export function attachTools(canvas, view) {
  let drag = null; // { hit, before, start, orig } while dragging with the Select tool

  const localPoint = (e) => {
    const r = canvas.getBoundingClientRect();
    return { px: e.clientX - r.left, py: e.clientY - r.top };
  };

  /** Rounds to the grid when snapping is on, else to whole units. */
  const snapValue = (v) => (state.grid.snap ? Math.round(v / state.grid.size) * state.grid.size : Math.round(v));
  const snapPoint = (p) => ({
    x: clamp(snapValue(p.x), 0, state.level.width),
    y: clamp(snapValue(p.y), 0, state.level.height),
  });
  const inside = (p) => p.x >= 0 && p.y >= 0 && p.x <= state.level.width && p.y <= state.level.height;

  /** Cursor position shown in the status bar and used by the tools (snapped, in level units). */
  const cursorOf = (raw) => (inside(raw) ? snapPoint(raw) : { x: Math.round(raw.x), y: Math.round(raw.y) });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const { px, py } = localPoint(e);
    const raw = view.toLevel(px, py);
    const { level } = state;

    if (state.tool === 'peg') {
      if (!inside(raw)) return;
      const p = snapPoint(raw);
      state.selection = { kind: 'pegs', index: level.pegs.length };
      const color = Math.min(state.newPeg.color, level.max_colors);
      change((l) => l.pegs.push({ x: p.x, y: p.y, type: state.newPeg.type, color }));
      return;
    }

    if (state.tool === 'dot') {
      if (!inside(raw)) return;
      const p = snapPoint(raw);
      state.selection = { kind: 'dots', index: level.dots?.length ?? 0 };
      change((l) => (l.dots ??= []).push({ x: p.x, y: p.y }));
      return;
    }

    if (state.tool === 'line') {
      if (!inside(raw)) return;
      const p = snapPoint(raw);
      const a = state.pendingLine;
      if (!a) {
        state.pendingLine = p;
        emit();
      } else if (a.x !== p.x || a.y !== p.y) {
        state.pendingLine = null;
        state.selection = { kind: 'lines', index: level.lines.length };
        change((l) => l.lines.push({ x1: a.x, y1: a.y, x2: p.x, y2: p.y }));
      }
      return;
    }

    // Select tool
    const hit = view.hitTest(level, state.selection, px, py);
    if (!hit) {
      select(null);
      return;
    }
    state.selection = { kind: hit.kind, index: hit.index };
    drag = { hit, before: snapshot(), start: raw, orig: { ...level[hit.kind][hit.index] } };
    canvas.setPointerCapture(e.pointerId);
    emit();
  });

  canvas.addEventListener('pointermove', (e) => {
    const { px, py } = localPoint(e);
    const raw = view.toLevel(px, py);
    state.cursor = cursorOf(raw);

    if (drag) {
      const { hit, orig, start } = drag;
      const { level } = state;
      const obj = level[hit.kind][hit.index];
      const dx = raw.x - start.x;
      const dy = raw.y - start.y;
      if (hit.kind !== 'lines') {
        Object.assign(obj, snapPoint({ x: orig.x + dx, y: orig.y + dy }));
      } else if (hit.handle === 'bend') {
        // The middle handle sits on the curve itself: drag it to where the curve should pass.
        const m = curveMid(orig);
        const p = snapPoint({ x: m.x + dx, y: m.y + dy });
        resetTo(obj, orig);
        // with snapping on, the grid may have no point near the chord's middle, so allow most of a cell
        bendTo(obj, p.x, p.y, level.width, level.height, state.grid.snap ? state.grid.size * 0.75 : 1);
      } else if (hit.handle) {
        const p = snapPoint({ x: orig[`x${hit.handle}`] + dx, y: orig[`y${hit.handle}`] + dy });
        resetTo(obj, orig);
        moveEnd(obj, hit.handle, p.x, p.y, level.width, level.height);
      } else {
        // Move the whole line: snap its start point, then keep every point inside.
        const d = clampDelta(
          orig,
          snapValue(orig.x1 + dx) - orig.x1,
          snapValue(orig.y1 + dy) - orig.y1,
          level.width,
          level.height,
        );
        resetTo(obj, orig);
        translate(obj, d.dx, d.dy);
      }
    } else if (state.tool === 'select') {
      canvas.style.cursor = view.hitTest(state.level, state.selection, px, py) ? 'move' : 'default';
    } else {
      canvas.style.cursor = 'crosshair';
    }
    emit();
  });

  const endDrag = () => {
    if (!drag) return;
    const { before } = drag;
    drag = null;
    record(before); // the whole drag is one undo step
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('pointerleave', () => {
    if (drag) return;
    state.cursor = null;
    emit();
  });
}

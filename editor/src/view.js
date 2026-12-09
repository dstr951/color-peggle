// Canvas drawing and hit testing. The level is fitted into the canvas with the same
// uniform scale the game uses: s = min(canvasW / width, canvasH / height), centered.

import { curveMid, distanceTo, isCurved } from '../../src/levels/curve.js';

const PAD = 24; // screen pixels around the level
const HANDLE = 6; // half size of a line endpoint handle
const LINE_HIT = 7; // how close (px) a click must be to a line
const COLORS = {
  levelBg: '#1d1d1d',
  levelBorder: '#555',
  grid: 'rgba(255, 255, 255, 0.07)',
  line: '#d0d0d0',
  bouncy: '#ff6fc0',
  selected: '#4fc3f7',
  error: '#ff5252',
  text: '#111',
};

/** Editor-only palette for color IDs. The game maps IDs to its own colors. */
export function colorFor(id) {
  if (!(id > 0)) return '#9e9e9e'; // 0 = neutral
  return `hsl(${((id - 1) * 137.508) % 360}, 75%, 60%)`;
}

export function createView(canvas) {
  const ctx = canvas.getContext('2d');
  const t = { s: 1, ox: 0, oy: 0 };

  function fit(level) {
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    t.s = Math.max(0.0001, Math.min((cw - 2 * PAD) / level.width, (ch - 2 * PAD) / level.height));
    t.ox = (cw - level.width * t.s) / 2;
    t.oy = (ch - level.height * t.s) / 2;
  }

  const toLevel = (px, py) => ({ x: (px - t.ox) / t.s, y: (py - t.oy) / t.s });
  const sx = (x) => t.ox + x * t.s;
  const sy = (y) => t.oy + y * t.s;

  /** Peg radius in screen px. Only for display: the game decides the real size. */
  const pegRadius = (level) => Math.max(4, (Math.min(level.width, level.height) / 90) * t.s);

  /** Dot radius in screen px. Only for display, like pegRadius. */
  const dotRadius = (level) => Math.max(3, pegRadius(level) * 0.6);

  /** Returns { kind, index, handle? } for what is under screen point (px, py), or null. */
  function hitTest(level, selection, px, py) {
    if (selection?.kind === 'lines') {
      const l = level.lines[selection.index];
      if (l) {
        // the nearest handle wins, so the middle one stays reachable on a short line
        const m = curveMid(l);
        const handles = [
          { handle: 1, x: l.x1, y: l.y1 },
          { handle: 2, x: l.x2, y: l.y2 },
          { handle: 'bend', x: m.x, y: m.y },
        ].map((h) => ({ ...h, d: Math.hypot(px - sx(h.x), py - sy(h.y)) }));
        const near = handles.filter((h) => h.d <= HANDLE + 3).sort((a, b) => a.d - b.d)[0];
        if (near) return { kind: 'lines', index: selection.index, handle: near.handle };
      }
    }
    const r = pegRadius(level) + 3;
    let best = null;
    level.pegs.forEach((p, index) => {
      const d = Math.hypot(px - sx(p.x), py - sy(p.y));
      if (d <= r && (!best || d < best.d)) best = { kind: 'pegs', index, d };
    });
    (level.dots ?? []).forEach((p, index) => {
      const d = Math.hypot(px - sx(p.x), py - sy(p.y));
      if (d <= dotRadius(level) + 3 && (!best || d < best.d)) best = { kind: 'dots', index, d };
    });
    if (!best) {
      const at = toLevel(px, py);
      level.lines.forEach((l, index) => {
        // distance in screen px: measure in level units, then scale
        const d = distanceTo(l, at.x, at.y, 0.5 / t.s) * t.s;
        if (d <= LINE_HIT && (!best || d < best.d)) best = { kind: 'lines', index, d };
      });
    }
    return best && { kind: best.kind, index: best.index };
  }

  function draw(state) {
    const { level, selection, grid } = state;
    fit(level);
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

    const x0 = sx(0);
    const y0 = sy(0);
    const w = level.width * t.s;
    const h = level.height * t.s;
    ctx.fillStyle = COLORS.levelBg;
    ctx.fillRect(x0, y0, w, h);

    if (grid.show && grid.size > 0 && grid.size * t.s >= 4) {
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = grid.size; gx < level.width; gx += grid.size) {
        ctx.moveTo(Math.round(sx(gx)) + 0.5, y0);
        ctx.lineTo(Math.round(sx(gx)) + 0.5, y0 + h);
      }
      for (let gy = grid.size; gy < level.height; gy += grid.size) {
        ctx.moveTo(x0, Math.round(sy(gy)) + 0.5);
        ctx.lineTo(x0 + w, Math.round(sy(gy)) + 0.5);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = COLORS.levelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 - 0.5, y0 - 0.5, w + 1, h + 1);

    const invalid = new Set(state.errors.filter((e) => e.target).map((e) => `${e.target.kind}:${e.target.index}`));
    const isSelected = (kind, i) => selection?.kind === kind && selection.index === i;
    ctx.lineCap = 'round';

    // Lines
    level.lines.forEach((l, i) => {
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(sx(l.x1), sy(l.y1));
        if (isCurved(l)) ctx.quadraticCurveTo(sx(l.cx), sy(l.cy), sx(l.x2), sy(l.y2));
        else ctx.lineTo(sx(l.x2), sy(l.y2));
      };
      if (invalid.has(`lines:${i}`)) {
        path();
        ctx.strokeStyle = COLORS.error;
        ctx.lineWidth = 9;
        ctx.stroke();
      }
      path();
      ctx.strokeStyle = isSelected('lines', i) ? COLORS.selected : l.type === 'bouncy' ? COLORS.bouncy : COLORS.line;
      ctx.lineWidth = isSelected('lines', i) ? 4 : 3;
      ctx.stroke();
    });

    // Dots
    (level.dots ?? []).forEach((d, i) => {
      const radius = dotRadius(level);
      if (invalid.has(`dots:${i}`)) ring(sx(d.x), sy(d.y), radius + 6, COLORS.error, 3);
      ctx.fillStyle = d.type === 'bouncy' ? COLORS.bouncy : COLORS.line;
      ctx.beginPath();
      ctx.arc(sx(d.x), sy(d.y), radius, 0, Math.PI * 2);
      ctx.fill();
      if (isSelected('dots', i)) ring(sx(d.x), sy(d.y), radius + 4, COLORS.selected, 2);
    });

    // Line being drawn
    if (state.pendingLine) {
      const a = state.pendingLine;
      ctx.fillStyle = COLORS.selected;
      ctx.beginPath();
      ctx.arc(sx(a.x), sy(a.y), 4, 0, Math.PI * 2);
      ctx.fill();
      if (state.cursor) {
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = COLORS.selected;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx(a.x), sy(a.y));
        ctx.lineTo(sx(state.cursor.x), sy(state.cursor.y));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Pegs
    const r = pegRadius(level);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.max(9, Math.round(r * 1.1))}px system-ui, sans-serif`;
    level.pegs.forEach((p, i) => {
      const px = sx(p.x);
      const py = sy(p.y);
      if (invalid.has(`pegs:${i}`)) ring(px, py, r + 6, COLORS.error, 3);
      ctx.fillStyle = colorFor(p.color);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      if (p.type !== 'normal') ring(px, py, r + 2, '#fff', 2); // non-normal types get a white ring
      if (r >= 7) {
        ctx.fillStyle = COLORS.text;
        ctx.fillText(String(p.color ?? '?'), px, py + 1);
      }
      if (p.type !== 'normal' && r >= 7) {
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(9, Math.round(r * 0.9))}px system-ui, sans-serif`;
        ctx.fillText(String(p.type ?? '?')[0], px + r * 1.3, py - r * 1.3);
        ctx.font = `bold ${Math.max(9, Math.round(r * 1.1))}px system-ui, sans-serif`;
      }
      if (isSelected('pegs', i)) ring(px, py, r + 5, COLORS.selected, 2);
    });

    // Endpoint handles of the selected line
    if (selection?.kind === 'lines' && level.lines[selection.index]) {
      const l = level.lines[selection.index];
      ctx.fillStyle = COLORS.selected;
      for (const end of [1, 2]) {
        ctx.fillRect(sx(l[`x${end}`]) - HANDLE, sy(l[`y${end}`]) - HANDLE, HANDLE * 2, HANDLE * 2);
      }
      // The round handle in the middle sits on the curve: drag it to bend the line.
      const m = curveMid(l);
      ctx.beginPath();
      ctx.arc(sx(m.x), sy(m.y), HANDLE, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.levelBg;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Ghost dot under the cursor for the Dot tool
    if (state.tool === 'dot' && state.cursor) {
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = COLORS.line;
      ctx.beginPath();
      ctx.arc(sx(state.cursor.x), sy(state.cursor.y), dotRadius(level), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Ghost peg under the cursor for the Peg tool
    if (state.tool === 'peg' && state.cursor) {
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = colorFor(Math.min(state.newPeg.color, level.max_colors));
      ctx.beginPath();
      ctx.arc(sx(state.cursor.x), sy(state.cursor.y), r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function ring(x, y, radius, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  return { draw, hitTest, toLevel };
}

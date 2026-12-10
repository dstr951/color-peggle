import { describe, expect, it } from 'vitest';
import Ajv2020 from 'ajv/dist/2020.js';
import schema from '../src/levels/level.schema.json';
import { validateLevel } from '../src/levels/level-rules.js';
import { addBend, bendTo, clampDelta, controlFor, curveMid, distanceTo, flatten, isCurved, moveEnd, scaleLine, straighten, toSegments, translate } from '../src/levels/curve.js';
import { step } from '../src/game/physics.js';
import { R } from '../src/game/rules.js';

const straight = { x1: 0, y1: 0, x2: 100, y2: 0 };
const arch = { x1: 0, y1: 100, x2: 200, y2: 100, cx: 100, cy: -100 }; // peaks at (100, 0)

describe('flatten / toSegments', () => {
  it('leaves a straight line as one segment', () => {
    expect(flatten(straight)).toEqual([[0, 0], [100, 0]]);
    expect(toSegments({ ...straight, type: 'x' })).toEqual([{ x1: 0, y1: 0, x2: 100, y2: 0, type: 'x' }]);
  });
  it('keeps both ends exactly and passes through the middle', () => {
    const pts = flatten(arch, 0.5);
    expect(pts[0]).toEqual([0, 100]);
    expect(pts.at(-1)).toEqual([200, 100]);
    expect(distanceTo(arch, 100, 0, 0.5)).toBeLessThanOrEqual(0.5); // the peak is on the curve
  });
  it('stays within the tolerance of the true curve', () => {
    const tol = 0.5;
    const pts = flatten(arch, tol);
    for (let i = 0; i <= 200; i++) {
      const t = i / 200, u = 1 - t;
      const x = u * u * arch.x1 + 2 * u * t * arch.cx + t * t * arch.x2;
      const y = u * u * arch.y1 + 2 * u * t * arch.cy + t * t * arch.y2;
      let best = Infinity;
      for (let k = 1; k < pts.length; k++) {
        const [ax, ay] = pts[k - 1], [bx, by] = pts[k];
        const dx = bx - ax, dy = by - ay, tt = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
        best = Math.min(best, Math.hypot(x - ax - tt * dx, y - ay - tt * dy));
      }
      expect(best).toBeLessThanOrEqual(tol + 1e-9);
    }
  });
  it('a control point on the chord gives a straight wall', () => {
    const pts = flatten({ ...straight, cx: 50, cy: 0 });
    expect(pts.every(([, y]) => Math.abs(y) < 1e-9)).toBe(true);
  });
});

describe('curveMid / controlFor', () => {
  it('are inverses and match the arch', () => {
    expect(curveMid(arch)).toEqual({ x: 100, y: 0 });
    expect(controlFor(straight, 50, -30)).toEqual({ cx: 50, cy: -60 });
    expect(curveMid({ ...straight, ...controlFor(straight, 50, -30) })).toEqual({ x: 50, y: -30 });
  });
  it('the middle of a straight line is its centre', () => {
    expect(curveMid(straight)).toEqual({ x: 50, y: 0 });
  });
});

describe('distanceTo', () => {
  it('measures to the curve, not to the chord', () => {
    expect(distanceTo(arch, 100, 0)).toBeLessThan(0.1);
    expect(distanceTo(arch, 100, 100)).toBeGreaterThan(80); // the chord's middle is far from the arch
  });
});

describe('editing helpers', () => {
  const W = 1000, H = 800;
  it('bendTo makes a curve through the target and straightens near the chord', () => {
    const l = { ...straight };
    bendTo(l, 50, -30, W, H);
    expect(isCurved(l)).toBe(true);
    bendTo(l, 50, 0.4, W, H);
    expect(isCurved(l)).toBe(false);
    expect('cx' in l || 'cy' in l).toBe(false);
  });
  it('bendTo keeps the control point inside the level', () => {
    const l = { x1: 10, y1: 10, x2: 90, y2: 10 };
    bendTo(l, 50, -500, W, H);
    expect(l.cy).toBe(0);
  });
  it('addBend then straighten round-trips', () => {
    const l = { x1: 100, y1: 100, x2: 300, y2: 100 };
    addBend(l, W, H);
    expect(isCurved(l)).toBe(true);
    straighten(l);
    expect(l).toEqual({ x1: 100, y1: 100, x2: 300, y2: 100 });
  });
  it('translate and clampDelta include the control point', () => {
    const l = { x1: 10, y1: 10, x2: 50, y2: 10, cx: 30, cy: 5 };
    expect(clampDelta(l, -100, -100, W, H)).toEqual({ dx: -10, dy: -5 });
    translate(l, 5, 5);
    expect(l).toEqual({ x1: 15, y1: 15, x2: 55, y2: 15, cx: 35, cy: 10 });
  });
  it('clampDelta never pushes a line that is already outside the level further out, or yanks it back', () => {
    const l = { x1: 188, y1: 433, x2: 1264, y2: 433, cx: 3000, cy: 0 }; // control point outside (width 1000)
    expect(clampDelta(l, -1, 0, 1000, 800)).toEqual({ dx: -1, dy: 0 }); // moving back in is allowed
    expect(clampDelta(l, 5, 0, 1000, 800)).toEqual({ dx: 0, dy: 0 }); // moving further out is not
  });
  it('bendTo straightens within the given distance', () => {
    const l = { x1: 100, y1: 400, x2: 1175, y2: 400 }; // middle at 637.5, between grid points 625 and 650
    bendTo(l, 650, 400, 2000, 800, 25 * 0.75);
    expect(isCurved(l)).toBe(false);
    bendTo(l, 650, 350, 2000, 800, 25 * 0.75);
    expect(isCurved(l)).toBe(true);
  });
  it('moveEnd moves the control point by half the move', () => {
    const l = { x1: 0, y1: 100, x2: 200, y2: 100, cx: 100, cy: 0 };
    moveEnd(l, 2, 300, 100, W, H);
    expect(l).toMatchObject({ x2: 300, cx: 150, cy: 0 });
  });
  it('scaleLine scales the control point too and ignores straight lines', () => {
    const l = { x1: 10, y1: 20, x2: 30, y2: 40, cx: 20, cy: 10 };
    scaleLine(l, 2, 3);
    expect(l).toEqual({ x1: 20, y1: 60, x2: 60, y2: 120, cx: 40, cy: 30 });
    const s = { x1: 1, y1: 1, x2: 2, y2: 2 };
    scaleLine(s, 2, 2);
    expect(s).toEqual({ x1: 2, y1: 2, x2: 4, y2: 4 });
  });
});

describe('level validation', () => {
  const validateSchema = new Ajv2020({ allErrors: true }).compile(schema);
  const level = (line) => ({ width: 1000, height: 750, max_colors: 1, pegs: [], lines: [line] });
  const errors = (line) => validateLevel(validateSchema, level(line)).map((e) => `${e.path} ${e.message}`);
  it('accepts straight and curved lines', () => {
    expect(errors({ x1: 0, y1: 0, x2: 100, y2: 100 })).toEqual([]);
    expect(errors({ x1: 0, y1: 0, x2: 100, y2: 100, cx: 100, cy: 0 })).toEqual([]);
  });
  it('rejects cx without cy, and the other way round', () => {
    expect(errors({ x1: 0, y1: 0, x2: 100, y2: 100, cx: 5 })).not.toEqual([]);
    expect(errors({ x1: 0, y1: 0, x2: 100, y2: 100, cy: 5 })).not.toEqual([]);
  });
  it('rejects a control point outside the level', () => {
    expect(errors({ x1: 0, y1: 0, x2: 100, y2: 100, cx: 2000, cy: 5 }).join()).toMatch(/lines\[0\].*outside/);
  });
});

describe('physics on a curved wall', () => {
  it('a ball dropped on a bowl is caught and stays above it', () => {
    // a bowl: ends at y=400, bottom of the curve at y=500 (control point y=600)
    const lines = toSegments({ x1: 300, y1: 400, x2: 700, y2: 400, cx: 500, cy: 600 }, 0.75);
    // dropped from just above the bowl: from much higher it is fast enough to slide up the other side and out
    const b = { x: 450, y: 300, vx: 0, vy: 0, color: 0, lowT: null };
    let lowest = -Infinity;
    for (let i = 0; i < 60 * 12; i++) {
      step(b, { pegs: [], lines }, 1 / 60, () => false);
      lowest = Math.max(lowest, b.y);
    }
    expect(lowest).toBeLessThanOrEqual(500 - R.ballR - R.lineW / 2 + 2); // resting on the curve, never sunk into it
    expect(b.y).toBeGreaterThan(400); // it fell into the bowl
    expect(b.x).toBeGreaterThan(300);
    expect(b.x).toBeLessThan(700);
  });
  it('bounces off the surface normal of a curved wall', () => {
    // the arch peaks at (500, 300); a ball falling straight onto the peak must go straight back up
    const lines = toSegments({ x1: 300, y1: 500, x2: 700, y2: 500, cx: 500, cy: 100 }, 0.75);
    const b = { x: 500, y: 250, vx: 0, vy: 200, color: 0, lowT: null };
    for (let i = 0; i < 120 && b.vy >= 0; i++) step(b, { pegs: [], lines }, 1 / 120, () => false);
    expect(b.vy).toBeLessThan(0);
    expect(Math.abs(b.vx)).toBeLessThan(15);
  });
});

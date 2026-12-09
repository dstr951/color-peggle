import { describe, expect, it } from 'vitest';
import { step } from '../src/game/physics.js';
import { validate } from '../src/game/levels.js';
import { R } from '../src/game/rules.js';

const dropOnto = (lv) => {
  const b = { x: 500, y: 300, vx: 0, vy: 200, color: 0 };
  for (let i = 0; i < 480 && b.vy > 0; i++) step(b, { pegs: [], lines: [], dots: [], ...lv }, 1 / 240, () => false);
  return b;
};
const line = (type) => ({ lines: [{ x1: 400, y1: 400, x2: 600, y2: 400, type }] });
const dot = (type) => ({ dots: [{ x: 500, y: 400, type }] });

describe('lines and dots', () => {
  it.each([['line', line], ['dot', dot]])('a bouncy %s throws the ball back faster than a normal one', (_, make) => {
    const normal = dropOnto(make('normal')), bouncy = dropOnto(make('bouncy'));
    expect(normal.vy).toBeLessThan(0);
    expect(bouncy.vy).toBeLessThan(normal.vy);
  });

  it('a dot is solid out to its radius', () => {
    const b = dropOnto(dot());
    expect(400 - b.y).toBeGreaterThanOrEqual(R.ballR + R.dotR - 1);
  });

  it('level files may leave dots out, and only normal and bouncy are types', () => {
    const lv = { width: 100, height: 100, max_colors: 1, pegs: [], lines: [] };
    expect(validate(lv)).toEqual([]);
    expect(validate({ ...lv, dots: [{ x: 5, y: 5, type: 'bouncy' }] })).toEqual([]);
    expect(validate({ ...lv, dots: [{ x: 5, y: 5, type: 'sticky' }] })).toHaveLength(1);
    expect(validate({ ...lv, dots: [{ x: 500, y: 5 }] })).toHaveLength(1);
  });
});

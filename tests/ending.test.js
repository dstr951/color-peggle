import { describe, expect, it } from 'vitest';
import { totals } from '../src/game/levels.js';

const levels = [{ file: 't', tutorial: 'basics' }, { file: 'a', tutorial: null }, { file: 'b', tutorial: null }];

describe('ending screen totals', () => {
  it('add up the scored levels and leave the tutorials out', () => {
    const best = { t: { stars: 3, score: 650 }, a: { stars: 2, score: 100 }, b: { stars: 3, score: 250 } };
    expect(totals(levels, best)).toEqual({ stars: 5, maxStars: 6, score: 350 });
  });
  it('count a level never won as nothing', () => {
    expect(totals(levels, { a: { stars: 1, score: 40 } })).toEqual({ stars: 1, maxStars: 6, score: 40 });
  });
});

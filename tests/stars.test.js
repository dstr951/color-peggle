import { describe, expect, it } from 'vitest';
import { starScores, starsFor } from '../src/game/levels.js';
import { RULES } from '../src/game-rules.js';

const peg = (type, color) => ({ type, color });

describe('star thresholds', () => {
  it('scale with the base points of every bucket', () => {
    const th = starScores([peg('normal', 1), peg('normal', 2), peg('bonus', 3)]); // 100 + 100 + 500
    expect(th.two).toBe(Math.round(700 * RULES.stars.two));
    expect(th.three).toBe(Math.round(700 * RULES.stars.three));
  });
  it('count a colourless bucket at the neutral share', () => {
    const th = starScores([peg('normal', 0)]);
    expect(th.two).toBe(Math.round(Math.round(100 * RULES.neutral.pointsMultiplier) * RULES.stars.two));
  });
});

describe('starsFor', () => {
  const th = { two: 1000, three: 2000 };
  it('a lost level is 0 stars whatever the score', () => expect(starsFor(false, 99999, th)).toBe(0));
  it('clearing every bucket is 1 star', () => expect(starsFor(true, 0, th)).toBe(1));
  it('the score thresholds give stars 2 and 3 (inclusive)', () => {
    expect(starsFor(true, 999, th)).toBe(1);
    expect(starsFor(true, 1000, th)).toBe(2);
    expect(starsFor(true, 1999, th)).toBe(2);
    expect(starsFor(true, 2000, th)).toBe(3);
  });
});

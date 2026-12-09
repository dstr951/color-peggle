import { describe, expect, it } from 'vitest';
import { R } from '../src/game/rules.js';

describe('test setup', () => {
  it('can import the game rules without a browser', () => {
    expect(R.ballR).toBeGreaterThan(0);
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RULES } from '../src/game-rules.js';
import { R, syncR } from '../src/game/rules.js';
import { DRIED_DEPTH, WET_DEPTH, LINES_DEPTH, DryingPaint } from '../src/game/drying-paint.js';

// A fake scene that records the render textures and tweens made.
function fakeScene() {
  const textures = [], tweens = [];
  return {
    textures, tweens,
    add: {
      renderTexture(x, y, w, h) {
        const t = { x, y, w, h, alpha: 1, depth: 0, drawn: [], destroyed: false,
          setOrigin: () => t, setDepth: d => { t.depth = d; return t; }, setAlpha: a => { t.alpha = a; return t; },
          draw: (g, dx = 0, dy = 0) => { t.drawn.push({ g, dx, dy }); return t; }, render: () => t, destroy: () => { t.destroyed = true; } };
        textures.push(t); return t;
      },
    },
    tweens: Object.assign(tweens, { add: c => tweens.push(c) }),
  };
}

const saved = structuredClone({ features: RULES.features, feel: RULES.feel });
beforeEach(() => { Object.assign(RULES.features, { paintOnWall: true }); Object.assign(RULES.feel, { paintOnWall: 1, splashDry: 0.3, splashDryTime: 1 }); syncR(); });
afterEach(() => { Object.assign(RULES.features, saved.features); Object.assign(RULES.feel, saved.feel); syncR(); });

describe('drying paint', () => {
  it('keeps one pale layer for all dried paint, under the wet splashes and the walls', () => {
    const scene = fakeScene(), paint = new DryingPaint(scene, 1000, 900), dried = scene.textures[0];
    paint.add('a', 100, 100, 160); paint.add('b', 100, 100, 160);
    expect(dried.alpha).toBeCloseTo(0.3);
    expect(dried.drawn.map(d => d.g)).toEqual(['a', 'b']);
    expect(DRIED_DEPTH).toBeLessThan(WET_DEPTH);
    expect(WET_DEPTH).toBeLessThan(LINES_DEPTH);
    expect(LINES_DEPTH).toBeLessThan(0);
  });

  it('lands in full colour where the splash is, fades out and is destroyed', () => {
    const scene = fakeScene(), paint = new DryingPaint(scene, 1000, 900);
    paint.add('a', 500.5, 300, 160);
    const wet = scene.textures[1], tween = scene.tweens[0];
    expect(wet.alpha).toBe(1);
    expect(wet.x + wet.drawn[0].dx).toBe(0);   // the splash keeps its place on the wall
    expect(wet.y + wet.drawn[0].dy).toBe(0);
    expect(wet.x).toBeLessThanOrEqual(340.5);
    expect(wet.x + wet.w).toBeGreaterThanOrEqual(660.5);
    expect(tween).toMatchObject({ targets: wet, alpha: 0, duration: 1000 });
    tween.onComplete();
    expect(wet.destroyed).toBe(true);
  });

  it('makes no wet layer when there is nothing to fade', () => {
    for (const feel of [{ splashDry: 1 }, { splashDryTime: 0 }]) {
      Object.assign(RULES.feel, { splashDry: 0.3, splashDryTime: 1 }, feel); syncR();
      const scene = fakeScene(), paint = new DryingPaint(scene, 1000, 900);
      paint.add('a', 100, 100, 160);
      expect(scene.textures).toHaveLength(1);
      expect(scene.tweens).toHaveLength(0);
    }
  });

  it('follows the paint settings while playing', () => {
    const scene = fakeScene(), paint = new DryingPaint(scene, 1000, 900);
    RULES.feel.paintOnWall = 0.5; RULES.feel.splashDry = 1; syncR(); paint.sync();
    expect(scene.textures[0].alpha).toBeCloseTo(0.5);
    RULES.features.paintOnWall = false; syncR(); paint.sync();
    expect(R.paintOnWall).toBe(0);
    expect(scene.textures[0].alpha).toBe(0);
  });
});

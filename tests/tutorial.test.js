import { describe, expect, it } from 'vitest';
import { Lesson, LESSONS, promptText } from '../src/game/lesson.js';
import { LEVELS, LEVEL_ERRORS, levelLabel, playOf, validate } from '../src/game/levels.js';

const peg = (step, gone = false) => ({ step, gone, x: 500, y: 500 });
const far = { x: 0, y: 0 };

describe('basics lesson', () => {
  it('does not move on while the step bucket still stands, however many shots', () => {
    const l = new Lesson('basics'), pegs = [peg(1)];
    for (let i = 0; i < 20; i++) expect(l.shotEnded(pegs)).toBe(false);
    expect(l.n).toBe(1);
    pegs[0].gone = true;
    expect(l.shotEnded(pegs)).toBe(true);
    expect(l.n).toBe(2);
  });
  it('the colour step waits for blue: no shooting, no other colour', () => {
    const l = new Lesson('basics'); l.n = 2;
    expect(l.canShoot()).toBe(false);
    expect(l.shotEnded([])).toBe(false);
    expect(l.canPick(1, 'aim')).toBe(false);
    expect(l.canPick(2, 'aim')).toBe(true);
    expect(l.picked(2)).toBe(true);
    expect(l.n).toBe(3);
  });
  it('locks the colour on the other steps', () => {
    const l = new Lesson('basics');
    expect(l.canPick(2, 'aim')).toBe(false);
  });
});

describe('walls lesson', () => {
  it('turns the funnel bouncy once the first buckets are broken', () => {
    const l = new Lesson('walls');
    expect(l.current.walls).toBeUndefined();
    expect(l.shotEnded([peg(1, true)])).toBe(true);
    expect(l.current.walls).toBe('bouncy');
  });
  it('a play changes its own walls, never the level it was made from', () => {
    const lv = LEVELS.find(l => l.tutorial === 'walls'), play = playOf(lv);
    play.lines[0].type = 'bouncy';
    expect(lv.lines[0].type).toBeUndefined();
  });
});

describe('instructions', () => {
  const pick = LESSONS.basics[1];
  it('say right-click on a computer and tap on a phone', () => {
    expect(promptText(pick, false, false)).toMatch(/RIGHT-CLICK/);
    expect(promptText(pick, false, true)).toMatch(/TAP/);
    expect(promptText(LESSONS.midflight[0], true, true)).not.toMatch(/CLICK/);
  });
  it('every step has a line for both devices', () => {
    for (const s of Object.values(LESSONS).flat()) {
      for (const touch of [false, true]) {
        expect(promptText(s, false, touch)).toBeTruthy();
        if (s.freezeAt) expect(promptText(s, true, touch)).toBeTruthy();
      }
    }
  });
});

describe('ending a shot early', () => {
  it('only when nothing is left on the board', () => {
    const l = new Lesson('midflight');
    expect(l.boardClear([peg(1, true), peg(2)])).toBe(false);
    expect(l.boardClear([peg(1, true), peg(2, true)])).toBe(true);
  });
});

describe('midflight lesson', () => {
  it('freezes the flight until blue is picked, then flies on', () => {
    const l = new Lesson('midflight');
    expect(l.canShoot()).toBe(true);
    expect(l.startShot()).toBe(1);
    expect(l.canPick(2, 'aim')).toBe(false);
    expect(l.canPick(2, 'fly')).toBe(false);
    expect(l.shouldFreeze(0.1, far, [])).toBe(false);
    expect(l.shouldFreeze(0.5, far, [])).toBe(true);
    expect(l.canPick(2, 'frozen')).toBe(true);
    expect(l.picked(2)).toBe(false);          // the step also needs the bucket broken
    expect(l.shouldFreeze(5, far, [])).toBe(false);
  });
  it('freezes early near the bucket, and again on every new shot', () => {
    const l = new Lesson('midflight'), pegs = [peg(1)];
    l.startShot();
    expect(l.shouldFreeze(0, { x: 500, y: 420 }, pegs)).toBe(true);
    l.picked(2);
    expect(l.shotEnded(pegs)).toBe(false);    // missed
    l.startShot();
    expect(l.shouldFreeze(0.5, far, pegs)).toBe(true);
  });
  it('then allows any colour at any time', () => {
    const l = new Lesson('midflight');
    expect(l.shotEnded([peg(1, true), peg(2)])).toBe(true);
    expect(l.canPick(1, 'fly')).toBe(true);
    expect(l.canPick(2, 'aim')).toBe(true);
    expect(l.shouldFreeze(5, far, [])).toBe(false);
  });
  it('the last step shows every peg, so none can stay hidden for good', () => {
    const l = new Lesson('midflight'); l.n = 2;
    expect(l.shows(peg(9))).toBe(true);
  });
});

describe('the shipped levels', () => {
  const byFile = Object.fromEntries(LEVELS.map(l => [l.file, l]));
  it('all load', () => expect(LEVEL_ERRORS).toEqual([]));
  it('play in order: tutorial, two levels, wall tutorial, level, mid-flight tutorial, mid-flight level', () => {
    expect(LEVELS.map(l => l.file)).toEqual(['level_00_tutorial.json', 'level_01_v_3.json', 'level_02_v_1.json', 'level_02_walls_tutorial.json', 'level_12_v_1.json', 'level_13_tutorial.json', 'level_14_v_1.json']);
    expect(LEVELS.map((_, i) => levelLabel(LEVELS, i))).toEqual(['TUTORIAL', 'LEVEL 1', 'LEVEL 2', 'TUTORIAL', 'LEVEL 3', 'TUTORIAL', 'LEVEL 4']);
  });
  it('only the new level and its tutorial switch colour mid-flight', () => {
    expect(LEVELS.filter(l => l.midFlight).map(l => l.file)).toEqual(['level_13_tutorial.json', 'level_14_v_1.json']);
  });
  it('tutorial levels give every shooting step a bucket and no bucket a step too far', () => {
    for (const lv of [byFile['level_00_tutorial.json'], byFile['level_02_walls_tutorial.json'], byFile['level_13_tutorial.json']]) {
      const steps = LESSONS[lv.tutorial];
      steps.forEach((s, i) => {
        if (!s.pick || s.freezeAt) expect(lv.pegs.some(p => p.step === i + 1), `${lv.tutorial} step ${i + 1}`).toBe(true);
      });
      expect(Math.max(...lv.pegs.map(p => p.step))).toBeLessThanOrEqual(steps.length);
    }
  });
  it('rejects bad values of the new fields', () => {
    const base = { width: 10, height: 10, max_colors: 1, pegs: [], lines: [] };
    expect(validate({ ...base, mid_flight_color: 'yes' })).not.toEqual([]);
    expect(validate({ ...base, tutorial: 'toString' })).not.toEqual([]);
    expect(validate({ ...base, pegs: [{ x: 1, y: 1, type: 'normal', color: 1, step: 0 }] })).not.toEqual([]);
  });
});

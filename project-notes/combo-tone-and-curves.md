# Combo tone + curved lines (color-peggle)

- **Phase:** Delivered
- **Kind:** Change to existing system
- **Last updated:** 2026-12-09
- **Folder:** C:\Users\Alon\Desktop\Claude projects\color-peggle (cloned from https://github.com/dstr951/color-peggle, main @ 21757e8)

## The idea, in Alon's words

"I'm in a game jam... add two things to the game (in feature branches): add tone that goes up the bigger the combo is, I want to have also curves, not just straight lines but curves (make sure it works in the editor as well)."

## Existing system

- Phaser 4 + Vite game (`src/game/scene.js` is the play scene), separate Vite level editor in `editor/` (canvas 2D, `view.js` draws/hit-tests, `tools.js` pointer tools, `properties.js` panels, schema-driven).
- Levels: JSON in `src/levels/`, schema `level.schema.json`, shared rules `level-rules.js`, game-side validator `src/game/levels.js` (hand-written KEYS check, scales lines at ~line 56), `scripts/validate-levels.js`, docs `docs/level-format.md`. `additionalProperties: false` on lines, so a curve field must be added to schema + docs + game validator.
- Lines today: straight segments x1,y1,x2,y2. Physics (`src/game/physics.js` `step`) does point-to-segment distance + `bounceOff`. Drawn in scene.js ~line 80 with `lineBetween`.
- Sound: `src/game/fx.js` `beep()` WebAudio synth. A per-hit pitch rise ALREADY exists: scene.js:319 `beep(262 * 2 ** (min(hits,24)/12), ...)` per bucket hit; tier-up fanfare at scene.js:342. Combo state: `this.hits`, tiers in `RULES.scoring.combo`.
- Conventions: AGENTS.md - Node is project-local in `.nodeenv/` (activate in same command); rules numbers live only in `src/game-rules.js`; no test framework or lint in the repo (only `npm run build`, `validate-levels`).

## Answers so far

| # | Question | Answer | Date |
|---|----------|--------|------|
| 1 | Combo tone: what, given per-hit rising blip exists? | Continuous gliding tone layer + feature switch | 2026-12-09 |
| 2 | Curve representation + editor UX | Quadratic Bezier, optional cx/cy, midpoint handle in editor | 2026-12-09 |
| 3 | Add Vitest dev dependency? | Yes. Branches from main, local commits, no push | 2026-12-09 |

## Waiting on Alon

(empty)

## Agreed scope

Confirmed by Alon 2026-12-09. Will do: per-hit rising combo ping (changed from a sustained tone at Alon's request) (`features.comboTone`, `feel.comboToneVolume`) on `feature/combo-tone`; quadratic-Bezier curved lines (`cx`/`cy`) in game + editor + schema + docs + sample level on `feature/curved-lines`. Won't do: cubic/arc curves, changing existing blips, push/PR/merge. Defaults: Vitest added (agreed); both branches from main; local commits only. Change boundary: existing straight-line levels and existing blips must behave exactly as before.

## Acceptance examples

| # | Given | When | Expect | Result |
|---|---|---|---|---|
| T1 | tone on | shot breaks 1, 5, 12 buckets | continuous tone, pitch rises each hit | pass (unit tests + browser: 220 Hz then glide to 233 Hz) |
| T2 | tone playing | shot ends/drains | fades <0.3 s | pass (unit; browser: playing=false after endTurn) |
| T3 | comboTone or sound off (also combo off / vol 0) | shot with hits | no tone | pass (unit) |
| T4 | after a combo | next shot first hit | base pitch | pass (unit) |
| C1 | line with cx/cy | level loads | smooth curve | pass (browser, level 3 CURVES) |
| C2 | ball falls on curved wall | hits | bounces off normal, no tunnelling | pass (physics unit tests) |
| C3 | old straight levels | load/play | unchanged | pass (validate-levels OK; build OK) |
| C4 | editor, selected line | drag middle handle | bends live, snaps, one undo step | pass (browser; snap not separately tried) |
| C5 | curved line | Straighten | cx/cy removed | pass (browser + unit) |
| C6 | exported curved level | validate + load in game | OK, same shape | validate OK for 03-curves; editor export file itself not clicked |
| C7 | cx without cy / out of bounds | validate | error naming line | pass (unit, schema+rules) |
| C8 | move/resize curved line | drag line / change ratio | control point stays inside, shape kept | pass (unit + browser resize) |

## Baseline

- **Work in progress found before we started:** none (fresh clone).
- **Checks before any change (main @ 21757e8):**

| Check | Command | Result before | Result after |
|---|---|---|---|
| game build | npm run build | passed | passed on both branches |
| editor build | npm --prefix editor run build | passed | passed (curved-lines) |
| level validation | npm run validate-levels | passed 5/5 | passed 6/6 (curved-lines) |
| tests | npm test | unavailable: none existed | curved-lines 19 pass; combo-tone 12 pass |
| lint/typecheck | - | unavailable: repo has none (plain JS) | - |

## Decisions and scope changes

- 2026-12-09 Added Vitest + `tests/smoke.test.js` as first commit on each branch (identical commit, cherry-picked) - agreed.
- 2026-12-09 Game flattens curves to <=0.75 px chord error at load; physics/drawing unchanged - routine.
- 2026-12-09 Editor end-drag moves the control point by half the move (keeps bulge shape) - routine.
- 2026-12-09 Tone: sine/triangle single voice, 220 Hz base, +1 semitone/hit (max 24), +2 per tier, +4 jackpot - routine.

## Running it

- **Started with:** `source .nodeenv/Scripts/activate && npm run dev -- --port 5173` (game) and `cd editor && npm run dev -- --port 5174` (editor)
- **Access:** http://localhost:5173/ , http://localhost:5174/
- **Branch checked out now:** feature/combo-tone (the curved levels need `git checkout feature/curved-lines`)

## Review results

- **Cleanup verdict:** meets the quality standard (1 round + fixes; tone audibility not verified by ear).
- **Critics (opus, per branch):** tone F1 tone droned in a hidden tab, F2 mute not instant mid-shot, F3 volume slider range too wide: all fixed. Curves F1 nudging an out-of-bounds line threw it away, F2 snapped bend could not straighten, F3 middle handle unreachable on short lines, F4 AGENTS wording, F5 loose physics test: all fixed with tests. F6 (bend limited by in-bounds control point): rejected as consequence of the agreed rule.
- **Independent user test (sonnet):** curves editor items 1-10 pass; game level 3 + other levels pass. Tone: verified only programmatically (oscillator log in browser), not by ear.
- **Known limitations:** bend handle stops following the cursor near the level edge (control point must stay in bounds); tone volume untuned; the settings-panel "Restart level" then immediate click may not fire (seen once by tester, unconfirmed, probably pre-existing).

## Decisions for Alon after delivery

- [ ] Merge both branches yourself? They both contain the same Vitest setup commit and should merge cleanly - **Recommended:** merge curves, then tone - **Why it matters:** not done, nothing pushed.

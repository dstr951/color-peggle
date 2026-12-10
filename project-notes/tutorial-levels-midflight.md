# Tutorial levels, mid-flight colour change, new art (color-peggle)

<!-- Project record kept by the one-shot skill. Alon may read it. -->

- **Phase:** Delivered (preview: cleanup and independent user test not run)
- **Kind:** Change to existing system
- **Last updated:** 2026-12-09
- **Folder:** C:\Users\Alon\Desktop\Claude projects\color-peggle (main @ 563cd2d)

## The idea, in Alon's words

"Instead of the tutorial page, have tutorial level, that doesn't continue from where you are till you do the required action. that means we can remove some text from the UI! Then we want to introduce changing the color of the ball mid flight! another tutorial level, and then a new level that supports it. also there's new art! incorporate it!"

## Existing system

- Tutorial today: `src/game/tutorial.js`, a paged overlay scene launched on every level entry from the select screen (`select.js` passes `tutorial: true`; `KEY.tutorial` in `scene.js` swallows keys). `TRAY` colours also live there and are imported by `scene.js`.
- Mid-flight colour change was removed on purpose in playtest round 1 (`setColor` in `scene.js` only acts in `aim`/`charge`; `canFlip = false`). Only `changer` buckets change colour in flight.
- Levels: JSON in `src/levels/` sorted by file name (current order: `level 12 v1`, `level_1_v_3`, `level_2_v_1`); schema `level.schema.json` (no extra properties), shared rules `level-rules.js`, game validator `src/game/levels.js`, editor in `editor/`, docs `docs/level-format.md`.
- UI text: HUD info line (`tSub`: "HOLD TO CHARGE... SPACE, WHEEL OR 1-4: COLOUR"), "YOUR COLOR" + colour name by the badge.
- New art: `origin/art` adds `assets/under-bar.png` (192x64 wooden painter's palette with paint blobs) plus `.pxo` sources for it and for `9panel-ui.png`. `9panel-ui.png` and the ball/bucket PNGs are identical to main.
- Conventions: Node in `.nodeenv/`; rule numbers only in `src/game-rules.js`; checks: `npm test`, `npm run validate-levels`, `npm run build`, editor build. No lint/typecheck.

## Answers so far

| # | Question | Answer | Date |
|---|----------|--------|------|
| 1 | Where does the new palette art (under-bar.png) go? | Bottom bar colour picker | 2026-12-09 |
| 2 | How does mid-flight colour change come back? | Per level opt-in, unlimited switches | 2026-12-09 |
| 3 | Tutorial 1 required actions? | Four core steps: shoot, pick colour, pull/push, changer; tray not forced | 2026-12-09 |
| 4 | Level order / skipping? | Tutorial 1 forced on first run | 2026-12-09 |

## Waiting on Alon

## Agreed scope

- **Will do:** two playable tutorial levels replacing the paged overlay; mid-flight colour switching in levels that opt in; one new level using it; the palette art as a bottom-bar colour picker; remove the how-to text from the HUD.
- **Won't do:** change the three existing levels, scoring, physics numbers; rename existing level files (best scores are keyed by file name); push or merge.
- **Defaults chosen:**
  - Order: tutorial 1, the 3 existing levels, tutorial 2, new level.
  - Forced first run = a browser that never finished tutorial 1 opens in it; ◀ LEVELS / Esc / N / P are off until it is finished once.
  - In a tutorial only the asked-for action advances; balls never run out; a miss just means shooting again. Each step shows its own buckets.
  - Tutorial 2 freezes the ball mid-air until you switch colour.
  - Text removed: the "HOLD TO CHARGE... SPACE, WHEEL OR 1-4" line (phones: "HOLD · LET GO"), the "YOUR COLOR" caption and colour name. Each tutorial step has one short line.
  - Level format gains `mid_flight_color` (bool), `tutorial` ("basics" | "midflight") and peg `step` (int); editor and docs follow the schema.
  - Branch `feature/tutorial-levels`; no commit until asked.
- **Change boundary:** may change src/game, src/levels (new files, schema, rules), game-rules.js, docs, editor if the schema needs it, assets (add art), tests. Must not change how the existing levels play.

## Acceptance examples

| # | Given | When | Expect | Kind | Result |
|---|-------|------|--------|------|--------|
| E1 | new browser | game opens | tutorial 1 starts directly, one short prompt, no overlay pages | main | pass (browser) |
| E2 | tutorial 1, step 1 | click palette / press N / Esc | nothing advances, same prompt | failure | pass (browser: palette-era click, N, Esc did nothing) |
| E3 | tutorial 1 | shoot, pick a colour, do pull and push, hit the changer | prompt moves on only after each; then LEVEL CLEARED | main | pass (browser, shots driven from script) |
| E4 | tutorial 1 step needing a hit | miss many times | still on that step, never LEVEL FAILED | failure | pass (unit + browser) |
| E5 | tutorial 1 finished once | reload | level select; 6 cards; replaying tutorial 1 allows Esc | main | pass (browser) |
| E6 | tutorial 2 | shoot | ball freezes mid-air with a prompt; stays until a different colour is picked, then flies on | main | pass (browser) |
| E7 | new level | pick a colour while the ball flies (palette, Space, wheel, 1-4) | ball changes colour at once and forces follow | main | pass (browser: key 3, Space, wheel; clicking the squares in flight not tried) |
| E8 | an existing level | press 2 while the ball flies | colour unchanged | existing | pass (browser) |
| E9 | any level | look at the bottom | the palette picture is the free-ball tray, slides left/right, catching the ball gives a free ball | main | pass (browser: picture shown, ball caught) |
| E10 | any level | look at the top bar | no how-to line, no "YOUR COLOR" text | main | pass (browser, desktop) |
| E11 | all level files | validate-levels, tests, build, editor build | all pass | existing | pass (52 tests, 6/6 levels, both builds) |

## Baseline

- **Work in progress found before we started:** untracked `project-notes/playtest-feedback-1.md`, `project-notes/readable-splashes.md` (leave alone).

## Decisions and scope changes

- 2026-12-09 Alon: green is the palette's #519320 (RULES.paints[4], green bucket and ball PNGs recoloured; .pxo sources not updated). Settings storage key v11.
- 2026-12-09 Result screen has RETRY / NEXT LEVEL / SAVE PICTURE buttons; a click elsewhere no longer advances. First-run tutorial now goes to the next level (was: level list).

- 2026-12-09 Correction from Alon: the palette art is the sliding free-ball tray, not a colour picker (my misreading; answer 1 and E9 are void). Bottom strip and palette picker removed, old layout and colour squares/buttons restored. Catch width unchanged (110), the picture is scaled to it.
- 2026-12-09 New E9: the free-ball tray is the palette picture, slides left/right, and catching the ball on it still gives a free ball.
- 2026-12-09 Tutorials are not scored (3 stars on finish, no leftover-ball bonus, no star goals) - routine.

## Running it

- Dev server already running at http://localhost:5173/ (else activate .nodeenv, `npm run dev`). To see the first-run tutorial again, delete localStorage key `color-peggle.best`.

## Review results

- **Cleanup / independent user test:** not run.
- **Not verified:** phone layouts, the editor's new checkbox in the browser (build only), level 4 difficulty by a human (a search bot clears it in 2 balls, with or without switching).
- **Known limitations:** with free switching you can match a bucket's colour just before hitting it for the x2 score.

## Decisions for Alon after delivery

- [x] Push main to origin? Yes (Alon). Pushed 2026-12-09 (31403e1..7db9dde).

- [x] Merge the newer origin/main into this branch? Yes (Alon). Done 2026-12-09; new levels renamed to level_00_tutorial, level_13_tutorial, level_14_v_1. Not pushed.

- [x] Make the palette tray bigger? No, keep 110 (Alon, 2026-12-09).

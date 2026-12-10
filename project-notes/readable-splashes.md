# Readable big splashes (color-peggle)

- **Phase:** Delivered (line splashes added; not checked on screen)
- **Kind:** Change to existing system
- **Last updated:** 2026-12-09
- **Folder:** C:\Users\Alon\Desktop\Claude projects\color-peggle
- **Branch:** feature/readable-splashes (from origin/main c6ef49a)

## The idea, in Alon's words

"I liked the big splashes of color more than the current strokes (it's still a togglable option!) but players said it makes the background less readable. Can we find a way to make it work?"

## Existing system

- "Big splashes" = Daniel's square splash (`features.pollock: false`), `Play.splash()` in src/game/scene.js. "Strokes" = Pollock skeins (`pollock: true`, the default before this change).
- Rules numbers live only in src/game-rules.js; panel (src/panel.js) exposes them, saved in localStorage (key bumped when defaults change). Node is project-local (.nodeenv). No lint/typecheck.

## Answers so far

| # | Question | Answer | Date |
|---|----------|--------|------|
| 1 | Which treatment? | Wet, then dry | 2026-12-09 |
| 2 | Scope below, incl. big splashes becoming the default | Yes, build it | 2026-12-09 |

## Waiting on Alon

(empty)

## Agreed scope

- **Will do:** big splashes become the default (`features.pollock: false`, Pollock stays a toggle); each lands full colour and fades over ~1 s to a 30% tint that stays; overlaps never exceed that tint; sliders `feel.splashDry`, `feel.splashDryTime`; storage key v9.
- **Won't do:** change Pollock strokes, ball trail, splash size/amount, physics, scoring.
- **Change boundary:** src/game (splash drawing), game-rules.js, rules.js, panel.js, docs/game-rules.md, tests.

## Acceptance examples

| # | Given | When | Expect | Result |
|---|---|---|---|---|
| E1 | fresh browser | break a coloured bucket | big square splash at full colour | pass (browser, splash() called directly) |
| E2 | that splash | ~1 s passes | pale tint; buckets, walls, ball stand out | pass (browser) |
| E3 | many hits same spot | dried | no darker than one dried splash | pass (unit: one layer, one alpha) |
| E4 | Pollock on | break a bucket | strokes as before | pass (browser) |
| E5 | dried strength 1 | break a bucket | stays full colour | pass (unit) |
| E6 | paint on wall off / empty bucket | hit | no splash | pass (unit for off; null colour early return unchanged) |
| E7 | splash drying | restart/leave level | no error, no leftover paint | pass (browser) |

## Baseline

- **Work in progress found before we started:** project-notes/playtest-feedback-1.md (untracked, not touched)
- **Checks (after npm install for the newly pulled vite-plugin-singlefile):**

| Check | Command | Before | After |
|---|---|---|---|
| tests | npm test | 36 pass | 40 pass |
| levels | npm run validate-levels | 2/2 | 2/2 |
| build | npm run build | passed | passed |
| editor build | npm --prefix editor run build | not run | passed |
| lint/typecheck | - | repo has none | - |

## Running it

- A Vite dev server for this folder was already running: http://localhost:5173/ (else `npm run dev` after activating .nodeenv).
- Browser testing: `await import('/src/game/scene.js')` gives `KEY.scene` (use the `?t=` URL from performance entries if HMR reloaded it); `KEY.scene.splash(x,y,color,vx,vy)`.

## Round 2: line splashes (2026-12-09)

- Alon: "It's great! maybe we can also add the lines splashes?" with the config from a pasted rules JSON (unrelated values ignored). Alon also said "Stop playing!": the independent user test was stopped; no automated browser play afterwards.
- Done: new `features.bigSplash` (true) beside `pollock` (now true), both drawn on a hit; `pollockCanvas` true, `paintTrail` true, `pixelLook` false (from the JSON; feel values already matched). Lines sit over the big splashes. Storage key v10.
- Not taken from the JSON (judged unrelated): explosions, lowGravityOnHit, catcher, stars, colorChangeInFlight.
- Checks: npm test 40 pass, validate-levels 2/2, build OK. Not looked at in the browser.

## Review results

- Cleanup (round 1, big splash only): meets the quality standard. Critic (opus): F1 a render texture per splash costs ~10 ms on desktop (rejected by judge (sonnet) as unproven; phones unmeasured), F2 dried layer exists even when unused (rejected).
- Independent user test: stopped at Alon's request, no results.

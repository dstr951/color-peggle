# Ending screen, result-button alignment, LEVELS button background

<!-- Project record kept by the one-shot skill. Alon may read it. -->

- **Phase:** Delivered
- **Kind:** Change to existing system
- **Last updated:** 2026-12-10
- **Folder:** repository root

## The idea, in Alon's words

"At the end of a level, the buttons don't align nicely. The levels button in the UI box has a slightly different background than the rest. There's no end to the game! It just cycles back to the first tutorial! Please add an ending screen and go back to the level selection screen. Including the cleanup!"

## Existing system

- Phaser 4 + Vite. `src/game/scene.js` (`over()` builds the result screen, `button()`, `next()`, `menu()`, `tMenu`), `src/game/select.js` (level cards), `src/game/levels.js` (`loadBest`, `levelCount`).
- Reusable: `button()`, `star()` from `fx.js`, `loadBest()`.
- Found on `main` at e822d0b (pulled before starting):
  - RETRY and NEXT LEVEL have different widths at fixed offsets from the centre.
  - Touch only: `◀ LEVELS` has `backgroundColor: '#e9e2d8'` inside the wooden frame.
  - Level-select cards play on `pointerup` even when the press started in the play scene, so the release of a click on LEVELS starts the card under the pointer. `N` wraps from the last level to the first tutorial.

## Answers so far

| # | Question | Answer | Date |
|---|----------|--------|------|
| 1 | How should the game end after the last level? | Result screen with FINISH, then a summary screen (stars, score), then level select. Scope below confirmed with this answer. | 2026-12-10 |

## Waiting on Alon

## Agreed scope

- **Will do:** result buttons span the same width as SAVE PICTURE; remove the lighter box behind `◀ LEVELS` on touch screens; FINISH + ending screen + LEVEL SELECT; the click on LEVELS / `◀ LEVELS` no longer starts the card underneath.
- **Won't do:** new art, new levels, changes to scoring or the tutorial lock.
- **Defaults chosen for Alon:** totals count non-tutorial levels only; `N` on a won result screen follows the button (so the last one ends the game), elsewhere `N`/`P` still wrap; the ending shows whenever the last level is won, even with earlier levels skipped.
- **Change boundary:** `src/game/`, `src/main.js`, one line of `docs/game-rules.md`, `tests/`. Not levels, rules or editor.

## Acceptance examples

| # | Given | When | Expect | Kind | Result |
|---|-------|------|--------|------|--------|
| E1 | any level won, desktop or phone | result screen shows | RETRY + NEXT LEVEL together are exactly as wide as SAVE PICTURE | main | pass |
| E2 | a level lost | result screen shows | RETRY alone, as wide as SAVE PICTURE | failure | pass |
| E3 | touch screen, playing | look at the top frame | `◀ LEVELS` has no box of its own | main | pass |
| E4 | last level won | result screen shows | the gold button says FINISH | main | pass |
| E5 | E4 | click FINISH (held like a real click) | ending screen: title, stars x/12, total score, LEVEL SELECT | main | pass |
| E6 | ending screen | LEVEL SELECT, or Enter | level select, last card highlighted, nothing starts | main | pass |
| E7 | any result screen | held click on `◀ LEVELS` | level select stays; no level starts | failure | pass |
| E8 | level select | click a card | that level starts | existing | pass |
| E9 | last level won | press N | ending screen, not the first tutorial | failure | pass |

## Baseline

- **Work in progress found before we started:** none
- **Checks before any change:**

| Check | Command | Result before | Result after |
|-------|---------|---------------|--------------|
| Tests | `npm test` | passed, 66/66 | passed, 68/68 |
| Levels | `npm run validate-levels` | passed, 7/7 | passed, 7/7 |
| Build | `npm run build` | passed | passed |

## Running it

- **Started with:** `npm run dev` (a dev server for this folder was already running)
- **Access:** http://localhost:5173/

## Review results

| ID | Source | Finding | Verdict | Status |
|----|--------|---------|---------|--------|
| F1 | cleanup round 1 | Double tap on FINISH skips the ending screen | accept | fixed (LEVEL SELECT arms after 500 ms); round 2 found nothing |
| F2 | cleanup round 1 | Ending totals not enlarged on phones | reject (style) | - |
| U1 | user test | NEXT LEVEL overhangs SAVE PICTURE (E1) | real | fixed; edges measured equal on desktop and phone |
| U2 | user test | Double tap on LEVEL SELECT starts the card behind it | real | fixed (cards arm after 400 ms); checked with simulated clicks |

- **Cleanup verdict:** meets the quality standard. Cleanup round 2 was clean; U1 and U2 were fixed after it and checked by the author only, not re-reviewed.
- **Independent user test:** E2-E5 and E7-E9 passed; E1 and E6 failed (U1, U2), then fixed.
- **Final checks:** tests 68/68, levels 7/7, build passed.
- **Known limitations:** no real phone was used (browser emulation only); the two arming delays have no automated test.

## Decisions for Alon after delivery

- [ ] Show the ending's three big stars as decoration (always gold) instead of by share of stars won? - **Recommended:** no - **Why it matters:** 7 / 12 shows one gold star, which the tester read as a poor result.


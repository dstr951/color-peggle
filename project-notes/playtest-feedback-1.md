# Playtest feedback round 1 (color-peggle)

- **Phase:** Delivered (preview with open items; see below)
- **Kind:** Change to existing system
- **Last updated:** 2026-12-09

## The idea, in Alon's words
Playtest comments (Hebrew, 12 items). "Ignore and flag things that are art concerns."

## Scope (taken straight from the comments; no interview, Alon supplied the spec)
Done: 1 no level names in UI · 3 empty buckets are regular buckets · 4 colour-change feedback (big YOUR COLOR badge, ringed changer buckets, flash + "→ RED" popup + sound) · 5 failure screen at 0 stars, clear all = 1 star, stars 2/3 by score thresholds · 7 wider board (1260 on desktop) · 8 bigger colour indicator (badge + bigger picker) · 9 casino-style: no in-flight colour change, `changer` bucket type changes the ball's colour, levels mark ~1 in 4 coloured buckets · 11 ball in tray rides back up (0.65 s) · 12 level ends the moment the last bucket breaks.
Flagged, NOT done (art): 2 wall design · 6 colour readability / palette (yellow) · 10 aura round the ball.

## Defaults chosen
- Pre-shot colour choice stays (only mid-flight change removed): "switch mid-play".
- Win = every bucket cleared (not just `target` types).
- Star thresholds = score (incl. leftover-ball bonus) >= 3x / 6x the level's base points (`RULES.stars`), untuned by playtest.
- Changers: type `changer` in level JSON (schema/editor datalist updated); levels 1 and 2 got 5 each by a mechanical rule (every 4th coloured bucket top-to-bottom), not hand-designed.
- Desktop only widened; phone layout unchanged. Panel storage key bumped to v8.

## Checks
npm test 36 pass (new tests/stars.test.js) · validate-levels 2/2 · build OK · editor build not rerun except schema text change.

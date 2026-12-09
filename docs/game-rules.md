# Game rules (how the game reads a level)

**All rules live in one file: `src/game-rules.js`.** Physics, colour forces, which pegs must be cleared,
what counts for stars, and how many points each thing is worth. Change a value there; nothing else.

| Section in `src/game-rules.js` | Decides |
|---|---|
| `physics` | gravity, launch speed, speed cap, sizes, bounciness |
| `colorForce` | what same / different colours do (`'push'`, `'pull'`, `'none'`), whether colour difference matters, range and strength, on/off |
| `ball` | balls per level, does the ball take the peg's colour, colour changes per shot |
| `pegTypes` | for each level `type` (`normal`, `target`, `bonus`, or any new one): points, hits to break, must-clear, extra balls, counts for stars |
| `neutral` | how much neutral (colour 0) pegs are worth and whether they count for stars |
| `scoring` | same-colour multiplier, combo, points per leftover ball |
| `stars` | share of counted pegs for star 2 and star 3 |
| `cannon`, `catcher`, `feel` | sliding cannon, the free-ball tray, slow motion, bucket size |

A new peg type needs only a line in `pegTypes`, and the level designer can use it in `"type"` right away.

Levels follow `docs/level-format.md` (build them with `npm run editor`), checked by the same rules as
`npm run validate-levels` (`src/levels/level-rules.js`). This page says what the game does with them. 

## Colours
- Colour `0` is neutral (grey). Colours `1..max_colors` sit evenly on a colour wheel: 1 red, 2 blue, 3 yellow,
  4 teal, 5 purple, 6 orange, 7 green, 8 pink (`src/game/colors.js`).
- The ball always has one of the level's colours. Before the shot: Space, mouse wheel or keys 1–9.
  During the flight: Space or click, `flipsPerShot` times per shot.

## Physics (mixed)
- Gravity pulls the ball down.
- **Same colour pushes** the ball away (up to `pushMax`, kept below gravity so the ball never hovers).
- **A different colour pulls** the ball, and **the more different the colours, the harder the pull**
  (the opposite side of the wheel pulls hardest; with 2 or 3 colours every pair is "most different").
- Neutral pegs only bounce.
- **Every peg disappears the moment it is hit.**
- **The ball takes the colour of the coloured peg it hits** (`takeColor`), so the forces change mid-flight.
- Level lines are walls: the ball bounces off them.

## Cannon and bucket
- The cannon slides along the shelf at the top (`cannonSweep`, `cannonSpeed`; `cannonSweep: 0` = fixed).
  Aim with the mouse and time the shot. The cannon's centre shows the ball's colour.
- Every peg is drawn as Gura's paint bucket (`assets/bucket-red.png`), with its paint recoloured to the peg's
  colour (grey for neutral). Size: `pegSprite`.
- A paint tray moves along the bottom: catch the ball in it for a free ball.

## Look
- The board is a wall, colour `#ddd6cd`. Paint thrown at it stays: blots, spatter and drips running down.
- Most buckets sit faded. Targets (dark ring) and bonus buckets (gold star) glow, and any peg that is pulling or pushing the ball lights up
  (a faint tether for pull, a ripple for push).
- Every hit explodes: shockwave, flash, colour shards, light sparks and a paint splash that stays on the wall.
  Targets, bonus pegs and combo hits explode bigger.

## Peg types
| `type` | Effect |
|---|---|
| `target` | Must all be cleared to win the level (white ring). If a level has no targets, every coloured peg counts. |
| `normal` | Points. |
| `bonus` | More points and +1 ball (gold star). |
| anything else | Treated as `normal`. |

## Scoring and stars
- neutral 50 · normal 100 · target 300 · bonus 500. Hitting a peg of the ball's own colour (hard: it pushes) scores ×2.
- Every 5 hits in one shot raises the combo multiplier (up to ×5).
- 10 balls per level. The moving bucket at the bottom gives a free ball.
- Stars: 1 = all targets cleared, 2 = 70% of all pegs cleared, 3 = 95%.

## Keys
Click to shoot · Space / right-click: next colour · 1–9: pick a colour · ←/→ and Enter: aim and shoot ·
R: restart · N / P: next / previous level.

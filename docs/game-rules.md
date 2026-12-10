# SPLATTER — game rules (how the game reads a level)

The game's name is **SPLATTER** (`NAME` in `src/game/rules.js`). The repo keeps its name.

**All rules live in one file: `src/game-rules.js`.** The settings panel beside the game (⚙, `src/panel.js`) shows every
value as a slider and every feature (`features` section) as a switch; changes apply at once and stay in that browser.
"Copy rules" gives the RULES object with your values, to paste into `src/game-rules.js` for the whole team. Physics, colour forces, which pegs must be cleared,
what counts for stars, and how many points each thing is worth. Change a value there; nothing else.

| Section in `src/game-rules.js` | Decides |
|---|---|
| `physics` | gravity, charged-shot speeds (`launchMin`, `launchMax`, `chargeTime`), speed cap, sizes, bounciness |
| `colorForce` | what same / different colours do (`'push'`, `'pull'`, `'none'`), the force factor for each pair of colours (`differences`), pull range and push range, strength, on/off |
| `ball` | balls per level, does the ball take the peg's colour, colour changes per shot |
| `pegTypes` | for each level `type` (`normal`, `target`, `bonus`, `changer`, or any new one): points, hits to break, extra balls, changes the ball's colour |
| `neutral` | how much neutral (colour 0) pegs are worth and whether they count for stars |
| `scoring` | same-colour multiplier, combo, points per leftover ball |
| `stars` | score goal for star 2 and star 3, as a multiple of the level's base points |
| `cannon`, `catcher`, `feel` | sliding cannon, the free-ball tray, slow motion, bucket size |

A new peg type needs only a line in `pegTypes`, and the level designer can use it in `"type"` right away.

Levels follow `docs/level-format.md` (build them with `npm run editor`), checked by the same rules as
`npm run validate-levels` (`src/levels/level-rules.js`). This page says what the game does with them. 

## Colours
- Each colour ID is a paint bucket picture from `assets/`, set in `RULES.paints` (`src/game-rules.js`) with
  its picture and its paint colour (sampled from that picture): 0 empty bucket (no paint), 1 red `#ca0101`,
  2 blue `#002b9c`, 3 yellow `#ffb92e`, 4 green `#519320`. A paint whose `color` is `null` throws no splash.
  A level's `max_colors` can be at most the highest ID in `paints`; a level above it is skipped.
- The ball always has one of the level's colours. You pick it on the colour squares at the top left (big buttons on
  phones), or with Space, mouse wheel, right-click or keys 1–9; a big ball beside the cannon shows it. Normally this works **before the shot only**. A level with `"mid_flight_color": true` also lets you
  switch **while the ball flies**, as often as you like. In every level, breaking a **colour-changer** bucket (type `changer`, drawn with a pulsing ring) turns the ball into that
  bucket's colour (`features.colorChangeAfterHit`, `ball.afterHit`), with a flash, a "→ RED" popup and a sound.

## Physics (mixed)
- Gravity pulls the ball down.
- **Low gravity after a hit** (`features.lowGravityOnHit`): when the ball touches a bucket, gravity drops to its
  minimum `physics.lowGravityMin` (0.1 = a tenth of normal), stays there `lowGravityHold` seconds (1.5), then climbs
  back to normal over `lowGravityReturn` seconds (1; 0 = at once). Every new touch starts again from the minimum;
  empty (dead) buckets do not trigger it. A light-blue ring round the ball shows it, and the top bar shows the
  gravity in % and the seconds until it starts coming back. All on the settings panel.
- **Same colour pushes** the ball away (up to `maxPush`).
- **A different colour pulls** the ball, and **the more different the colours, the harder the pull**
  (the opposite side of the wheel pulls hardest; with 2 or 3 colours every pair is "most different").
- Neutral pegs have no force.
- **Empty (colour `0`) buckets are regular buckets now**: no force, no colour, half points, they break on the first hit
  like any other. (`neutral.deadBuckets: true` brings back the old indestructible obstacle.)
- **Every bucket disappears the moment it is hit.**
- **Only a colour-changer bucket (`type: "changer"`) changes the ball's colour** when it breaks (switch
  `features.colorChangeAfterHit`; how: `ball.afterHit` = `peg` the bucket's colour, `next` the next colour, `random`
  another colour, `keep` no change), so the forces change mid-flight. Levels are built around where the changers are.
- You can keep aiming while the shot charges.
- Level lines and dots are walls: the ball bounces off them. `normal` ones use `physics.wallBounce`; `bouncy` ones
  (drawn pink) use `physics.bouncyBounce`. A dot's size is `physics.dotRadius`.

## Cannon and bucket
- The cannon slides along the shelf at the top (`cannonSweep`, `cannonSpeed`; `cannonSweep: 0` = fixed).
  Aim with the mouse and time the shot.
- **Charged shot**: press and hold (mouse, finger or Enter), let go to shoot. The longer you hold, the harder the
  shot: a quick tap launches at `launchMin`, a full charge (`chargeTime` seconds) at `launchMax`. A ring round
  the cannon fills blue → yellow → red and the aim guide gets longer while you charge. The shooter is a paint brush loaded with the ball's colour.
- Pegs and the ball are Gura's sprites in his colours: `assets/bucket_<colour>_0001.png`, `assets/ball_<colour>_0001.png`.
  Colour ids: 0 blank, 1 red #ca0101, 2 blue #002b9c, 3 yellow #ffb92e, 4 green #519320 (ids above 4: blank art tinted).
  A dead bucket is his blank bucket, darkened. Size: `feel.pegSprite`.
- A painter's palette (`assets/under-bar.png`, as wide as `catcher.width`) moves along the bottom: catch the ball on it and the ball rides back up to the cannon (about 0.65 s), then you get a free ball.

## Look
- **Outline** (`feel.outlineBlack` + `feel.outlineWhite`, px): the ball and every bucket get a black line hugging the picture and a white line around it, so they stand out over paint splashes and the wall. 0 and 0 turns it off.
- **Paint trail** (`features.paintTrail`): the flying ball leaves a row of light pixel-art circles in its colour on the wall,
  and they stay (`feel.paintTrailWidth`, `paintTrailGap`, `paintTrailStrength`, `paintTrailLighten`, `paintTrailPixel`). No explosions or force lines by default (`features.explosions`, `features.forceLines`).
- Optional short fading ribbon behind the ball: `features.ballTrail` (length `feel.trailLength`).
- Paint on the wall has two styles, both on by default and each with its own switch:
  - **Big splash** (`features.bigSplash`): Daniel's square splash. It lands in full colour, then over `feel.splashDryTime` seconds
    dries to a pale tint (`feel.splashDry`, 1 = no fading) that stays; big splashes on top of each other get no darker.
  - **Line splashes** (`features.pollock`, Jackson Pollock style): a broken bucket pours a little and flings long thin skeins of paint
    across the wall (`feel.skeins`, `feel.skeinLength`), some in black or white (`feel.blackAndWhite`), at full strength over the big
    splashes. The ball's paint trail becomes a thin wobbly drip (`feel.dripAmount`), and the wall can start as a faint drip painting
    (`features.pollockCanvas`).
- The board is a wall of one plain colour, `#ddd6cd`, with a wooden floor along the bottom
  (`assets/wall.png`, tiled sideways). Paint thrown at it stays: blots, spatter and drips running down.
- Most buckets sit faded. Targets (dark ring) and bonus buckets (gold star) glow, and any peg that is pulling or pushing the ball lights up
  (a faint tether for pull, a ripple for push).
- Particles: `feel.particles` multiplies every particle amount (4 = four times the old amount). Shards are mixed paint
  colours, white and gold, round drops and tumbling confetti; the ball leaves a sparkle trail; a win sets off fireworks
  (switch: `features.confetti`; off = one-colour drops).
- Every hit explodes: shockwave, flash, colour shards, light sparks and a paint splash that stays on the wall.
  The splash lands past the peg in the direction the ball was moving, by up to `feel.splashMaxShift` px
  (the full shift at `physics.maxSpeed`, less for a slower hit). `feel.splashPaint` multiplies how much paint each splash throws.
  A hit at `feel.bigSplashSpeed` px/s or faster throws a big splash (1.4 times the size).
  Targets, bonus pegs and combo hits explode bigger.

## Peg types
| `type` | Effect |
|---|---|
| `target` | 300 points (every bucket must be cleared to win, targets or not). |
| `normal` | Points. |
| `changer` | Points, and the ball takes this bucket's colour when it breaks (pulsing ring). |
| `bonus` | More points and +1 ball (gold star). |
| anything else | Treated as `normal`. |

## Scoring and stars
- dead bucket 0 · normal 100 · target 300 · bonus 500. Hitting a peg of the ball's own colour (hard: it pushes) scores ×2.
- **Combo** (`scoring.combo`, also on the settings panel, every number changeable): the more buckets one ball breaks
  in a single shot, the more each is worth. Defaults: from 3 hits every bucket ×2 (NICE), from 6 ×3 (GREAT),
  from 10 ×5 (AMAZING). At 15 hits: **JACKPOT** — everything this shot already scored is doubled, and so is every
  bucket after it (×2 on everything; with ×5 that is ×10 a bucket). Each tier shows a big banner, confetti, sound and
  shake. A new shot starts from ×1. The bar at the top shows hits, the current combo and how many hits to the next tier.
  Same-colour ×2 stacks on top.
- **Combo ping** (`features.comboTone`, volume `feel.comboToneVolume`; needs `features.sound` and `scoring.combo.enabled`): every bucket a shot breaks
  plays a short bell-like ping, and each ping is higher than the last: one semitone per hit (up to two octaves), with an extra lift at each
  tier and at the jackpot. A new shot starts again from the low ping. Switched off, the old plain blip plays instead.
- 10 balls per level. The moving tray at the bottom gives a free ball.
- **Result screen**: **RETRY**, **NEXT LEVEL** (after a win; **FINISH** on the last one) and **SAVE PICTURE** buttons.
- **Ending screen**: **FINISH** shows the total stars and best scores of the levels (tutorials not counted) and a **LEVEL SELECT** button.
- **Winning**: clear **every** bucket. The level ends the moment the last bucket breaks (the ball does not have to land).
  Out of balls with a bucket left = **LEVEL FAILED**, 0 stars.
- **Stars**: 1 = every bucket cleared, 2 and 3 = final score (with the leftover-ball bonus) of at least `stars.two` and
  `stars.three` times the level's base points (sum of every bucket's plain points; defaults ×3 and ×6). The goals are
  shown in the top bar and on the result screen.

## Keys
Hold and release to shoot (click, finger, or Enter) · Space / right-click: next colour · 1–9: pick a colour · hold ←/→ to turn the cannon (it takes over from the mouse until the mouse moves; speed `cannon.aimSpeed`), Enter to shoot ·
R: restart · N / P: next / previous level · Esc: back to the level select.

## What is fixed and what the level decides

**Fixed by the game (same in every level; numbers in `src/game-rules.js`):** gravity, ball and peg size,
same colour pushes / other colour pulls (range and strength), bounce, the ball taking a peg's colour,
3 colour changes per shot, 10 balls, the charged shot (min/max speed, charge time), the sliding cannon,
the moving tray (free ball), points, combo, star thresholds, what each peg type does, dead buckets.

**Decided by each level (Daniel's JSON, `docs/level-format.md`):** where every peg is, its colour and its type,
how many colours the level uses (`max_colors`), the lines (walls, funnels, ramps) and the dots (small round obstacles).

How this shapes level design:
- Changing a number in `src/game-rules.js` changes **every** level at once. Retune there first, then check each level still plays.
- The charged shot means the level controls *where* the ball can reach: a target placed low and far needs a
  full charge, one near the cannon a tap. Design shots that need a weak, a medium and a strong shot.
- Walls (lines and dots) are the only permanent obstacles now. Every bucket must be cleared.
- Without `mid_flight_color` the player only chooses the starting colour; after that **the changer buckets steer the ball's colour**. Put a
  changer where its colour makes the route to the next buckets (pull) possible, or where it pushes the ball away
  from a bucket of its own colour. Mark about 1 in 4 coloured buckets as `changer` (type in the level file / editor).

The game opens on the level select: one card per playable file in `src/levels/` (sorted by file name), with a
preview and the best stars and score on this device. Click a card, or use the arrow keys and Enter.

## Tutorials
Three levels teach the game by doing (`"tutorial"` in the level file, steps in `src/game/lesson.js`): each step shows one
short line and its own buckets, and nothing moves on until the player does what it asks.
The line names the control for the device (right-click on a computer, tap on a phone). Once a shot empties the board the
next step starts at once. Balls never run out, and
finishing one gives 3 stars (no leftover-ball bonus, no score goals).
- **basics** (first level): shoot; pick blue; another colour pulls; your own colour pushes; a ringed bucket repaints
  you; hitting a bucket pauses gravity. A browser that has not won it opens straight into it, and the level list stays closed until it is won.
- **walls** (after level 2): two flat wooden walls, then the same walls turn bouncy (pink), to feel both.
- **midflight**: the ball stops in the air until you switch to blue, then a step to switch freely.

## Phones and tablets
- The game takes the shape of the screen and fills it. Upright: cannon at the top, the level right under it, the catcher,
  the score large in the free space, and big colour buttons in a row at the bottom. Sideways: the board in the middle,
  colour buttons in a column at the left. Turning the phone starts the same level again in the new shape.
- The colour buttons are inside the game: tapping one only changes the colour, it never charges or shoots.
- Shooting: hold a finger to aim (the cannon points at the finger) while the power runs **up and down**
  (`physics.chargeStyle`: 'auto' = bounce on phones, fill on computers; 'fill'; 'bounce'; speed `physics.bounceTime`,
  1.1 s from empty to full); let go to shoot.
- ⚙ settings and full screen sit in the bottom right corner; the settings open as a sheet.
- Level select: 2 big cards a row, drag to scroll, tap to play. No page scroll/zoom/selection under the game;
  sound starts on the first touch; at most 1800 particles alive at once.

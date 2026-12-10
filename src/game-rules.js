// =====================================================================================================
//  GAME RULES: the one file that decides how the game plays.
//
//  Physics, colour forces, what counts and what doesn't, and how much each thing is worth.
//  Every number the game uses for its rules comes from here. Nothing else needs to change.
//  Edit a value, save, and `npm run dev` reloads the game with it. Explained in docs/game-rules.md.
// =====================================================================================================

export const RULES = {
  // ---- 1. Physics ----------------------------------------------------------------------------------
  physics: {
    gravity: 200,          // px/s² pulling the ball down
    // low gravity after a hit (switch: features.lowGravityOnHit): touching a bucket drops gravity to its minimum,
    // holds it there, then brings it back up to normal gradually. Every new touch starts again from the minimum.
    // Empty (dead) buckets do not do it.
    lowGravityMin: 0.1,    // the lowest gravity, as a share of normal gravity (0.1 = a tenth, 0 = none, 1 = no change)
    lowGravityHold: 1.5,   // seconds gravity stays at the minimum
    lowGravityReturn: 1,   // seconds it then takes to climb back to normal (0 = jumps back at once)
    // charged shot: hold the mouse / finger / Enter; the longer you hold, the harder the shot
    launchMin: 100,        // launch speed of a quick tap, px/s
    launchMax: 500,       // launch speed of a full charge, px/s
    chargeTime: 1.1,       // seconds of holding for a full charge
    chargeStyle: 'auto',   // 'fill': power climbs to full and stays · 'bounce': power runs up and down while you hold,
                           //   let go at the right moment · 'auto': bounce on phones, fill on computers
    bounceTime: 1.1,      // 'bounce': seconds from empty to full (then back down as fast)
    maxSpeed: 400,        // speed cap, px/s (keeps the ball from passing through pegs)
    ballRadius: 10,        // px
    pegRadius: 13,         // px; the level only gives peg centres
    wallThickness: 32,     // px; level lines (also the size of one wall.png block)
    dotRadius: 8,          // px; level dots (small round walls)
    pegBounce: 0.1,        // bounce off a peg: 1 = perfect, 0 = stops dead
    wallBounce: 0.5,       // bounce off level lines and dots of type "normal"
    bouncyBounce: 1,       // bounce off level lines and dots of type "bouncy"
    edgeBounce: 0.5,       // bounce off the screen sides and the ceiling
  },

  // ---- 2. Colour forces ----------------------------------------------------------------------------
  // How a coloured peg moves the ball before it touches it. Neutral pegs (colour 0) never do.
  colorForce: {
    enabled: true,           // false = no pull or push at all, plain bouncing game
    sameColor: 'push',       // what a peg of the ball's own colour does: 'push' | 'pull' | 'none'
    differentColor: 'pull',  // what a peg of another colour does:      'push' | 'pull' | 'none'
    // Force factor (0..1) when a peg of colour B acts on a ball of colour A: differences[A][B]. It scales the
    // force and both caps. A ball and peg of the same colour always use 1. A pair not listed also uses 1.
    differences: {
      1: { 2: 1, 3: 1, 4: 1 },
      2: { 1: 1, 3: 1, 4: 1 },
      3: { 1: 1, 2: 1, 4: 1 },
      4: { 1: 1, 2: 1, 3: 1 },
    },
    pullRange: 205,          // px; a pulling peg further away than this does nothing
    pushRange: 100,          // px; a pushing peg further away than this does nothing
    strength: 3e6,           // overall strength; falls off with distance²
    softening: 210,          // keeps the force finite very close to a peg
    maxPull: 2000,           // strongest possible pull, px/s²
    maxPush: 400,            // strongest possible push, px/s²
  },

  // ---- 3. The ball ---------------------------------------------------------------------------------
  ball: {
    perLevel: 10,            // balls at the start of a level
    afterHit: 'peg',         // the ball's new colour after it breaks a colour-changer bucket (switch: features.colorChangeAfterHit):
                             //   'peg'    = the bucket's colour     'next' = the next colour in the level
                             //   'random' = any other colour        'keep' = no change
    stuckSeconds: 1.2,       // a ball slower than 35 px/s this long gets nudged free
  },

  // ---- 4. Peg types: what counts and how much ------------------------------------------------------
  // Keys are the "type" values in the level files (docs/level-format.md). A type not listed uses "default".
  //   points          points for breaking it
  //   hits            hits needed to break it (1 = the first hit breaks it)
  //   mustClear       the level is won when every mustClear peg is broken
  //   extraBalls      balls given when it breaks
  //   countsForStars  (no longer used: the level is won by clearing every bucket, stars come from the score)
  //   changesColor    breaking it turns the ball into this bucket's colour (switch: features.colorChangeAfterHit).
  //                   Other buckets never change the ball's colour: the level is built around the changers.
  pegTypes: {
    normal:  { points: 100, hits: 1, mustClear: false, extraBalls: 0, countsForStars: true },
    target:  { points: 300, hits: 1, mustClear: true,  extraBalls: 0, countsForStars: true },
    bonus:   { points: 500, hits: 1, mustClear: false, extraBalls: 1, countsForStars: true },
    changer: { points: 100, hits: 1, mustClear: false, extraBalls: 0, countsForStars: true, changesColor: true },
    default: { points: 100, hits: 1, mustClear: false, extraBalls: 0, countsForStars: true },
  },

  // ---- 5. Neutral pegs (colour 0) ------------------------------------------------------------------
  neutral: {
    deadBuckets: false,      // true: a neutral peg that is not must-clear and gives no balls (e.g. "normal") is an
                             //   empty bucket that never breaks (an obstacle). Playtest: off, an empty bucket is a
                             //   regular bucket (no force, no colour, breaks on the first hit).
    pointsMultiplier: 0.5,   // the neutral pegs that do break (neutral targets / bonus) give this share of points
    countsForStars: true,    // false = neutral pegs are left out of the stars share
  },

  // ---- 6. Scoring ----------------------------------------------------------------------------------
  scoring: {
    sameColorMultiplier: 2,  // breaking a peg of the ball's own colour (it pushes, so it is harder)
    // Combo: the more buckets one ball breaks in a single shot, the more each one is worth.
    // Tiers by hits in this shot. From tierN hits on, every bucket scores × tierN multiplier (the highest tier reached).
    // At jackpot hits: JACKPOT — everything this shot already scored is multiplied by the jackpot multiplier
    // (×7 with the default setting), and so is every bucket after it. A new shot starts from ×1 again.
    combo: {
      enabled: true,         // false = no combo, every bucket scores its plain points
      tier1Hits: 3,  tier1Multiplier: 2,   // "NICE"
      tier2Hits: 6,  tier2Multiplier: 3,   // "GREAT"
      tier3Hits: 10, tier3Multiplier: 5,   // "AMAZING"
      jackpotHits: 15, jackpotMultiplier: 7, // "JACKPOT": × on the whole shot (0 hits = no jackpot)
    },
    leftoverBallPoints: 1000,// points for every ball left when the level is won
  },

  // ---- 7. Winning and stars ------------------------------------------------------------------------
  // The level is won when EVERY bucket is broken (the moment the last one breaks, the level ends). Out of balls
  // with a bucket left = failed, 0 stars. Win = 1 star. Stars 2 and 3: final score (with the leftover-ball bonus)
  // at least this many times the level's base points (the sum of every bucket's plain points).
  stars: { two: 3, three: 6 },

  // ---- 8. Cannon and catcher -----------------------------------------------------------------------
  cannon: {
    sweep: 300,              // px the cannon slides left/right of centre (0 = fixed cannon)
    speed: 0.55,             // slide speed
    aimSpeed: 1.6,           // how fast the arrow keys turn the cannon (radians per second)
  },
  catcher: {
    enabled: true,           // the moving paint tray at the bottom
    width: 110,              // px
    freeBalls: 1,            // balls given for catching the ball
  },

  // ---- 9. Features: switch each part of the game on or off --------------------------------------------
  // (also on the settings panel beside the game; the panel's "copy" button gives this file back with your values)
  features: {
    cannon: true,            // show the paint brush that shoots (pictures: paints below). off: only the ball and the aim dots
    colorChangeAfterHit: true, // the ball changes colour when it breaks a colour-changer bucket (type "changer"; how: ball.afterHit)
    lowGravityOnHit: true,   // touching a bucket weakens gravity for a few seconds (physics.lowGravityMin, lowGravityHold, lowGravityReturn)
    chargedShot: true,       // hold to charge, let go to shoot. off: a click shoots at once, at the middle speed
    movingCannon: false,      // the cannon slides along the top. off: it stays in the middle
    slowmoLastTarget: true,  // slow motion when the ball nears the last target
    explosions: false,       // shockwave + paint particles when a bucket breaks (off: only Daniel's splash)
    confetti: false,         // colourful look: hits throw mixed paint colours, white, gold and confetti; sparkle trail;
                             //   a bigger burst from the cannon the harder the shot; fireworks on a win (off: one-colour drops)
    paintOnWall: true,       // paint splashes stay on the wall
    paintTrail: true,        // the flying ball paints a line of its colour on the wall, all the way, and it stays
    ballTrail: false,        // a short fading ribbon behind the ball (does not stay)
    bigSplash: true,         // a hit bucket throws Daniel's big square splash, which dries pale
    pollock: true,           // line splashes (Jackson Pollock): a hit bucket also flings long thin skeins of paint, over the big splash
    pollockCanvas: true,     // with pollock: the wall starts with a faint drip painting
    forceLines: true,        // pulling buckets show a line to the ball, pushing ones a ripple
    scorePopups: true,       // floating "+points" numbers
    screenShake: false,       // the screen shakes on shots and big hits
    sound: true,             // beeps
    comboTone: true,         // each bucket of a combo plays a short ping, each one higher than the last (off = the old plain blip)
    pixelLook: false,         // light pixel-art look: crisp sprites, paint and particles in small square blocks
  },

  // ---- 10. Feel -------------------------------------------------------------------------------------
  feel: {
    comboToneVolume: 0.12,   // loudness of the combo ping (0 = silent)
    lastTargetSlowmo: 0.3,   // time speed when the ball nears the last mustClear peg (1 = off)
    slowmoRadius: 130,       // px
    pegSprite: 34,           // drawn size of each paint bucket, px
    particles: 4,            // amount of paint particles in explosions and spatter in Daniel's splash (1 = few, 4 = lots)
    paintOnWall: 1,          // how strong the paint left on the wall shows (0 = none, 1 = full); low keeps the board readable
    splashDry: 0.3,          // big splash: how strong it stays once dry (1 = stays full colour); low keeps the board readable
    splashDryTime: 1,        // big splash: seconds from full colour to dry (0 = pale at once)
    pixelSize: 3,            // block size of the pixel look, px (2 = fine, 6 = chunky)
    outlineBlack: 1,         // outline around the ball and the buckets: width of the black line next to the picture, px
    outlineWhite: 2,         //   and of the white line around that, px (0 and 0 = no outline); both keep them readable over paint
    trailLength: 22,         // ball trail: how many recent positions it shows (longer = longer trail)
    skeins: 4,               // Pollock: lines of paint flung from each broken bucket
    skeinLength: 160,        // Pollock: average length of a flung line, px
    paintTrailWidth: 10,     // px; size of each paint dot the ball leaves behind it
    paintTrailGap: 18,       // px between dots (smaller = closer to a line)
    paintTrailStrength: 0.45,// how strong the dots show (0 = invisible, 1 = full paint)
    paintTrailLighten: 0.35, // how much lighter than the ball's colour (0 = same, 1 = white)
    paintTrailPixel: 2,      // px; the dots are pixel-art circles made of blocks this big (0 = smooth circles)
    dripAmount: 0.6,         // Pollock: how much the flying ball drips (0 = none, 1 = a continuous line)
    blackAndWhite: 0.25,     // Pollock: share of the paint that is black or white instead of the bucket's colour
    splashPaint: 10,        // amount of paint in each hit's splash (1 = the original amount, 2 = double)
    bigSplashSpeed: 700,     // px/s; a hit at least this fast throws a big splash (1.4 times the size)
    splashMaxShift: 100,     // px the paint splash lands past the peg, in the ball's direction, at full speed;
                             //   the actual shift = splashMaxShift × (impact speed / physics.maxSpeed)
  },

  // ---- 10. Paint buckets ---------------------------------------------------------------------------
  // Colour ID (the "color" in level files) → its bucket picture and its brush picture (the shooter) in assets/, and
  // its paint colour (sampled from the paint in the bucket picture). color: null = empty bucket, no paint, so hitting it throws no splash.
  // A level's max_colors can be at most the highest ID here.
  paints: {
    0: { asset: 'bucket_blank_0001.png',  brush: 'brash_blank_0001.png',  color: null },
    1: { asset: 'bucket_red_0001.png',    brush: 'brash_red_0001.png',    color: '#ca0101' },
    2: { asset: 'bucket_blue_0001.png',   brush: 'brash_blue_0001.png',   color: '#002b9c' },
    3: { asset: 'bucket_yellow_0001.png', brush: 'brash_yellow_0001.png', color: '#ffb92e' },
    4: { asset: 'bucket_green_0001.png',  brush: 'brash_green_0001.png',  color: '#519320' },
  },
};

// The rule for a peg type ("default" for a type not listed above)
export const pegRule = type => RULES.pegTypes[type] ?? RULES.pegTypes.default;
// The paint bucket for a colour ID (the empty bucket, 0, for an ID not listed above)
export const paintRule = id => RULES.paints[id] ?? RULES.paints[0];
// Highest colour ID that has a bucket
export const MAX_PAINT = Math.max(...Object.keys(RULES.paints).map(Number));

// Game rules and tuning. Every number a designer may want to change lives here.

export const R = {
  gravity: 900,        // px/s² pulling the ball down
  // charged shot: hold the mouse / finger / Enter; the longer you hold, the harder the shot
  launchMin: 360,      // launch speed of a quick tap, px/s
  launchMax: 1100,     // launch speed of a full charge, px/s
  chargeTime: 1.1,     // seconds of holding for a full charge
  maxSpeed: 1150,      // speed cap, px/s
  ballR: 10,           // ball radius
  pegR: 13,            // peg radius (the level only gives peg centres)
  lineW: 6,            // wall thickness
  // colour forces: same colour pushes, a different colour pulls,
  // and the more different the two colours are, the harder the pull
  pullRange: 170,      // coloured pegs affect the ball within this distance
  pullK: 6e6,          // strength (falls off with distance²)
  pullMax: 2400,       // max pull acceleration, for the most different colour
  pushMax: 700,        // max push acceleration; keep below gravity or the ball can hover
  diffMin: 0.45,       // pull factor for the least different colour pair (most different = 1)
  bounce: 0.75,        // restitution off pegs
  wallBounce: 0.8,     // restitution off walls (level lines)
  takeColor: true,     // the ball takes the colour of each coloured peg it hits
  balls: 10,           // balls per level
  flipsPerShot: 3,     // colour changes allowed during one shot
  // dead buckets: a neutral (colour 0) peg of type "normal" is an empty bucket. It has no colour and no
  // force, gives no points, does not change the ball, and is NOT used up: it stays and only bounces.
  // Neutral targets and bonus pegs are still normal pegs that vanish when hit.
  deadStays: true,
  pts: { neutral: 0, normal: 100, target: 300, bonus: 500, sameColorMult: 2 },
  comboEvery: 5,       // every N hits in one shot raises the multiplier
  comboMax: 5,
  starAt: [0.7, 0.95], // share of all pegs cleared for star 2 and star 3 (star 1 = all targets cleared)
  stuckSeconds: 1.2,   // ball slower than 35 px/s this long gets a nudge
  lastSlowmo: 0.3,     // time scale near the last target
  cannonSweep: 300,    // how far the cannon slides left/right of the centre (0 = fixed)
  cannonSpeed: 0.55,   // cannon slide speed (radians of the sweep per second)
  fx: 4,               // particle amount multiplier (1 = the old amount)
  pegSprite: 34,       // drawn size of each peg's paint bucket, px (assets/bucket-red.png is 64×64)
};

// Screen geometry. Levels are scaled uniformly into AREA and centred (docs/level-format.md).
export const W = 1000, H = 920;
export const LX = W / 2, LY = 112;           // launcher centre (it slides, see cannonSweep)
export const BY = H - 70, BW = 110;          // paint tray (free-ball catcher) line and width
export const AREA = { x: 20, y: 150, w: 960, h: 650 };
export const NAME = 'SPLATTER';             // the game's name
export const FONT = 'Rubik, "Arial Black", sans-serif';

// Game rules and tuning. Every number a designer may want to change lives here.
// Levels can override `balls` and `stars` per level (see docs/LEVEL-FORMAT.md).

export const R = {
  gravity: 900,        // px/s² pulling the ball down
  launch: 640,         // launch speed, px/s
  maxSpeed: 1100,      // speed cap, px/s
  ballR: 9,            // ball radius
  pegR: 12,            // peg radius (levels must keep pegs this far apart)
  pullRange: 150,      // black/white pegs affect the ball within this distance
  pullK: 6e6,          // strength of pull/push (falls off with distance²)
  pullMax: 2200,       // max pull acceleration (opposite colour)
  pushMax: 650,        // max push acceleration (same colour); keep below gravity or the ball can hover
  bounce: 0.72,        // restitution off pegs
  balls: 10,           // default balls per level
  flipsPerShot: 3,     // colour flips allowed during one shot
  pts: { n: 10, opposite: 100, same: 250 },
  comboEvery: 5,       // every N hits in one shot raises the multiplier
  comboMax: 5,
  stars: [4500, 7500], // default score for star 2 and star 3 (star 1 = board cleared)
  stuckSeconds: 1.2,   // ball slower than 35 px/s this long → clear what it rests on
  lastPegSlowmo: 0.3,  // time scale near the last target
};

// Board geometry (levels use these coordinates)
export const W = 800, H = 900;
export const LX = W / 2, LY = 52;          // launcher
export const BY = H - 34, BW = 120;        // bucket line and width
export const PLAY = { top: 110, bottom: H - 80 }; // pegs must sit between these y values

export const COLORS = { INK: 0x141414, PAPER: 0xf4f1ea, CARD: 0xa8a39a, NEU: 0x6f6a62, GOLD: 0xffc93c };
export const FONT = '"Archivo Black", Impact, sans-serif';

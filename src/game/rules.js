// Screen layout, plus R: a flat view of src/game-rules.js for the rest of the code.
// The rules themselves live ONLY in src/game-rules.js; do not add numbers here.
import { RULES } from '../game-rules.js';

const P = RULES.physics, F = RULES.colorForce;
export const R = {
  gravity: P.gravity, launchMin: P.launchMin, launchMax: P.launchMax, chargeTime: P.chargeTime, maxSpeed: P.maxSpeed, ballR: P.ballRadius, pegR: P.pegRadius,
  lineW: P.wallThickness, bounce: P.pegBounce, wallBounce: P.wallBounce, edgeBounce: P.edgeBounce,
  pullRange: F.range, balls: RULES.ball.perLevel, takeColor: RULES.ball.takesPegColor,
  flipsPerShot: RULES.ball.colorChangesPerShot, stuckSeconds: RULES.ball.stuckSeconds,
  cannonSweep: RULES.cannon.sweep, cannonSpeed: RULES.cannon.speed,
  lastSlowmo: RULES.feel.lastTargetSlowmo, slowmoRadius: RULES.feel.slowmoRadius, pegSprite: RULES.feel.pegSprite,
  fx: RULES.feel.particles, splashShift: RULES.feel.splashMaxShift, splashPaint: RULES.feel.splashPaint, bigSplashSpeed: RULES.feel.bigSplashSpeed,
};

// Screen geometry. Levels are scaled uniformly into AREA and centred (docs/level-format.md).
export const W = 1000, H = 920;
export const LX = W / 2, LY = 112;           // launcher centre (it slides, see cannonSweep)
export const BY = H - 70, BW = RULES.catcher.width; // paint tray (free-ball catcher) line and width
export const AREA = { x: 20, y: 150, w: 960, h: 650 };
export const NAME = 'SPLATTER';             // the game's name
export const FONT = 'Rubik, "Arial Black", sans-serif';

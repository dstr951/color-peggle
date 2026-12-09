// Screen layout, plus R: a flat view of src/game-rules.js for the rest of the code.
// The rules themselves live ONLY in src/game-rules.js; do not add numbers here.
import { RULES } from '../game-rules.js';

// R is rebuilt by syncR() whenever the settings panel changes a value, so changes apply while playing.
export const R = {};
export function syncR() {
  const P = RULES.physics, F = RULES.colorForce, X = RULES.features, E = RULES.feel;
  Object.assign(R, {
    gravity: P.gravity, lowG: X.lowGravityOnHit, lowGMin: P.lowGravityMin, lowGHold: P.lowGravityHold, lowGReturn: P.lowGravityReturn, launchMin: P.launchMin, launchMax: P.launchMax, chargeTime: P.chargeTime, maxSpeed: P.maxSpeed,
    ballR: P.ballRadius, pegR: P.pegRadius, lineW: P.wallThickness, bounce: P.pegBounce, wallBounce: P.wallBounce, edgeBounce: P.edgeBounce,
    pullRange: F.pullRange, pushRange: F.pushRange, balls: RULES.ball.perLevel,
    stuckSeconds: RULES.ball.stuckSeconds,
    cannonSweep: X.movingCannon ? RULES.cannon.sweep : 0, cannonSpeed: RULES.cannon.speed,
    lastSlowmo: X.slowmoLastTarget ? E.lastTargetSlowmo : 1, slowmoRadius: E.slowmoRadius, pegSprite: E.pegSprite, outlineBlack: E.outlineBlack, outlineWhite: E.outlineWhite,
    fx: X.explosions ? E.particles : 0, paintOnWall: X.paintOnWall ? E.paintOnWall : 0,
    splashShift: E.splashMaxShift, splashPaint: E.splashPaint, bigSplashSpeed: E.bigSplashSpeed,
    bw: RULES.catcher.width, px: X.pixelLook ? Math.max(1, Math.round(E.pixelSize)) : 0,
  });
}
syncR();

// Screen geometry. Levels are scaled uniformly into AREA and centred (docs/level-format.md).
export const W = 1000, H = 920;
export const LX = W / 2, LY = 112;           // launcher centre (it slides, see cannonSweep)
export const BY = H - 70;                     // paint tray (free-ball catcher) line; its width is R.bw
export const AREA = { x: 20, y: 150, w: 960, h: 650 };
export const NAME = 'SPLATTER';
// a phone or tablet (finger, no mouse): bigger buttons and text, shorter hints, fewer particles on screen at once
export const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;             // the game's name
export const FONT = 'Rubik, "Arial Black", sans-serif';

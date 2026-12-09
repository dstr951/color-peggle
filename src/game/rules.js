// Screen layout, plus R: a flat view of src/game-rules.js for the rest of the code.
// The rules themselves live ONLY in src/game-rules.js; do not add numbers here.
import { RULES } from '../game-rules.js';

// R is rebuilt by syncR() whenever the settings panel changes a value, so changes apply while playing.
export const R = {};
export function syncR() {
  const P = RULES.physics, F = RULES.colorForce, X = RULES.features, E = RULES.feel;
  Object.assign(R, {
    gravity: P.gravity, lowG: X.lowGravityOnHit, lowGMin: P.lowGravityMin, lowGHold: P.lowGravityHold, lowGReturn: P.lowGravityReturn, launchMin: P.launchMin, launchMax: P.launchMax, chargeTime: P.chargeTime, maxSpeed: P.maxSpeed,
    ballR: P.ballRadius, pegR: P.pegRadius, lineW: P.wallThickness, bounce: P.pegBounce, wallBounce: P.wallBounce, bouncyBounce: P.bouncyBounce, dotR: P.dotRadius, edgeBounce: P.edgeBounce,
    pullRange: F.pullRange, pushRange: F.pushRange, balls: RULES.ball.perLevel,
    stuckSeconds: RULES.ball.stuckSeconds,
    cannonSweep: X.movingCannon ? RULES.cannon.sweep : 0, cannonSpeed: RULES.cannon.speed, aimSpeed: RULES.cannon.aimSpeed,
    lastSlowmo: X.slowmoLastTarget ? E.lastTargetSlowmo : 1, slowmoRadius: E.slowmoRadius, pegSprite: E.pegSprite, outlineBlack: E.outlineBlack, outlineWhite: E.outlineWhite,
    fx: X.explosions ? E.particles : 0, paintOnWall: X.paintOnWall ? E.paintOnWall : 0,
    splashShift: E.splashMaxShift, splashPaint: E.splashPaint, splashDry: E.splashDry, splashDryTime: E.splashDryTime, bigSplashSpeed: E.bigSplashSpeed,
    bw: RULES.catcher.width, px: X.pixelLook ? Math.max(1, Math.round(E.pixelSize)) : 0,
  });
}
syncR();

export const NAME = 'Pollakrity ';             // the game's name
// a phone or tablet (finger, no mouse): bigger buttons and text, shorter hints, fewer particles on screen at once
export const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

// Screen geometry. Levels are scaled uniformly into AREA and centred (docs/level-format.md).
// Computer: 1028 high and as wide as the window (at least 1260), see fitWidth(); the level keeps its size, centred. Phone/tablet: the game takes the shape of the screen, so it fills it —
//   upright (PORTRAIT): taller, cannon at the top, the colour buttons in a row at the bottom;
//   sideways: wider, the board in the middle and the colour buttons in a column at the left.
// The play field (walls the ball bounces off): FIELD.x0 .. FIELD.x1, the whole board on computers, 1000 wide on phones.
const vw = typeof innerWidth === 'number' ? innerWidth : 1000, vh = typeof innerHeight === 'number' ? innerHeight : 920;
export const PORTRAIT = TOUCH && vh > vw * 1.15;
const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
// The top stats bar (title, score, balls, level, colour picker) sits inside a wooden frame HUD_H tall; the cannon starts below it.
// The board keeps its old size: everything below the bar is the old layout moved down by SHIFT.
// Frame border is 24px; content keeps 12px more padding inside it, in three rows (see ROW in scene.js).
export const HUD_H = TOUCH ? 190 : 158;
export const LY = HUD_H + 62;                // launcher centre (it slides, see cannonSweep); the charge meter arcs 56px above it
const SHIFT = LY - 112;
const FW = TOUCH ? 1000 : 1260;              // base width the level is scaled into (computers: also the narrowest board)
export let W = TOUCH && !PORTRAIT ? clamp((920 + SHIFT) * vw / vh, 1000, 2100) : FW;
export const H = PORTRAIT ? clamp(1000 * vh / vw, 920, 2200) : 920 + SHIFT;
export const FIELD = { x0: (W - FW) / 2, x1: (W + FW) / 2 };
export let LX = W / 2;
export const UI_H = PORTRAIT ? 190 : 0;      // bottom strip for the colour buttons (phone upright)
export const BY = H - 70 - UI_H;             // paint tray (free-ball catcher) line; its width is R.bw
export const AREA = { x: FIELD.x0 + 20, y: 150 + SHIFT, w: FW - 40, h: BY - 70 - 150 - SHIFT };
// Computers: the width the board should have to fill the space the game has now (the window beside the settings panel)
export function screenWidth() {
  const el = TOUCH || typeof document === 'undefined' ? null : document.getElementById('game');
  return el?.clientWidth && el.clientHeight ? clamp(H * el.clientWidth / el.clientHeight, FW, 4000) : W;
}
// Takes that width. Call only between plays (levels.js fitScreen): what is already on the board does not move by itself.
export function fitWidth() {
  const w = screenWidth();
  if (w === W) return false;
  W = w; LX = W / 2; FIELD.x0 = 0; FIELD.x1 = W; AREA.x = (W - AREA.w) / 2;
  return true;
}
// Big colour buttons inside the game (phones): positions for n colours, or null = the small picker at the top left
export function colorButtons(n) {
  if (!TOUCH || !n) return null;
  if (PORTRAIT) {
    const s = Math.min(130, (W - 80) / n - 20), y = H - UI_H / 2 - 10, gap = s + 26;
    return Array.from({ length: n }, (_, i) => ({ x: W / 2 + (i - (n - 1) / 2) * gap, y, s }));
  }
  const room = FIELD.x0; if (room < 120) return null;
  const s = Math.min(130, room - 40, (H - 120) / n - 24), gap = s + 24, x = room / 2;
  return Array.from({ length: n }, (_, i) => ({ x, y: H / 2 + 30 + (i - (n - 1) / 2) * gap, s }));
}
export const FONT = 'Rubik, "Arial Black", sans-serif';

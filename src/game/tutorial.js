// Tutorial overlay shown when a level is entered from the level select (not on R / N / P, nor after finishing a level).
// It runs on top of the paused play scene: white text + icons on a see-through black sheet. Click / tap / any key = next page.
// To add a screen, add an entry to PAGES (or TOUCH_PAGES for phones). `draw(g, cx, cy, t)` paints its picture; it is
// called again every frame with the time t in seconds, so a page can move. `texts` are [dx, dy, text] from the centre.
import Phaser from 'phaser';
import { W, H, FONT, TOUCH } from './rules.js';
import { KEY } from './scene.js';
import { colorOf } from './colors.js';
import { RULES } from '../game-rules.js';

const SHEET = { color: 0x000000, alpha: 0.78 };
const WHITE = 0xffffff;

// A computer mouse seen from above at (cx, cy); the button named in `hot` ('left' | 'right') is filled white.
function drawMouse(g, cx, cy, hot) {
  const w = 150, h = 230, x = cx - w / 2, y = cy - h / 2, split = y + 92;
  g.lineStyle(6, WHITE, 1);
  if (hot) {
    g.fillStyle(WHITE, 1);
    g.beginPath();
    if (hot === 'left') { g.moveTo(x, split); g.lineTo(x, y + 60); g.arc(x + 60, y + 60, 60, Math.PI, Math.PI * 1.5); g.lineTo(cx, y); g.lineTo(cx, split); }
    else { g.moveTo(cx, split); g.lineTo(cx, y); g.lineTo(x + w - 60, y); g.arc(x + w - 60, y + 60, 60, -Math.PI / 2, 0); g.lineTo(x + w, split); }
    g.closePath().fillPath();
  }
  g.strokeRoundedRect(x, y, w, h, { tl: 60, tr: 60, bl: 50, br: 50 });
  g.lineBetween(x, split, x + w, split);   // button line
  g.lineBetween(cx, y, cx, split);         // between the buttons
  g.strokeRoundedRect(cx - 7, y + 108, 14, 34, 7);   // wheel
}

// Page 2: a peg of the ball's colour and a peg of another colour, each with a ball flying past it and bending away
// (push) or towards it (pull), as RULES.colorForce says. The words follow the rules too.
const FORCE_WORD = { push: 'pushes it away', pull: 'pulls it in', none: 'does nothing' };
function drawForce(g, cx, cy, t, pegColor, kind) {
  const ballColor = colorOf(1), peg = colorOf(pegColor), range = kind === 'pull' ? 105 : 80;
  g.lineStyle(3, WHITE, 0.25).strokeCircle(cx, cy, range);                       // where the force reaches
  g.fillStyle(peg, 1).fillCircle(cx, cy, 26); g.lineStyle(4, WHITE, 1).strokeCircle(cx, cy, 26);
  const k = (t % 2.2) / 2.2, y = cy - 190 + k * 380;                              // the ball falls past the peg
  const near = Math.exp(-(((y - cy) / 95) ** 2)), side = kind === 'push' ? 1 : kind === 'pull' ? -1 : 0;
  const bendAt = yy => side * 70 * (1 / (1 + Math.exp(-(yy - cy) / 40)));        // grows as it passes the peg
  const x0 = cx + 55, path = yy => x0 + bendAt(yy) * (kind === 'pull' ? 0.75 : 1);
  for (let i = 1; i <= 10; i++) { const yy = y - i * 16; if (yy > cy - 200) g.fillStyle(ballColor, 0.5 - i * 0.045).fillCircle(path(yy), yy, 13 - i * 0.7); }
  const bx = path(y);
  g.fillStyle(ballColor, 1).fillCircle(bx, y, 15); g.lineStyle(3, WHITE, 1).strokeCircle(bx, y, 15);
  if (side && near > 0.25) { // arrow from the ball: away from the peg (push) or to it (pull)
    const dx = bx - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1, ux = dx / d * side, uy = dy / d * side;
    const L = 30 + 30 * near, sx = bx + ux * 20, sy = y + uy * 20, ex = sx + ux * L, ey = sy + uy * L;
    g.lineStyle(5, WHITE, near).lineBetween(sx, sy, ex, ey);
    g.fillStyle(WHITE, near).fillTriangle(ex + ux * 12, ey + uy * 12, ex - uy * 9, ey + ux * 9, ex + uy * 9, ey - ux * 9);
  }
}
// Page 3: the tray sliding along the bottom, a ball dropping into it, "+1".
function drawTray(g, cx, cy, t) {
  const w = 150, tx = cx + Math.sin(t * 1.3) * 190, ty = cy + 90, k = (t % 1.6) / 1.6, fall = cy - 170 + k * 260;
  g.lineStyle(3, WHITE, 0.25).lineBetween(cx - 290, ty + 34, cx + 290, ty + 34);
  if (fall < ty) g.fillStyle(colorOf(2), 1).fillCircle(tx, fall, 16).lineStyle(3, WHITE, 1).strokeCircle(tx, fall, 16);
  g.fillStyle(TRAY.body, 1).fillRoundedRect(tx - w / 2, ty, w, 32, 9);
  g.fillStyle(TRAY.rim, 1).fillRoundedRect(tx - w / 2 + 7, ty, w - 14, 9, 4);
  g.lineStyle(3, WHITE, 0.9).strokeRoundedRect(tx - w / 2, ty, w, 32, 9);
}
export const TRAY = { body: 0x2a2826, rim: 0x6b6762 }; // dark grey tray, also used by the play scene

const forcePage = () => {
  const F = RULES.colorForce, same = F.enabled ? F.sameColor : 'none', diff = F.enabled ? F.differentColor : 'none';
  return {
    texts: [[0, -300, 'Buckets push and pull your ball'], [-260, 250, `Same color\n${FORCE_WORD[same]}`], [260, 250, `Other color\n${FORCE_WORD[diff]}`]],
    draw: (g, cx, cy, t) => { drawForce(g, cx - 300, cy, t, 1, same); drawForce(g, cx + 220, cy, t + 1.1, 2, diff); },
  };
};
const trayPage = () => ({
  texts: [[0, -300, 'The tray at the bottom'], [0, 230, `It slides from side to side.\nLand your ball in it for ${RULES.catcher.freeBalls === 1 ? 'a free ball' : RULES.catcher.freeBalls + ' free balls'}!`]],
  draw: drawTray, wide: true,
});

// Page: only a bucket with a ring changes your color (to its own); the colour can't be changed in flight
const changerPage = () => ({
  texts: [[0, -300, 'Ringed buckets change your color'], [0, 230, 'Break one and the ball takes its color.\nClear every bucket to win!']],
  draw: (g, cx, cy, t) => {
    const pulse = Math.sin(t * 5) * 1.5, c = colorOf(3);
    g.fillStyle(c, 1).fillCircle(cx, cy, 26); g.lineStyle(5, WHITE, 1).strokeCircle(cx, cy, 36 + pulse); g.lineStyle(3, c, 1).strokeCircle(cx, cy, 36 + pulse);
    const k = (t % 2.2) / 2.2, y = cy - 170 + k * 170, hit = y >= cy - 40;
    const bx = hit ? cx + 90 : cx, by = hit ? cy - 30 : y;
    g.fillStyle(hit ? c : colorOf(1), 1).fillCircle(bx, by, 15).lineStyle(3, WHITE, 1).strokeCircle(bx, by, 15);
  },
});

const PAGES = () => [
  { texts: [[-330, 0, 'Left click to shoot,\nhold for a stronger shot'], [330, 0, 'Right click to pick a color\nbefore the shot']], draw: (g, cx, cy) => drawMouse(g, cx, cy, null) },
  forcePage(),
  changerPage(),
  ...(RULES.catcher.enabled ? [trayPage()] : []),
];
const TOUCH_PAGES = () => [
  { texts: [[-330, 0, 'Touch the board to aim,\nhold for a stronger shot'], [330, 0, 'Tap a color button to pick\nyour color before the shot']], draw: () => {} },
  forcePage(),
  changerPage(),
  ...(RULES.catcher.enabled ? [trayPage()] : []),
];

export class Tutorial extends Phaser.Scene {
  constructor() { super('tutorial'); }
  init() { this.page = 0; this.pages = TOUCH ? TOUCH_PAGES() : PAGES(); this.t = 0; }

  create() {
    this.scene.pause('play');
    KEY.tutorial = this;
    this.add.rectangle(0, 0, W, H, SHEET.color, SHEET.alpha).setOrigin(0);
    this.layer = this.add.container(0, 0);
    this.hint = this.add.text(W / 2, H - 50, '', { fontFamily: FONT, fontSize: '22px', fontStyle: '500', color: '#ffffff' }).setOrigin(0.5).setAlpha(0.8);
    this.tweens.add({ targets: this.hint, alpha: 0.35, duration: 800, yoyo: true, repeat: -1 });
    this.input.on('pointerdown', () => this.next());
    this.show();
  }

  show() {
    this.layer.removeAll(true);
    const p = this.pages[this.page], n = this.pages.length, cy = H / 2 - 20;
    this.g = this.add.graphics(); this.t = 0; p.draw(this.g, W / 2, cy, 0);
    const txt = ([dx, dy, s]) => this.add.text(W / 2 + dx, cy + dy, s, { fontFamily: FONT, fontSize: dy === -300 ? '40px' : '34px', fontStyle: '800',
      color: '#ffffff', align: 'center', wordWrap: { width: dy === -300 || p.wide ? 700 : 300 } }).setOrigin(0.5);
    this.layer.add([this.g, ...p.texts.map(txt)]);
    if (n > 1) for (let i = 0; i < n; i++) this.layer.add(this.add.circle(W / 2 + (i - (n - 1) / 2) * 24, H - 100, 7, WHITE, i === this.page ? 1 : 0.3));
    const tap = TOUCH ? 'tap' : 'click';
    this.hint.setText(this.page < n - 1 ? `${tap} for the next page (${this.page + 1}/${n})` : `${tap} to play`);
  }

  update(_, delta) { // moving pictures: redraw the page every frame
    this.t += delta / 1000;
    this.g.clear(); this.pages[this.page].draw(this.g, W / 2, H / 2 - 20, this.t);
  }

  next() {
    if (++this.page < this.pages.length) return this.show();
    KEY.tutorial = null;
    this.scene.resume('play');
    this.scene.stop();
  }
}

// Tutorial overlay shown when a level is entered from the level select (not on R / N / P, nor after finishing a level).
// It runs on top of the paused play scene: white text + icons on a see-through black sheet. Click / tap / any key = next page.
// To add a screen, add an entry to PAGES (or TOUCH_PAGES for phones); `draw` paints its icon.
import Phaser from 'phaser';
import { W, H, FONT, TOUCH } from './rules.js';
import { KEY } from './scene.js';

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

const PAGES = [
  { left: 'Left click to shoot,\nhold for a stronger shot', right: 'Right click to change colors,\neven midair!', draw: (g, cx, cy) => drawMouse(g, cx, cy, null) },
];
const TOUCH_PAGES = [
  { left: 'Touch the board to aim,\nhold for a stronger shot', right: 'Tap a color button to change\ncolors, even midair!', draw: () => {} },
];

export class Tutorial extends Phaser.Scene {
  constructor() { super('tutorial'); }
  init() { this.page = 0; this.pages = TOUCH ? TOUCH_PAGES : PAGES; }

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
    const g = this.add.graphics(); p.draw(g, W / 2, cy);
    const txt = (x, s) => this.add.text(x, cy, s, { fontFamily: FONT, fontSize: '34px', fontStyle: '800', color: '#ffffff', align: 'center', wordWrap: { width: 300 } }).setOrigin(0.5);
    this.layer.add([g, txt(W / 2 - 330, p.left), txt(W / 2 + 330, p.right)]);
    if (n > 1) for (let i = 0; i < n; i++) this.layer.add(this.add.circle(W / 2 + (i - (n - 1) / 2) * 24, H - 100, 7, WHITE, i === this.page ? 1 : 0.3));
    this.hint.setText(this.page < n - 1 ? 'click to continue' : 'click to play');
  }

  next() {
    if (++this.page < this.pages.length) return this.show();
    KEY.tutorial = null;
    this.scene.resume('play');
    this.scene.stop();
  }
}

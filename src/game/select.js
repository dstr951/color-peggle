// Level select: one card per level in src/levels/ (see levels.js), with a small preview of its pegs and walls
// and the best stars/score saved on this device. Click a card (or arrows + Enter) to play it.
import Phaser from 'phaser';
import { W, H, AREA, FONT, NAME } from './rules.js';
import { LEVELS, LEVEL_ERRORS, loadBest } from './levels.js';
import { colorOf, HUES } from './colors.js';
import { beep, star, snap, PX } from './fx.js';
import { KEY } from './scene.js';

const WALL = 0xddd6cd, INK = 0x2b2722, GOLD = 0xffb703;
const COLS = 3, CW = 290, PH = Math.round(CW * AREA.h / AREA.w), CH = PH + 64, GAP = 24, TOP = 150;

export class LevelSelect extends Phaser.Scene {
  constructor() { super('select'); }
  init(data) { this.sel = Phaser.Math.Clamp(data?.level ?? 0, 0, Math.max(0, LEVELS.length - 1)); }

  create() {
    KEY.scene = null; // the play scene's keys are off here
    this.cameras.main.setScroll(0, 0);
    this.add.rectangle(0, 0, W, H, WALL).setOrigin(0).setScrollFactor(0);
    const st = { fontFamily: FONT, color: '#2b2722' };
    const head = o => o.setScrollFactor(0).setDepth(10); // header stays put above the scrolling cards
    head(this.add.rectangle(0, 0, W, TOP - 16, WALL).setOrigin(0));
    head(this.add.text(W / 2, 54, NAME, { ...st, fontSize: '40px', color: '#ffffff', stroke: '#2b2722', strokeThickness: 8 }).setOrigin(0.5)
      .setTint(HUES[0], HUES[2], HUES[1], HUES[3]));
    head(this.add.text(W / 2, 104, 'PICK A LEVEL', { ...st, fontSize: '12px', color: '#6b6259' }).setOrigin(0.5));
    if (LEVEL_ERRORS.length) this.add.text(W / 2, H - 10, `${LEVEL_ERRORS.length} LEVEL FILE(S) SKIPPED: SEE THE CONSOLE`,
      { ...st, fontSize: '10px', color: '#b5470b' }).setOrigin(0.5, 1).setScrollFactor(0).setDepth(10);
    if (!LEVELS.length) {
      const lines = LEVEL_ERRORS.flatMap(e => [e.file + ':', ...e.err.slice(0, 6).map(x => '  ' + x)]);
      this.add.text(40, TOP, ['NO PLAYABLE LEVEL', '', ...(lines.length ? lines : ['src/levels/ has no level files'])].join('\n'),
        { fontFamily: FONT, fontSize: '12px', color: '#2b2722', lineSpacing: 8, wordWrap: { width: W - 80 } });
      return;
    }

    const best = loadBest();
    this.cards = LEVELS.map((lv, i) => {
      const inRow = Math.min(COLS, LEVELS.length - (i - (i % COLS))); // a short last row is centred
      const x = (W - inRow * CW - (inRow - 1) * GAP) / 2 + (i % COLS) * (CW + GAP), y = TOP + Math.floor(i / COLS) * (CH + GAP);
      const g = this.add.graphics();
      this.preview(g, lv, x, y);
      this.add.text(x + 12, y + PH + 10, `${i + 1}. ${lv.name.toUpperCase()}`, { ...st, fontSize: '11px' });
      const b = best[lv.file];
      const sg = this.add.graphics();
      for (let k = 0; k < 3; k++) star(sg, x + 22 + k * 22, y + PH + 46, 9, b && k < b.stars ? GOLD : 0xc4bbb0);
      if (b?.score) this.add.text(x + CW - 12, y + PH + 46, 'BEST ' + b.score.toLocaleString('en'),
        { ...st, fontSize: '9px', color: '#6b6259' }).setOrigin(1, 0.5);
      const hit = this.add.zone(x, y, CW, CH).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => this.pick(i));
      hit.on('pointerdown', () => this.play(i));
      return { x, y };
    });
    // scroll when there are more levels than fit on the screen
    const bottom = TOP + Math.ceil(LEVELS.length / COLS) * (CH + GAP) + 10;
    this.maxScroll = Math.max(0, bottom - H);
    this.frame = this.add.graphics();
    this.pick(this.sel, true);

    this.input.on('wheel', (p, o, dx, dy) => this.scrollTo(this.cameras.main.scrollY + dy));

    this.input.keyboard.on('keydown', e => {
      const n = LEVELS.length, k = e.code;
      if (k === 'ArrowRight') this.pick(Math.min(n - 1, this.sel + 1));
      else if (k === 'ArrowLeft') this.pick(Math.max(0, this.sel - 1));
      else if (k === 'ArrowDown') this.pick(Math.min(n - 1, this.sel + COLS));
      else if (k === 'ArrowUp') this.pick(Math.max(0, this.sel - COLS));
      else if (k === 'Enter' || k === 'Space') { e.preventDefault(); this.play(this.sel); }
    });
  }

  // The level drawn small: walls and pegs, scaled from the play area into the card
  preview(g, lv, x, y) {
    const s = CW / AREA.w, px = v => x + (v - AREA.x) * s, py = v => y + (v - AREA.y) * s;
    // pixel card: square corners, blocks on the PX grid
    g.fillStyle(0x000000, 0.12).fillRect(x + PX, y + PX, CW, CH);
    g.fillStyle(0xf3eee7, 1).fillRect(x, y, CW, CH);
    g.fillStyle(0xe6dfd5, 1).fillRect(x + 2 * PX, y + 2 * PX, CW - 4 * PX, PH - 2 * PX);
    g.fillStyle(0x5a534b, 1);
    for (const L of lv.lines) {
      const len = Math.hypot(L.x2 - L.x1, L.y2 - L.y1) * s;
      for (let d = 0; d <= len; d += 2) { const t = len ? d / len : 0; g.fillRect(snap(px(L.x1 + (L.x2 - L.x1) * t)) - 2, snap(py(L.y1 + (L.y2 - L.y1) * t)) - 2, PX, PX); }
    }
    for (const p of lv.pegs) {
      const X = snap(px(p.x)), Y = snap(py(p.y));
      if (p.type === 'target') g.fillStyle(INK, 1).fillRect(X - 6, Y - 6, 12, 12);
      g.fillStyle(colorOf(p.color), 1).fillRect(X - 4, Y - 4, 8, 8);
      if (p.type === 'bonus') g.fillStyle(GOLD, 1).fillRect(X + 2, Y - 8, PX, PX);
    }
  }

  pick(i, quiet = false) {
    if (i !== this.sel && !quiet) beep(520 + i * 30, 0.04, 'sine', 0.05);
    this.sel = i;
    const c = this.cards[i];
    this.frame.clear().lineStyle(PX, INK, 1).strokeRect(c.x - PX, c.y - PX, CW + 2 * PX, CH + 2 * PX);
    const cam = this.cameras.main; // keep the picked card on screen
    if (c.y - 20 < cam.scrollY + TOP) this.scrollTo(c.y - TOP);
    else if (c.y + CH + 20 > cam.scrollY + H) this.scrollTo(c.y + CH + 20 - H);
  }
  scrollTo(y) { this.cameras.main.scrollY = Phaser.Math.Clamp(y, 0, this.maxScroll); }
  play(i) { beep(330, 0.12, 'square', 0.05); this.scene.start('play', { level: i }); }
}

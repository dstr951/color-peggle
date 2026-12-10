// Level select: one card per level in src/levels/ (see levels.js), with a small preview of its pegs and walls
// and the best stars/score saved on this device. Click a card (or arrows + Enter) to play it.
import Phaser from 'phaser';
import { R, W, H, AREA, FONT, NAME, TOUCH } from './rules.js';
import { LEVELS, LEVEL_ERRORS, loadBest, hasWon, levelLabel, fitScreen } from './levels.js';
import { colorOf, wallColor } from './colors.js';
import { beep, star } from './fx.js';
import { KEY } from './scene.js';
import { addWallImages } from './wall-image.js';
import floorUrl from '../../assets/wall.png';

const WALL = 0xddd6cd, INK = 0x2b2722, GOLD = 0xffb703;
// phones: 2 big cards a row; computers: 3
const COLS = TOUCH ? 2 : 3, CW = TOUCH ? 440 : 290, PH = Math.round(CW * AREA.h / AREA.w), CH = PH + (TOUCH ? 84 : 64), GAP = 24, TOP = 150;

export class LevelSelect extends Phaser.Scene {
  constructor() { super('select'); }
  init(data) { fitScreen(this); this.sel = Phaser.Math.Clamp(data?.level ?? 0, 0, Math.max(0, LEVELS.length - 1)); }

  preload() { this.load.image('floor', floorUrl); }

  create() {
    KEY.scene = null; // the play scene's keys are off here
    // the phone was turned (main.js reloads the page): go straight back to the level that was being played
    let back = null; try { back = sessionStorage.getItem('splatter.level'); sessionStorage.removeItem('splatter.level'); } catch { /* optional */ }
    if (back !== null && back !== '' && LEVELS[+back]) { this.scene.start('play', { level: +back }); return; }
    // first run: the basics tutorial comes before the level list, until it has been won once
    const first = LEVELS.findIndex(l => l.tutorial === 'basics');
    if (first >= 0 && !hasWon(LEVELS[first].file)) { this.scene.start('play', { level: first }); return; }
    this.cameras.main.setScroll(0, 0);
    this.add.rectangle(0, 0, W, H, WALL).setOrigin(0).setScrollFactor(0);
    const st = { fontFamily: FONT, fontStyle: '800', color: '#2b2722' };
    const head = o => o.setScrollFactor(0).setDepth(10); // header stays put above the scrolling cards
    head(this.add.rectangle(0, 0, W, TOP - 16, WALL).setOrigin(0));
    head(this.add.text(W / 2, 54, NAME, { ...st, fontSize: '52px' }).setOrigin(0.5));
    head(this.add.text(W / 2, 104, TOUCH ? 'TAP A LEVEL' : 'PICK A LEVEL', { ...st, fontSize: TOUCH ? '26px' : '18px', fontStyle: '500', color: '#6b6259' }).setOrigin(0.5));
    if (LEVEL_ERRORS.length) this.add.text(W / 2, H - 10, `${LEVEL_ERRORS.length} level file(s) skipped: see the browser console`,
      { ...st, fontSize: '13px', fontStyle: '500', color: '#b5470b' }).setOrigin(0.5, 1).setScrollFactor(0).setDepth(10);
    if (!LEVELS.length) {
      const lines = LEVEL_ERRORS.flatMap(e => [e.file + ':', ...e.err.slice(0, 6).map(x => '  ' + x)]);
      this.add.text(40, TOP, ['NO PLAYABLE LEVEL', '', ...(lines.length ? lines : ['src/levels/ has no level files'])].join('\n'),
        { fontFamily: FONT, fontSize: '16px', color: '#2b2722', wordWrap: { width: W - 80 } });
      return;
    }

    const best = loadBest();
    this.pressed = null;   // the card the pointer went down on; the scene object is reused
    let armed = false;     // cards take no press at first: a double tap on LEVEL SELECT or LEVELS must not start one
    this.time.delayedCall(400, () => { armed = true; });
    this.cards = LEVELS.map((lv, i) => {
      const inRow = Math.min(COLS, LEVELS.length - (i - (i % COLS))); // a short last row is centred
      const x = (W - inRow * CW - (inRow - 1) * GAP) / 2 + (i % COLS) * (CW + GAP), y = TOP + Math.floor(i / COLS) * (CH + GAP);
      this.preview(lv, i, x, y);
      this.add.text(x + 12, y + PH + 10, levelLabel(LEVELS, i), { ...st, fontSize: TOUCH ? '26px' : '17px' });
      const b = best[lv.file];
      const sg = this.add.graphics();
      const sy = y + PH + (TOUCH ? 62 : 46), sr = TOUCH ? 13 : 9;
      for (let k = 0; k < 3; k++) star(sg, x + 22 + k * sr * 2.4, sy, sr, b && k < b.stars ? GOLD : 0xc4bbb0);
      if (b?.score) this.add.text(x + CW - 12, sy, 'BEST ' + b.score.toLocaleString('en'),
        { ...st, fontSize: TOUCH ? '20px' : '13px', fontStyle: '500', color: '#6b6259' }).setOrigin(1, 0.5);
      const hit = this.add.zone(x, y, CW, CH).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => { if (!TOUCH) this.pick(i); });
      // a tap plays the level; a finger that moved was scrolling the list, not choosing. The press has to start on this
      // card: the release of a click on LEVELS (or ◀ LEVELS) lands here too
      hit.on('pointerdown', () => { if (armed) this.pressed = i; });
      hit.on('pointerup', p => { if (this.pressed === i && Math.abs(p.y - p.downY) < 14 && Math.abs(p.x - p.downX) < 14) this.play(i); });
      return { x, y };
    });
    // scroll when there are more levels than fit on the screen
    const bottom = TOP + Math.ceil(LEVELS.length / COLS) * (CH + GAP) + 10;
    this.maxScroll = Math.max(0, bottom - H);
    this.frame = this.add.graphics();
    this.pick(this.sel, true);

    this.input.on('wheel', (p, o, dx, dy) => this.scrollTo(this.cameras.main.scrollY + dy));
    // drag the list with a finger (or the mouse)
    let drag = null;
    this.input.on('pointerdown', p => { drag = { y: p.y, s: this.cameras.main.scrollY }; });
    this.input.on('pointermove', p => { if (drag && p.isDown) this.scrollTo(drag.s - (p.y - drag.y)); });
    this.input.on('pointerup', () => { drag = null; });

    this.input.keyboard.on('keydown', e => {
      const n = LEVELS.length, k = e.code;
      if (k === 'ArrowRight') this.pick(Math.min(n - 1, this.sel + 1));
      else if (k === 'ArrowLeft') this.pick(Math.max(0, this.sel - 1));
      else if (k === 'ArrowDown') this.pick(Math.min(n - 1, this.sel + COLS));
      else if (k === 'ArrowUp') this.pick(Math.max(0, this.sel - COLS));
      else if ((k === 'Enter' || k === 'Space') && !e.repeat) { e.preventDefault(); this.play(this.sel); }
    });
  }

  // The level drawn small: walls, dots and pegs, scaled from the play area into the card
  preview(lv, i, x, y) {
    let g = this.add.graphics();   // the card; the wooden walls are pictures over it, the rest is drawn over those
    const s = CW / AREA.w, px = v => x + (v - AREA.x) * s, py = v => y + (v - AREA.y) * s;
    g.fillStyle(0x000000, 0.1).fillRoundedRect(x + 3, y + 4, CW, CH, 12);
    g.fillStyle(0xf3eee7, 1).fillRoundedRect(x, y, CW, CH, 12);
    g.fillStyle(0xe6dfd5, 1).fillRoundedRect(x + 6, y + 6, CW - 12, PH - 6, 8);
    // walls look as in the game: a bouncy one is a pink line, a normal one the wooden picture (a little thicker than
    // to scale, so it still reads this small)
    const thick = Math.max(6, R.lineW * s);
    for (const L of lv.lines.filter(l => l.type === 'bouncy')) g.lineStyle(thick, wallColor(L.type), 1).lineBetween(px(L.x1), py(L.y1), px(L.x2), py(L.y2));
    addWallImages(this, lv.lines.filter(l => l.type !== 'bouncy').map(L => ({ ...L, x1: px(L.x1), y1: py(L.y1), x2: px(L.x2), y2: py(L.y2) })), thick, `thumb_${i}`, 4);
    g = this.add.graphics();
    for (const D of lv.dots) g.fillStyle(wallColor(D.type), 1).fillCircle(px(D.x), py(D.y), Math.max(1.5, R.dotR * s));
    for (const p of lv.pegs) {
      g.fillStyle(colorOf(p.color), 1).fillCircle(px(p.x), py(p.y), 4);
      if (p.type === 'target') g.lineStyle(1.5, INK, 0.9).strokeCircle(px(p.x), py(p.y), 6.5);
      if (p.type === 'bonus') star(g, px(p.x) + 4, py(p.y) - 4, 3.5, GOLD);
    }
  }

  pick(i, quiet = false) {
    if (i !== this.sel && !quiet) beep(520 + i * 30, 0.04, 'sine', 0.05);
    this.sel = i;
    const c = this.cards[i];
    this.frame.clear().lineStyle(4, INK, 1).strokeRoundedRect(c.x - 3, c.y - 3, CW + 6, CH + 6, 14);
    const cam = this.cameras.main; // keep the picked card on screen
    if (c.y - 20 < cam.scrollY + TOP) this.scrollTo(c.y - TOP);
    else if (c.y + CH + 20 > cam.scrollY + H) this.scrollTo(c.y + CH + 20 - H);
  }
  scrollTo(y) { this.cameras.main.scrollY = Phaser.Math.Clamp(y, 0, this.maxScroll); }
  play(i) { beep(330, 0.12, 'square', 0.05); this.scene.start('play', { level: i }); }
}

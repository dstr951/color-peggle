// The end of the game: shown by FINISH after the last level is won. Totals of the scored levels, then the level select.
import Phaser from 'phaser';
import { W, H, FONT, NAME, TOUCH } from './rules.js';
import { LEVELS, loadBest, totals, fitScreen } from './levels.js';
import { HUES } from './colors.js';
import { beep, star, button } from './fx.js';
import { KEY } from './scene.js';

const WALL = 0xddd6cd, GOLD = 0xffb703;

export class Ending extends Phaser.Scene {
  constructor() { super('ending'); }
  init() { fitScreen(this); }

  create() {
    KEY.scene = null; // the play scene's keys are off here
    this.cameras.main.setBackgroundColor(WALL);
    const st = { fontFamily: FONT, fontStyle: '800', color: '#2b2722', align: 'center' };
    const text = (y, str, size, style = {}) => this.add.text(W / 2, y, str, { ...st, fontSize: size + 'px', ...style }).setOrigin(0.5);
    const mid = H / 2, sum = totals(LEVELS, loadBest());
    text(mid - 250, NAME, TOUCH ? 90 : 76, { color: '#ffffff', stroke: '#2b2722', strokeThickness: 12 }).setTint(HUES[0], HUES[2], HUES[1], HUES[3]);
    text(mid - 130, 'YOU FINISHED THE GAME!', TOUCH ? 54 : 48);
    const g = this.add.graphics();
    const full = Math.floor(3 * sum.stars / (sum.maxStars || 1));   // all three gold only with every star won
    for (let i = 0; i < 3; i++) star(g, W / 2 + (i - 1) * 100, mid - 28, 40, i < full ? GOLD : 0xc4bbb0);
    text(mid + 56, `${sum.stars} / ${sum.maxStars} STARS`, 34);
    text(mid + 108, `TOTAL SCORE ${sum.score.toLocaleString('en')}`, 34, { color: '#6b6259' });
    const done = () => { beep(330, 0.12, 'square', 0.05); this.scene.start('select', { level: LEVELS.length - 1 }); };
    // on the press, not the release: the release of the click on FINISH must not count here
    // and not at once: a double tap on FINISH must not skip this screen (the buttons overlap on phones)
    let armed = false;
    this.time.delayedCall(500, () => { armed = true; });
    button(this, W / 2, mid + 220, 'LEVEL SELECT', TOUCH ? 56 : 40, GOLD, 0xffd166).on('pointerdown', () => { if (armed) done(); });
    this.input.keyboard.on('keydown', e => {
      if (e.repeat || !['Enter', 'Space', 'Escape'].includes(e.code)) return;
      e.preventDefault(); done();
    });
    beep(523, 0.4, 'triangle', 0.12);
  }
}

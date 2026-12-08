// The play scene: turn flow, scoring, input and everything the player sees.
// Rules/tuning → rules.js · ball movement → physics.js · colours → colors.js · levels → src/levels/*.json
import Phaser from 'phaser';
import { R, W, H, LX, LY, BY, BW, FONT } from './rules.js';
import { step, pegForce } from './physics.js';
import { colorOf, css } from './colors.js';
import { LEVELS, LEVEL_ERRORS, playOf } from './levels.js';
import { beep, star } from './fx.js';

export const KEY = { scene: null };
const BG_TOP = 0x1a1040, BG_BOT = 0x0b1d3a, INK = 0x0d0b1e, WHITE = 0xffffff, GOLD = 0xffd23f;
const lerpColor = (a, b, t) => {
  const c = (s) => Math.round(((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * t));
  return (c(16) << 16) | (c(8) << 8) | c(0);
};
const lighten = (c, t) => lerpColor(c, WHITE, t);

export class Play extends Phaser.Scene {
  constructor() { super('play'); }
  init(data) { this.li = Phaser.Math.Clamp(data?.level ?? 0, 0, Math.max(0, LEVELS.length - 1)); }

  create() {
    KEY.scene = this;
    const bg = this.add.graphics();
    for (let i = 0; i < 46; i++) { bg.fillStyle(lerpColor(BG_TOP, BG_BOT, i / 45), 1); bg.fillRect(0, i * H / 46, W, H / 46 + 1); }
    for (let i = 0; i < 70; i++) { bg.fillStyle(WHITE, 0.04 + Math.random() * 0.08); bg.fillCircle(Math.random() * W, Math.random() * H, Math.random() * 1.8 + 0.4); }
    bg.fillStyle(INK, 0.9).fillRect(0, BY + 22, W, H);
    if (!LEVELS.length) return this.noLevels();

    this.lv = playOf(LEVELS[this.li]);
    const colored = this.lv.colors > 0;
    Object.assign(this, {
      balls: R.balls, score: 0, state: 'aim', aim: Math.PI / 2, color: colored ? 1 : 0, ball: null,
      parts: [], trail: [], acc: 0, t: 0, hits: 0, flips: 0, slow: 0, bucket: W / 2, won: false,
      total: this.lv.pegs.length,
    });
    this.targets = this.lv.pegs.filter(p => p.type === 'target');
    if (!this.targets.length) this.targets = this.lv.pegs.filter(p => p.color > 0);
    if (!this.targets.length) this.targets = this.lv.pegs;

    this.paint = this.add.graphics();             // paint splashes stay on the board
    const walls = this.add.graphics();
    for (const L of this.lv.lines) {
      walls.lineStyle(R.lineW + 8, 0x7b6cff, 0.18).lineBetween(L.x1, L.y1, L.x2, L.y2);
      walls.lineStyle(R.lineW, 0xd9d4ff, 1).lineBetween(L.x1, L.y1, L.x2, L.y2);
      walls.fillStyle(0xd9d4ff, 1).fillCircle(L.x1, L.y1, R.lineW / 2).fillCircle(L.x2, L.y2, R.lineW / 2);
    }
    this.g = this.add.graphics();

    const st = { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: '#ffffff' };
    this.tScore = this.add.text(W - 20, 14, '0', { ...st, fontSize: '30px' }).setOrigin(1, 0);
    this.tSub = this.add.text(20, 50, '', { ...st, fontSize: '14px', fontStyle: '500', color: '#b9b4e6' });
    this.add.text(W - 20, 52, `LEVEL ${this.li + 1}/${LEVELS.length} · ${this.lv.name.toUpperCase()}`, { ...st, fontSize: '14px', fontStyle: '500', color: '#b9b4e6' }).setOrigin(1, 0);
    if (LEVEL_ERRORS.length) this.add.text(W / 2, H - 6, `${LEVEL_ERRORS.length} level file(s) skipped: see the browser console`, { ...st, fontSize: '13px', fontStyle: '500', color: '#ffd23f' }).setOrigin(0.5, 1);
    this.tBig = this.add.text(W / 2, H / 2 - 240, 'LAST TARGET!', { ...st, fontSize: '44px', color: '#ffd23f', stroke: '#0d0b1e', strokeThickness: 10 }).setOrigin(0.5).setAlpha(0);

    this.input.on('pointermove', p => this.aimAt(p));
    this.input.on('pointerdown', p => {
      if (this.state === 'over') { this.goto(this.won ? this.li + 1 : this.li); return; }
      if (p.rightButtonDown()) { this.cycle(); return; }
      if (this.state === 'aim') { this.aimAt(p); this.shoot(); } else this.cycle();
    });
    this.input.on('wheel', (p, o, dx, dy) => { if (this.state === 'aim') this.cycle(dy > 0 ? 1 : -1); });
  }

  noLevels() {
    this.state = 'none';
    const lines = LEVEL_ERRORS.flatMap(e => [e.file + ':', ...e.err.slice(0, 6).map(x => '  ' + x)]);
    this.add.text(40, 60, ['NO PLAYABLE LEVEL', '', ...(lines.length ? lines : ['src/levels/ has no level files'])].join('\n'),
      { fontFamily: FONT, fontSize: '16px', color: '#ffffff', wordWrap: { width: W - 80 } });
  }
  goto(i) { this.scene.restart({ level: ((i % LEVELS.length) + LEVELS.length) % LEVELS.length }); }

  aimAt(p) {
    if (this.state !== 'aim') return;
    let a = Math.atan2(p.y - LY, p.x - LX);
    if (a < 0) a = p.x < LX ? Math.PI : 0;
    this.aim = Phaser.Math.Clamp(a, 0.1, Math.PI - 0.1);
  }
  shoot() {
    const c = Math.cos(this.aim), s = Math.sin(this.aim);
    this.ball = { x: LX + c * 42, y: LY + s * 42, vx: c * R.launch, vy: s * R.launch, color: this.color };
    this.balls--; this.hits = 0; this.flips = R.flipsPerShot; this.trail = []; this.slow = 0; this.acc = 0;
    this.state = 'fly'; beep(150, 0.15, 'square', 0.05);
    this.cameras.main.shake(70, 0.002);
  }
  // change the ball colour: before the shot freely, during the flight a limited number of times
  cycle(dir = 1) { this.setColor(this.lv.colors ? (((this.color - 1 + dir) % this.lv.colors) + this.lv.colors) % this.lv.colors + 1 : 0); }
  setColor(c) {
    if (!this.lv.colors || c < 1 || c > this.lv.colors) return;
    if (this.state === 'aim') { this.color = c; beep(420 + c * 90, 0.06); return; }
    if (this.state !== 'fly' || c === this.ball.color) return;
    if (this.flips <= 0) { beep(90, 0.08, 'sawtooth', 0.05); return; }
    this.flips--; this.ball.color = this.color = c;
    this.burst(this.ball.x, this.ball.y, colorOf(c), 14, 220);
    beep(420 + c * 90, 0.09, 'sine', 0.1);
  }

  burst(x, y, c, n, sp = 180) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * sp;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, l: 0.4 + Math.random() * 0.4, c, r: 2 + Math.random() * 3 });
    }
  }
  splash(x, y, c) { // paint stays on the board
    const pg = this.paint;
    pg.fillStyle(c, 0.22); pg.fillCircle(x, y, 16 + Math.random() * 8);
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2, d = 10 + Math.random() * 34;
      pg.fillStyle(c, 0.18 + Math.random() * 0.25); pg.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 2 + Math.random() * 7);
    }
  }
  pop(x, y, str, color, size = 20) {
    const t = this.add.text(x, y, str, { fontFamily: FONT, fontSize: size + 'px', fontStyle: '800', color, stroke: '#0d0b1e', strokeThickness: 5 }).setOrigin(0.5);
    this.tweens.add({ targets: t, y: y - 46, alpha: 0, scale: 1.25, duration: 800, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  hit(p) {
    p.gone = true; this.hits++;
    const base = p.type === 'bonus' ? R.pts.bonus : p.type === 'target' ? R.pts.target : p.color ? R.pts.normal : R.pts.neutral;
    const same = p.color && p.color === this.ball.color;
    const mult = Math.min(R.comboMax, 1 + Math.floor(this.hits / R.comboEvery)) * (same ? R.pts.sameColorMult : 1);
    const pts = base * mult, col = colorOf(p.color);
    this.score += pts;
    this.pop(p.x, p.y - 22, '+' + pts + (mult > 1 ? ' ×' + mult : ''), p.color ? css(lighten(col, 0.25)) : '#ffffff', same ? 24 : 20);
    this.burst(p.x, p.y, col, p.type === 'target' ? 22 : 12);
    this.splash(p.x, p.y, col);
    beep(262 * 2 ** (Math.min(this.hits, 24) / 12), 0.12, 'triangle', 0.1);
    if (p.type === 'bonus') { this.balls++; this.pop(p.x, p.y - 50, '+1 BALL', '#ffd23f', 24); beep(880, 0.2, 'sine', 0.1); }
    if (p.type === 'target') this.cameras.main.shake(110, 0.004);
    if (R.takeColor && p.color && p.color !== this.ball.color) { this.ball.color = this.color = p.color; }
  }
  targetsLeft() { return this.targets.filter(p => !p.gone); }
  endTurn(free) {
    this.ball = null; this.tBig.setAlpha(0);
    if (free) { this.balls++; this.pop(this.bucket, BY - 34, 'FREE BALL', '#ffd23f', 24); beep(660, 0.25, 'sine', 0.12); }
    if (!this.targetsLeft().length) this.over(true);
    else if (this.balls <= 0) this.over(false);
    else this.state = 'aim';
  }
  over(win) {
    this.state = 'over'; this.won = win;
    const frac = this.lv.pegs.filter(p => p.gone).length / this.total;
    const n = win ? 1 + (frac >= R.starAt[0]) + (frac >= R.starAt[1]) : 0;
    this.add.rectangle(W / 2, H / 2, W, H, INK, 0.84);
    this.add.text(W / 2, H / 2 - 140, win ? 'LEVEL CLEARED' : 'OUT OF BALLS', { fontFamily: FONT, fontSize: '54px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    const g = this.add.graphics();
    for (let i = 0; i < 3; i++) star(g, W / 2 + (i - 1) * 100, H / 2 - 34, 40, i < n ? GOLD : 0x3a3560);
    this.add.text(W / 2, H / 2 + 50, 'SCORE ' + this.score.toLocaleString('en'), { fontFamily: FONT, fontSize: '32px', fontStyle: '800', color: '#ffd23f' }).setOrigin(0.5);
    this.add.text(W / 2, H / 2 + 92, `${Math.round(frac * 100)}% of the pegs cleared`, { fontFamily: FONT, fontSize: '18px', color: '#b9b4e6' }).setOrigin(0.5);
    const next = win ? (this.li + 1 < LEVELS.length ? 'click for the next level' : 'click to start again from level 1') : 'click or press R to try again';
    this.add.text(W / 2, H / 2 + 140, next, { fontFamily: FONT, fontSize: '20px', color: '#ffffff' }).setOrigin(0.5);
    beep(win ? 523 : 160, 0.4, 'triangle', 0.12);
  }

  physics(h) {
    const b = this.ball;
    step(b, this.lv, h, p => this.hit(p));
    this.slow = Math.hypot(b.vx, b.vy) < 35 ? this.slow + h : 0;
    if (this.slow > R.stuckSeconds) { this.slow = 0; b.vy += 220; b.vx += (Math.random() - 0.5) * 200; }
    if (b.vy > 0 && b.y + R.ballR > BY && b.y < BY + 16 && Math.abs(b.x - this.bucket) < BW / 2 - 4) return this.endTurn(true);
    if (b.y > H + 30) this.endTurn(false);
  }
  update(time, delta) {
    if (this.state === 'none') return;
    this.t += delta;
    this.bucket = W / 2 + (W / 2 - BW / 2 - 20) * Math.sin(this.t * 0.0008);
    let scale = 1;
    if (this.state === 'fly') {
      const l = this.targetsLeft();
      if (l.length === 1 && Math.hypot(l[0].x - this.ball.x, l[0].y - this.ball.y) < 130) scale = R.lastSlowmo;
      this.tBig.setAlpha(scale < 1 ? 1 : Math.max(0, this.tBig.alpha - 0.05));
      this.acc += Math.min(delta, 50) / 1000 * scale;
      const hh = 1 / 240;
      while (this.acc >= hh && this.state === 'fly') { this.acc -= hh; this.physics(hh); }
      if (this.ball) { this.trail.push({ x: this.ball.x, y: this.ball.y, c: this.ball.color }); if (this.trail.length > 18) this.trail.shift(); }
    }
    const dt = delta / 1000 * scale;
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 500 * dt; q.l -= dt; }
    this.parts = this.parts.filter(q => q.l > 0);
    this.draw();
  }

  draw() {
    const g = this.g, b = this.ball, T = this.t / 1000; g.clear();
    // pegs: glow when they act on the ball; pull draws a faint tether, push a ripple
    for (const p of this.lv.pegs) {
      if (p.gone) continue;
      const col = colorOf(p.color), r = R.pegR;
      const f = b ? pegForce(b, p, this.lv.colors) : null;
      if (f) {
        const s = Math.min(1, Math.hypot(f[0], f[1]) / 1500);
        if (!f[2]) { g.lineStyle(2 + 3 * s, col, 0.12 + 0.4 * s); g.lineBetween(b.x, b.y, p.x, p.y); }
        else { g.lineStyle(2, col, 0.5 * s + 0.1); g.strokeCircle(p.x, p.y, r + 8 + 10 * s + 4 * Math.sin(T * 12)); }
        g.fillStyle(col, 0.25 + 0.3 * s); g.fillCircle(p.x, p.y, r + 9);
      } else if (p.color) { g.fillStyle(col, 0.16); g.fillCircle(p.x, p.y, r + 6); }
      g.fillStyle(lerpColor(col, INK, 0.35), 1); g.fillCircle(p.x, p.y + 2, r);
      g.fillStyle(col, 1); g.fillCircle(p.x, p.y, r);
      g.fillStyle(WHITE, 0.45); g.fillCircle(p.x - r * 0.32, p.y - r * 0.35, r * 0.33);
      if (p.type === 'target') { g.lineStyle(3, WHITE, 0.95); g.strokeCircle(p.x, p.y, r + 4 + Math.sin(T * 4) * 1.2); }
      if (p.type === 'bonus') star(g, p.x, p.y, r * 0.75, GOLD);
    }
    // bucket
    g.fillStyle(0x2b2460, 1).fillRoundedRect(this.bucket - BW / 2, BY - 8, BW, 32, 10);
    g.fillStyle(GOLD, 1).fillRect(this.bucket - BW / 2 + 10, BY - 8, BW - 20, 5);
    // launcher + short aim guide (direction only)
    const c = Math.cos(this.aim), s = Math.sin(this.aim), bc = colorOf(this.state === 'aim' ? this.color : (b ? b.color : this.color));
    if (this.state === 'aim') for (let i = 1; i <= 7; i++) { g.fillStyle(bc, 0.9 - i * 0.11); g.fillCircle(LX + c * (52 + i * 20), LY + s * (52 + i * 20), 4 - i * 0.3); }
    g.lineStyle(20, 0x2b2460, 1).lineBetween(LX, LY, LX + c * 44, LY + s * 44);
    g.fillStyle(0x2b2460, 1).fillCircle(LX, LY, 30);
    g.fillStyle(bc, 1).fillCircle(LX, LY, 12);
    if (this.state === 'aim') { g.fillStyle(bc, 1).fillCircle(LX + c * 44, LY + s * 44, R.ballR); g.fillStyle(WHITE, 0.5).fillCircle(LX + c * 44 - 3, LY + s * 44 - 3, 3.5); }
    // colour picker dots under the launcher
    if (this.state === 'aim') for (let i = 1; i <= this.lv.colors; i++) {
      const x = LX + 64 + i * 24;
      if (i === this.color) { g.lineStyle(2, WHITE, 1).strokeCircle(x, LY, 11); }
      g.fillStyle(colorOf(i), 1).fillCircle(x, LY, i === this.color ? 8 : 6);
    }
    // ball and trail
    if (b) {
      this.trail.forEach((q, i) => { const k = i / this.trail.length; g.fillStyle(colorOf(q.c), k * 0.5); g.fillCircle(q.x, q.y, R.ballR * k); });
      const bcol = colorOf(b.color);
      g.fillStyle(bcol, 0.3).fillCircle(b.x, b.y, R.ballR + 7);
      g.fillStyle(bcol, 1).fillCircle(b.x, b.y, R.ballR);
      g.lineStyle(2, WHITE, 0.9).strokeCircle(b.x, b.y, R.ballR);
      g.fillStyle(WHITE, 0.6).fillCircle(b.x - 3, b.y - 3, 3.5);
    }
    for (const q of this.parts) { g.fillStyle(q.c, Math.min(1, q.l * 2.2)); g.fillCircle(q.x, q.y, q.r); }
    // HUD: balls as dots
    for (let i = 0; i < Math.min(this.balls, 20); i++) { g.fillStyle(WHITE, 0.9); g.fillCircle(28 + i * 20, 28, 7); }
    const tl = this.targetsLeft().length;
    this.tSub.setText(`TARGETS ${tl}` + (this.state === 'fly' ? `   ·   COLOUR CHANGES LEFT ${this.flips}` : this.lv.colors ? `   ·   SPACE, WHEEL OR 1-${this.lv.colors}: BALL COLOUR` : ''));
    this.tScore.setText(this.score.toLocaleString('en'));
  }
}

// Keyboard: Space next colour · 1-9 pick colour · Enter shoot · ←/→ aim · R restart · N/P next/previous level
window.addEventListener('keydown', e => {
  const sc = KEY.scene; if (!sc || sc.state === 'none') return;
  if (e.code === 'Space') { e.preventDefault(); sc.cycle(); }
  else if (/^Digit[1-9]$/.test(e.code)) sc.setColor(+e.code.slice(5));
  else if (e.code === 'KeyR') sc.goto(sc.li);
  else if (e.code === 'KeyN') sc.goto(sc.li + 1);
  else if (e.code === 'KeyP') sc.goto(sc.li - 1);
  else if (e.code === 'Enter' && sc.state === 'aim') sc.shoot();
  else if (e.code === 'ArrowLeft' && sc.state === 'aim') sc.aim = Math.min(Math.PI - 0.1, sc.aim + 0.03);
  else if (e.code === 'ArrowRight' && sc.state === 'aim') sc.aim = Math.max(0.1, sc.aim - 0.03);
});

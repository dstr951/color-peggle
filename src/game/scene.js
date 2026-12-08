// The play scene: turn flow, scoring, input and everything the player sees.
// Rules/tuning → rules.js · ball movement → physics.js · board layouts → src/levels/*.json
import Phaser from 'phaser';
import { R, W, H, LX, LY, BY, BW, COLORS, FONT } from './rules.js';
import { step } from './physics.js';
import { LEVELS, LEVEL_ERRORS, pegsOf } from './levels.js';
import { beep, star } from './fx.js';

const { INK, PAPER, CARD, NEU, GOLD } = COLORS;
export const KEY = { scene: null };

export class Play extends Phaser.Scene {
  constructor() { super('play'); }
  init(data) { this.li = Phaser.Math.Clamp(data?.level ?? 0, 0, Math.max(0, LEVELS.length - 1)); }
  create() {
    KEY.scene = this;
    const bg = this.add.graphics();
    bg.fillStyle(CARD, 1).fillRect(0, 0, W, H);
    bg.lineStyle(1, 0x000000, 0.05);
    for (let x = -H; x < W; x += 22) bg.lineBetween(x, 0, x + H, H);
    bg.fillStyle(INK, 1).fillRect(0, BY + 18, W, H);
    if (!LEVELS.length) return this.noLevels();
    this.lv = LEVELS[this.li];
    Object.assign(this, { pegs: pegsOf(this.lv), balls: this.lv.balls, score: 0, state: 'aim', aim: Math.PI / 2, color: 'w',
      ball: null, parts: [], trail: [], acc: 0, t: 0, hits: 0, flips: 0, slow: 0, bucket: W / 2 });
    this.g = this.add.graphics();
    const st = { fontFamily: FONT, fontSize: '22px', color: '#141414' };
    this.tLeft = this.add.text(18, 12, '', st);
    this.tScore = this.add.text(W - 18, 12, '', st).setOrigin(1, 0);
    this.tSub = this.add.text(18, 40, '', { ...st, fontSize: '15px' });
    this.add.text(W - 18, 42, `LEVEL ${this.li + 1}/${LEVELS.length} · ${this.lv.name.toUpperCase()}`, { ...st, fontSize: '13px' }).setOrigin(1, 0);
    if (LEVEL_ERRORS.length) this.add.text(W / 2, H - 8, `${LEVEL_ERRORS.length} level file(s) skipped: see the browser console`, { fontFamily: 'Inter, sans-serif', fontSize: '13px', color: '#ffc93c' }).setOrigin(0.5, 1);
    this.tSlow = this.add.text(W / 2, H / 2 - 260, 'LAST ONE!', { fontFamily: FONT, fontSize: '40px', color: '#ffc93c', stroke: '#141414', strokeThickness: 8 }).setOrigin(0.5).setAlpha(0);
    this.input.on('pointermove', p => this.aimAt(p));
    this.input.on('pointerdown', p => {
      if (this.state === 'over') { this.goto(this.won ? this.li + 1 : this.li); return; }
      if (p.rightButtonDown()) { this.flip(); return; }
      if (this.state === 'aim') { this.aimAt(p); this.shoot(); } else this.flip();
    });
  }
  noLevels() {
    this.state = 'none';
    const lines = LEVEL_ERRORS.flatMap(e => [e.file + ':', ...e.err.slice(0, 6).map(x => '  ' + x)]);
    this.add.text(40, 60, ['NO PLAYABLE LEVEL', '', ...(lines.length ? lines : ['src/levels/ has no .json files'])].join('\n'),
      { fontFamily: 'Inter, sans-serif', fontSize: '16px', color: '#141414', wordWrap: { width: W - 80 } });
  }
  goto(i) { this.scene.restart({ level: ((i % LEVELS.length) + LEVELS.length) % LEVELS.length }); }
  aimAt(p) {
    if (this.state !== 'aim') return;
    let a = Math.atan2(p.y - LY, p.x - LX);
    if (a < 0) a = p.x < LX ? Math.PI : 0;
    this.aim = Phaser.Math.Clamp(a, 0.12, Math.PI - 0.12);
  }
  shoot() {
    const c = Math.cos(this.aim), s = Math.sin(this.aim);
    this.ball = { x: LX + c * 38, y: LY + s * 38, vx: c * R.launch, vy: s * R.launch, c: this.color };
    this.balls--; this.hits = 0; this.flips = R.flipsPerShot; this.trail = []; this.slow = 0; this.acc = 0;
    this.state = 'fly'; beep(140, 0.15, 'square', 0.06);
  }
  flip() {
    if (this.state === 'aim') { this.color = this.color === 'w' ? 'b' : 'w'; beep(500, 0.06); return; }
    if (this.state !== 'fly' || this.flips <= 0) { beep(90, 0.08, 'sawtooth', 0.05); return; }
    this.flips--; this.ball.c = this.ball.c === 'w' ? 'b' : 'w'; this.color = this.ball.c;
    this.burst(this.ball.x, this.ball.y, this.ball.c === 'w' ? PAPER : INK, 10);
    beep(this.ball.c === 'w' ? 880 : 330, 0.08, 'sine', 0.1);
  }
  burst(x, y, c, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 60 + Math.random() * 180; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.5, c }); }
  }
  pop(x, y, str, color) {
    const t = this.add.text(x, y, str, { fontFamily: FONT, fontSize: '18px', color, stroke: '#141414', strokeThickness: 4 }).setOrigin(0.5);
    this.tweens.add({ targets: t, y: y - 42, alpha: 0, duration: 750, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }
  hit(p) {
    if (p.lit) { beep(180, 0.03, 'sine', 0.03); return; }
    p.lit = true; this.hits++;
    const base = p.c === 'n' ? R.pts.n : p.c === this.ball.c ? R.pts.same : R.pts.opposite;
    const mult = Math.min(R.comboMax, 1 + Math.floor(this.hits / R.comboEvery)), pts = base * mult;
    this.score += pts;
    this.pop(p.x, p.y - 20, '+' + pts + (mult > 1 ? ' x' + mult : ''), p.c === 'n' ? '#f4f1ea' : '#ffc93c');
    this.burst(p.x, p.y, p.c === 'n' ? PAPER : GOLD, p.c === 'n' ? 5 : 12);
    beep(262 * 2 ** (Math.min(this.hits, 24) / 12), 0.12, 'triangle', 0.1);
    if (p.c !== 'n') this.cameras.main.shake(90, 0.003);
  }
  left() { return this.pegs.filter(p => p.c !== 'n' && !p.gone && !p.lit); }
  endTurn(free) {
    let i = 0;
    for (const p of this.pegs) if (p.lit && !p.gone) { p.gone = true; p.fadeAt = this.t + i++ * 45; }
    this.ball = null; this.tSlow.setAlpha(0);
    if (free) { this.balls++; this.pop(this.bucket, BY - 30, 'FREE BALL', '#ffc93c'); beep(660, 0.25, 'sine', 0.12); }
    if (!this.pegs.some(p => p.c !== 'n' && !p.gone)) this.over(true);
    else if (this.balls <= 0) this.over(false);
    else this.state = 'aim';
  }
  over(win) {
    this.state = 'over'; this.won = win;
    const [s2, s3] = this.lv.stars, n = win ? 1 + (this.score >= s2) + (this.score >= s3) : 0;
    this.add.rectangle(W / 2, H / 2, W, H, INK, 0.82);
    this.add.text(W / 2, H / 2 - 130, win ? 'BOARD CLEARED' : 'OUT OF BALLS', { fontFamily: FONT, fontSize: '46px', color: '#f4f1ea' }).setOrigin(0.5);
    const g = this.add.graphics();
    for (let i = 0; i < 3; i++) star(g, W / 2 + (i - 1) * 90, H / 2 - 30, 36, i < n ? GOLD : 0x3a3a3a);
    this.add.text(W / 2, H / 2 + 50, 'SCORE ' + this.score.toLocaleString('en'), { fontFamily: FONT, fontSize: '28px', color: '#ffc93c' }).setOrigin(0.5);
    const next = win && LEVELS.length > 1 ? (this.li + 1 < LEVELS.length ? 'click for the next level' : 'click to start again from level 1') : 'click or press R to play again';
    this.add.text(W / 2, H / 2 + 100, next, { fontFamily: 'Inter, sans-serif', fontSize: '18px', color: '#bdb8ae' }).setOrigin(0.5);
    beep(win ? 523 : 160, 0.4, 'triangle', 0.12);
  }
  physics(h) {
    const b = this.ball;
    step(b, this.pegs, h, p => this.hit(p));
    if (!this.ball) return;
    this.slow = Math.hypot(b.vx, b.vy) < 35 ? this.slow + h : 0;
    if (this.slow > R.stuckSeconds) {
      for (const p of this.pegs) if (!p.gone && Math.hypot(p.x - b.x, p.y - b.y) < R.ballR + R.pegR + 4) { this.hit(p); p.gone = true; p.fadeAt = this.t; }
      this.slow = 0; b.vy += 120;
    }
    if (b.vy > 0 && b.y + R.ballR > BY && b.y < BY + 14 && Math.abs(b.x - this.bucket) < BW / 2 - 4) return this.endTurn(true);
    if (b.y > H + 30) this.endTurn(false);
  }
  update(time, delta) {
    if (this.state === 'none') return;
    this.t += delta;
    this.bucket = W / 2 + (W / 2 - BW / 2 - 20) * Math.sin(this.t * 0.0008);
    let scale = 1;
    if (this.state === 'fly') {
      const l = this.left();
      if (l.length === 1 && Math.hypot(l[0].x - this.ball.x, l[0].y - this.ball.y) < 120) scale = R.lastPegSlowmo;
      this.tSlow.setAlpha(scale < 1 ? 1 : Math.max(0, this.tSlow.alpha - 0.05));
      this.acc += Math.min(delta, 50) / 1000 * scale;
      const hh = 1 / 240;
      while (this.acc >= hh && this.state === 'fly') { this.acc -= hh; this.physics(hh); }
      if (this.ball) { this.trail.push({ x: this.ball.x, y: this.ball.y }); if (this.trail.length > 14) this.trail.shift(); }
    }
    const dt = delta / 1000 * scale;
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 400 * dt; q.l -= dt; }
    this.parts = this.parts.filter(q => q.l > 0);
    for (const p of this.pegs) if (p.gone && p.a > 0 && this.t > p.fadeAt) p.a = Math.max(0, p.a - delta / 220);
    this.draw();
  }
  draw() {
    const g = this.g, b = this.ball; g.clear();
    if (b) for (const p of this.pegs) { // force lines: gold = pull, ring = push
      if (p.c === 'n' || p.lit || p.gone) continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y); if (d > R.pullRange) continue;
      const s = 1 - d / R.pullRange;
      if (p.c !== b.c) { g.lineStyle(2 + 3 * s, GOLD, 0.2 + 0.6 * s); g.lineBetween(b.x, b.y, p.x, p.y); }
      else { g.lineStyle(2, p.c === 'w' ? PAPER : INK, 0.25 + 0.5 * s); g.strokeCircle(p.x, p.y, R.pegR + 6 + 10 * s); }
    }
    for (const p of this.pegs) {
      if (p.a <= 0) continue;
      const r = R.pegR * (p.gone ? 0.6 + 0.4 * p.a : 1);
      if (p.lit) { g.fillStyle(GOLD, 0.35 * p.a); g.fillCircle(p.x, p.y, r + 8); }
      if (p.c === 'n') { g.fillStyle(p.lit ? GOLD : NEU, p.a); g.fillCircle(p.x, p.y, r * 0.8); continue; }
      g.fillStyle(p.lit ? GOLD : p.c === 'b' ? INK : PAPER, p.a); g.fillCircle(p.x, p.y, r);
      g.lineStyle(3, p.c === 'b' ? PAPER : INK, p.a); g.strokeCircle(p.x, p.y, r - 1.5);
      g.fillStyle(p.c === 'b' ? PAPER : INK, p.a); g.fillCircle(p.x, p.y, 2.5);
    }
    g.fillStyle(INK, 1).fillRoundedRect(this.bucket - BW / 2, BY - 8, BW, 30, 8);
    g.fillStyle(GOLD, 1).fillRect(this.bucket - BW / 2 + 8, BY - 8, BW - 16, 5);
    const c = Math.cos(this.aim), s = Math.sin(this.aim);
    if (this.state === 'aim') { // aim preview: same physics, stops at the first peg
      const sim = { x: LX + c * 38, y: LY + s * 38, vx: c * R.launch, vy: s * R.launch, c: this.color };
      g.fillStyle(this.color === 'w' ? PAPER : INK, 0.85);
      for (let i = 0; i < 240; i++) {
        if (step(sim, this.pegs, 1 / 120, () => true) || sim.y > H) break;
        if (i % 5 === 0) g.fillCircle(sim.x, sim.y, 3 - i / 160);
      }
    }
    g.lineStyle(18, INK, 1).lineBetween(LX, LY, LX + c * 40, LY + s * 40);
    g.fillStyle(INK, 1).fillCircle(LX, LY, 26);
    g.fillStyle(GOLD, 1).fillCircle(LX, LY, 6);
    if (this.state === 'aim') { const w = this.color === 'w'; g.fillStyle(w ? PAPER : INK, 1).fillCircle(LX + c * 40, LY + s * 40, R.ballR); g.lineStyle(2, w ? INK : PAPER, 1).strokeCircle(LX + c * 40, LY + s * 40, R.ballR); }
    if (b) {
      const w = b.c === 'w';
      this.trail.forEach((q, i) => { g.fillStyle(w ? PAPER : INK, i / this.trail.length * 0.4); g.fillCircle(q.x, q.y, R.ballR * i / this.trail.length); });
      g.fillStyle(w ? PAPER : INK, 1).fillCircle(b.x, b.y, R.ballR);
      g.lineStyle(2.5, w ? INK : PAPER, 1).strokeCircle(b.x, b.y, R.ballR);
    }
    for (const q of this.parts) { g.fillStyle(q.c, Math.min(1, q.l * 2.5)); g.fillRect(q.x - 3, q.y - 3, 6, 6); }
    const l = this.pegs.filter(p => p.c !== 'n' && !p.gone).length;
    this.tLeft.setText('BALLS ' + this.balls);
    this.tSub.setText('TARGETS LEFT ' + l + (this.state === 'fly' ? '   FLIPS ' + this.flips : '   BALL ' + (this.color === 'w' ? 'WHITE' : 'BLACK')));
    this.tScore.setText(this.score.toLocaleString('en'));
  }
}

// Keyboard: Space flip · Enter shoot · ←/→ aim · R restart · N/P next/previous level (for level testing)
window.addEventListener('keydown', e => {
  const sc = KEY.scene; if (!sc || sc.state === 'none') return;
  if (e.code === 'Space') { e.preventDefault(); sc.flip(); }
  else if (e.code === 'KeyR') sc.goto(sc.li);
  else if (e.code === 'KeyN') sc.goto(sc.li + 1);
  else if (e.code === 'KeyP') sc.goto(sc.li - 1);
  else if (e.code === 'Enter' && sc.state === 'aim') sc.shoot();
  else if (e.code === 'ArrowLeft' && sc.state === 'aim') sc.aim = Math.min(Math.PI - 0.12, sc.aim + 0.03);
  else if (e.code === 'ArrowRight' && sc.state === 'aim') sc.aim = Math.max(0.12, sc.aim - 0.03);
});

// The play scene: turn flow, scoring, input and everything the player sees.
// Rules/tuning → rules.js · ball movement → physics.js · colours → colors.js · levels → src/levels/*.json
import Phaser from 'phaser';
import { R, W, H, LX, LY, BY, BW, FONT } from './rules.js';
import { step, pegForce } from './physics.js';
import { colorOf, css } from './colors.js';
import { LEVELS, LEVEL_ERRORS, playOf } from './levels.js';
import { beep, star } from './fx.js';
import { RULES, pegRule } from '../game-rules.js';
import bucketUrl from '../../assets/bucket-red.png'; // art by Gura: every peg is this paint bucket

export const KEY = { scene: null };
// The board is a wall (#ddd6cd); a paint bucket at the top throws the paint ball at it.
const WALL = 0xddd6cd, INK = 0x2b2722, WHITE = 0xffffff, GOLD = 0xffb703;
const lerpColor = (a, b, t) => {
  const c = (s) => Math.round(((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * t));
  return (c(16) << 16) | (c(8) << 8) | c(0);
};
const lighten = (c, t) => lerpColor(c, WHITE, t);

export class Play extends Phaser.Scene {
  constructor() { super('play'); }
  preload() { this.load.image('bucket', bucketUrl); }
  init(data) { this.li = Phaser.Math.Clamp(data?.level ?? 0, 0, Math.max(0, LEVELS.length - 1)); }

  create() {
    KEY.scene = this;
    const bg = this.add.graphics();
    bg.fillStyle(WALL, 1).fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) { // fine plaster grain
      bg.fillStyle(Math.random() < 0.5 ? 0x000000 : WHITE, 0.03 + Math.random() * 0.04);
      bg.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    bg.fillStyle(0x000000, 0.06).fillRect(0, 0, W, 132);  // shelf the bucket slides along
    bg.fillStyle(0x000000, 0.12).fillRect(0, 132, W, 3);
    if (!LEVELS.length) return this.noLevels();

    this.lv = playOf(LEVELS[this.li]);
    const colored = this.lv.colors > 0;
    Object.assign(this, {
      balls: R.balls, score: 0, state: 'aim', aim: Math.PI / 2, color: colored ? 1 : 0, ball: null,
      parts: [], trail: [], acc: 0, t: 0, hits: 0, flips: 0, slow: 0, bucket: W / 2, won: false,
      total: this.lv.pegs.length, cx: LX, ptr: null, rings: [],
    });
    // what must be cleared and what counts for stars: RULES.pegTypes / RULES.neutral (src/game-rules.js)
    this.targets = this.lv.pegs.filter(p => pegRule(p.type).mustClear);
    if (!this.targets.length) this.targets = this.lv.pegs.filter(p => p.color > 0);
    if (!this.targets.length) this.targets = this.lv.pegs;

    this.paint = this.add.graphics();             // paint splashes stay on the board
    const walls = this.add.graphics();
    for (const L of this.lv.lines) {
      walls.lineStyle(R.lineW + 4, 0x000000, 0.12).lineBetween(L.x1 + 2, L.y1 + 3, L.x2 + 2, L.y2 + 3);
      walls.lineStyle(R.lineW, 0x5a534b, 1).lineBetween(L.x1, L.y1, L.x2, L.y2);
      walls.fillStyle(0x5a534b, 1).fillCircle(L.x1, L.y1, R.lineW / 2).fillCircle(L.x2, L.y2, R.lineW / 2);
    }
    this.textures.get('bucket').setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.under = this.add.graphics();             // glows, tethers and ripples under the pegs
    // every peg is Gura's paint bucket, its paint recoloured to the peg's colour
    for (let id = 0; id <= this.lv.colors; id++) this.bucketTexture(id);
    for (const p of this.lv.pegs) p.spr = this.add.image(p.x, p.y, 'bucket-' + p.color).setScale(R.pegSprite / 64);
    this.g = this.add.graphics();

    const st = { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: '#2b2722' };
    this.tScore = this.add.text(W - 20, 14, '0', { ...st, fontSize: '30px' }).setOrigin(1, 0);
    this.tSub = this.add.text(20, 50, '', { ...st, fontSize: '14px', fontStyle: '500', color: '#6b6259' });
    this.add.text(W - 20, 52, `LEVEL ${this.li + 1}/${LEVELS.length} · ${this.lv.name.toUpperCase()}`, { ...st, fontSize: '14px', fontStyle: '500', color: '#6b6259' }).setOrigin(1, 0);
    if (LEVEL_ERRORS.length) this.add.text(W / 2, H - 6, `${LEVEL_ERRORS.length} level file(s) skipped: see the browser console`, { ...st, fontSize: '13px', fontStyle: '500', color: '#b5470b' }).setOrigin(0.5, 1);
    this.tBig = this.add.text(W / 2, H / 2 - 240, 'LAST TARGET!', { ...st, fontSize: '44px', color: '#ffb703', stroke: '#2b2722', strokeThickness: 10 }).setOrigin(0.5).setAlpha(0);

    this.input.on('pointermove', p => { this.ptr = { x: p.x, y: p.y }; this.aimAt(p); });
    this.input.on('pointerdown', p => {
      if (this.state === 'over') { this.goto(this.won ? this.li + 1 : this.li); return; }
      if (p.rightButtonDown()) { this.cycle(); return; }
      if (this.state === 'aim') { this.aimAt(p); this.shoot(); } else this.cycle();
    });
    this.input.on('wheel', (p, o, dx, dy) => { if (this.state === 'aim') this.cycle(dy > 0 ? 1 : -1); });
  }

  // Copy of assets/bucket-red.png with its red paint swapped for colour `id` (shading kept)
  bucketTexture(id) {
    const key = 'bucket-' + id; if (this.textures.exists(key)) return;
    const src = this.textures.get('bucket').getSourceImage(), w = src.width, h = src.height;
    const tex = this.textures.createCanvas(key, w, h), ctx = tex.getContext();
    ctx.drawImage(src, 0, 0);
    const img = ctx.getImageData(0, 0, w, h), d = img.data, c = colorOf(id);
    const cr = (c >> 16) & 255, cg = (c >> 8) & 255, cb = c & 255;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] && d[i] > 110 && d[i + 1] < 90 && d[i + 2] < 90) { // red paint pixel
        const k = Math.min(1.15, d[i] / 205);
        d[i] = Math.min(255, cr * k); d[i + 1] = Math.min(255, cg * k); d[i + 2] = Math.min(255, cb * k);
      }
    }
    ctx.putImageData(img, 0, 0); tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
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
    let a = Math.atan2(p.y - LY, p.x - this.cx);
    if (a < 0) a = p.x < this.cx ? Math.PI : 0;
    this.aim = Phaser.Math.Clamp(a, 0.1, Math.PI - 0.1);
  }
  shoot() {
    const c = Math.cos(this.aim), s = Math.sin(this.aim);
    this.ball = { x: this.cx + c * 46, y: LY + s * 46, vx: c * R.launch, vy: s * R.launch, color: this.color };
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
  splash(x, y, c, big = false) { // paint thrown on the wall: a blot, spatter, and drips that run down
    const pg = this.paint, k = big ? 1.4 : 1;
    pg.fillStyle(c, 0.85); pg.fillCircle(x, y, (13 + Math.random() * 6) * k);
    for (let i = 0; i < 7; i++) { const a = Math.random() * 6.283, d = (8 + Math.random() * 10) * k; pg.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, (5 + Math.random() * 6) * k); }
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * 6.283, d = (22 + Math.random() * 46) * k;
      pg.fillStyle(c, 0.55 + Math.random() * 0.4); pg.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 1 + Math.random() * 3.5);
    }
    for (let i = 0, n = 1 + Math.floor(Math.random() * (big ? 4 : 3)); i < n; i++) {
      const dx = x + (Math.random() - 0.5) * 22 * k, len = 18 + Math.random() * 60 * k, w = 2 + Math.random() * 3;
      pg.fillStyle(c, 0.8); pg.fillRect(dx - w / 2, y, w, len); pg.fillCircle(dx, y + len, w * 0.9);
    }
  }
  pop(x, y, str, color, size = 20) {
    const t = this.add.text(x, y, str, { fontFamily: FONT, fontSize: size + 'px', fontStyle: '800', color, stroke: '#2b2722', strokeThickness: 5 }).setOrigin(0.5);
    this.tweens.add({ targets: t, y: y - 46, alpha: 0, scale: 1.25, duration: 800, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  hit(p) {
    const rule = pegRule(p.type), col = colorOf(p.color);
    if (p.hp > 1) { // a tough peg: this hit only cracks it
      if (this.t - p.cool < 150) return; // one touch = one hit
      p.cool = this.t; p.hp--; p.cracks = (p.cracks || 0) + 1;
      this.burst(p.x, p.y, col, 10, 200); this.splash(p.x, p.y, col, false);
      beep(200, 0.08, 'square', 0.06); this.cameras.main.shake(50, 0.002);
      return;
    }
    p.gone = true; this.hits++; p.spr?.destroy();
    const S = RULES.scoring, same = p.color && p.color === this.ball.color;
    const base = Math.round(rule.points * (p.color ? 1 : RULES.neutral.pointsMultiplier));
    const mult = Math.min(S.comboMax, 1 + Math.floor(this.hits / S.comboEvery)) * (same ? S.sameColorMultiplier : 1);
    const pts = base * mult;
    this.score += pts;
    if (pts) this.pop(p.x, p.y - 22, '+' + pts + (mult > 1 ? ' ×' + mult : ''), p.color ? css(col) : '#ffffff', same ? 24 : 20);
    // explosion: shockwave + flash + colour shards + sparks + paint that stays
    const big = rule.mustClear || rule.extraBalls > 0 || rule.hits > 1 || mult > 1;
    this.rings.push({ x: p.x, y: p.y, c: col, t: 0, big });
    this.burst(p.x, p.y, col, big ? 40 : 26, big ? 420 : 300);
    this.burst(p.x, p.y, lighten(col, 0.6), big ? 12 : 6, 260);
    this.splash(p.x, p.y, col, big);
    beep(262 * 2 ** (Math.min(this.hits, 24) / 12), 0.12, 'triangle', 0.1);
    if (rule.extraBalls > 0) { this.balls += rule.extraBalls; this.pop(p.x, p.y - 50, `+${rule.extraBalls} BALL`, '#ffb703', 24); beep(880, 0.2, 'sine', 0.1); }
    this.cameras.main.shake(big ? 130 : 60, big ? 0.006 : 0.0025);
    if (R.takeColor && p.color && p.color !== this.ball.color) { this.ball.color = this.color = p.color; }
  }
  targetsLeft() { return this.targets.filter(p => !p.gone); }
  endTurn(free) {
    this.ball = null; this.tBig.setAlpha(0);
    if (free) { this.balls += RULES.catcher.freeBalls; this.pop(this.bucket, BY - 34, 'FREE BALL', '#ffb703', 24); beep(660, 0.25, 'sine', 0.12); }
    if (!this.targetsLeft().length) this.over(true);
    else if (this.balls <= 0) this.over(false);
    else this.state = 'aim';
  }
  over(win) {
    this.state = 'over'; this.won = win;
    const counted = this.lv.pegs.filter(p => pegRule(p.type).countsForStars && (p.color || RULES.neutral.countsForStars));
    const frac = counted.length ? counted.filter(p => p.gone).length / counted.length : 1;
    const n = win ? 1 + (frac >= RULES.stars.two) + (frac >= RULES.stars.three) : 0;
    const left = win ? this.balls * RULES.scoring.leftoverBallPoints : 0;
    this.score += left;
    this.add.rectangle(W / 2, H / 2, W, H, INK, 0.84);
    this.add.text(W / 2, H / 2 - 140, win ? 'LEVEL CLEARED' : 'OUT OF BALLS', { fontFamily: FONT, fontSize: '54px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    const g = this.add.graphics();
    for (let i = 0; i < 3; i++) star(g, W / 2 + (i - 1) * 100, H / 2 - 34, 40, i < n ? GOLD : 0x3a3560);
    this.add.text(W / 2, H / 2 + 50, 'SCORE ' + this.score.toLocaleString('en'), { fontFamily: FONT, fontSize: '32px', fontStyle: '800', color: '#ffd23f' }).setOrigin(0.5);
    this.add.text(W / 2, H / 2 + 92, `${Math.round(frac * 100)}% of the pegs cleared` + (left ? `  ·  +${left.toLocaleString('en')} for ${this.balls} ball(s) left` : ''), { fontFamily: FONT, fontSize: '18px', color: '#b9b4e6' }).setOrigin(0.5);
    const next = win ? (this.li + 1 < LEVELS.length ? 'click for the next level' : 'click to start again from level 1') : 'click or press R to try again';
    this.add.text(W / 2, H / 2 + 140, next, { fontFamily: FONT, fontSize: '20px', color: '#ffffff' }).setOrigin(0.5);
    beep(win ? 523 : 160, 0.4, 'triangle', 0.12);
  }

  physics(h) {
    const b = this.ball;
    step(b, this.lv, h, p => this.hit(p));
    this.slow = Math.hypot(b.vx, b.vy) < 35 ? this.slow + h : 0;
    if (this.slow > R.stuckSeconds) { this.slow = 0; b.vy += 220; b.vx += (Math.random() - 0.5) * 200; }
    if (RULES.catcher.enabled && b.vy > 0 && b.y + R.ballR > BY && b.y < BY + 16 && Math.abs(b.x - this.bucket) < BW / 2 - 4) return this.endTurn(true);
    if (b.y > H + 30) this.endTurn(false);
  }
  update(time, delta) {
    if (this.state === 'none') return;
    this.t += delta;
    this.bucket = W / 2 + (W / 2 - BW / 2 - 40) * Math.sin(this.t * 0.0008);
    this.cx = LX + R.cannonSweep * Math.sin(this.t / 1000 * R.cannonSpeed);
    if (this.ptr) this.aimAt(this.ptr);
    let scale = 1;
    if (this.state === 'fly') {
      const l = this.targetsLeft();
      if (l.length === 1 && Math.hypot(l[0].x - this.ball.x, l[0].y - this.ball.y) < R.slowmoRadius) scale = R.lastSlowmo;
      this.tBig.setAlpha(scale < 1 ? 1 : Math.max(0, this.tBig.alpha - 0.05));
      this.acc += Math.min(delta, 50) / 1000 * scale;
      const hh = 1 / 240;
      while (this.acc >= hh && this.state === 'fly') { this.acc -= hh; this.physics(hh); }
      if (this.ball) { this.trail.push({ x: this.ball.x, y: this.ball.y, c: this.ball.color }); if (this.trail.length > 18) this.trail.shift(); }
    }
    const dt = delta / 1000 * scale;
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 500 * dt; q.l -= dt; }
    this.parts = this.parts.filter(q => q.l > 0);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter(r => r.t < 0.45);
    this.draw();
  }

  draw() {
    const g = this.g, b = this.ball, T = this.t / 1000; g.clear();
    // pegs (paint buckets): most sit faded; targets and bonus buckets glow, and any bucket acting on the
    // ball lights up (pull draws a faint tether, push a ripple)
    const u = this.under; u.clear();
    for (const p of this.lv.pegs) {
      if (p.gone) continue;
      const rule = pegRule(p.type), col = colorOf(p.color), r = R.pegR, special = rule.mustClear || rule.extraBalls > 0;
      const f = b ? pegForce(b, p, this.lv.colors) : null;
      let lit = special;
      if (f) {
        const s = Math.min(1, Math.hypot(f[0], f[1]) / 1500);
        if (!f[2]) { u.lineStyle(2 + 3 * s, col, 0.15 + 0.45 * s); u.lineBetween(b.x, b.y, p.x, p.y); }
        else { u.lineStyle(2, col, 0.5 * s + 0.15); u.strokeCircle(p.x, p.y, r + 10 + 10 * s + 4 * Math.sin(T * 12)); }
        u.fillStyle(col, 0.3 + 0.3 * s); u.fillCircle(p.x, p.y, r + 10);
        lit = true;
      } else if (special) { u.fillStyle(col, 0.3 + 0.1 * Math.sin(T * 4)); u.fillCircle(p.x, p.y, r + 10); }
      p.spr.setAlpha(lit ? 1 : 0.62);
      if (rule.mustClear) { g.lineStyle(3, INK, 0.9); g.strokeCircle(p.x, p.y, r + 7 + Math.sin(T * 4) * 1.2); }
      if (rule.extraBalls > 0) star(g, p.x + r * 0.9, p.y - r * 0.9, 7, GOLD);
      if (p.hp > 1 || p.cracks) { // tough peg: hits left as dots, cracks drawn over the bucket
        for (let i = 0; i < p.hp; i++) { g.fillStyle(INK, 0.85); g.fillCircle(p.x - (p.hp - 1) * 4 + i * 8, p.y + r + 8, 2.5); }
        for (let i = 0; i < (p.cracks || 0); i++) { const a = 0.6 + i * 2.1; g.lineStyle(2, INK, 0.9); g.lineBetween(p.x, p.y, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); }
      }
    }
    // explosions: shockwave ring + flash
    for (const q of this.rings) {
      const k = q.t / 0.45, e = 1 - (1 - k) ** 3, R0 = q.big ? 95 : 60;
      g.lineStyle((1 - k) * (q.big ? 10 : 6) + 1, q.c, 1 - k); g.strokeCircle(q.x, q.y, 10 + R0 * e);
      g.lineStyle((1 - k) * 3, lighten(q.c, 0.5), (1 - k) * 0.8); g.strokeCircle(q.x, q.y, 6 + R0 * 0.7 * e);
      if (k < 0.35) { g.fillStyle(q.c, (0.35 - k) * 2.4); g.fillCircle(q.x, q.y, 22 + 30 * k); g.fillStyle(WHITE, (0.35 - k) * 2); g.fillCircle(q.x, q.y, 8 + 8 * k); }
    }
    // launcher + short aim guide (direction only)
    const c = Math.cos(this.aim), s = Math.sin(this.aim), bc = colorOf(this.state === 'aim' ? this.color : (b ? b.color : this.color));
    const X = this.cx;
    g.lineStyle(4, 0x000000, 0.18).lineBetween(LX - R.cannonSweep - 40, LY, LX + R.cannonSweep + 40, LY); // rail
    if (this.state === 'aim') for (let i = 1; i <= 7; i++) { g.fillStyle(bc, 0.85 - i * 0.1); g.fillCircle(X + c * (56 + i * 20), LY + s * (56 + i * 20), 4.5 - i * 0.35); }
    g.lineStyle(20, 0x3d3a36, 1).lineBetween(X, LY, X + c * 44, LY + s * 44);
    g.fillStyle(0x3d3a36, 1).fillCircle(X, LY, 30);
    g.fillStyle(bc, 1).fillCircle(X, LY, 12);
    if (this.state === 'aim') { g.fillStyle(bc, 1).fillCircle(X + c * 44, LY + s * 44, R.ballR); g.fillStyle(WHITE, 0.5).fillCircle(X + c * 44 - 3, LY + s * 44 - 3, 3.5); }
    // paint tray at the bottom: catch the ball for a free one
    if (RULES.catcher.enabled) {
    g.fillStyle(0x000000, 0.12).fillRoundedRect(this.bucket - BW / 2 + 3, BY + 2, BW, 26, 8);
    g.fillStyle(0x5a534b, 1).fillRoundedRect(this.bucket - BW / 2, BY - 4, BW, 26, 8);
    g.fillStyle(GOLD, 1).fillRoundedRect(this.bucket - BW / 2 + 6, BY - 4, BW - 12, 8, 4);
    }
    // colour picker dots under the launcher
    if (this.state === 'aim') for (let i = 1; i <= this.lv.colors; i++) {
      const x = 20 + i * 24, y = 86;
      if (i === this.color) { g.lineStyle(2, INK, 1).strokeCircle(x, y, 11); }
      g.fillStyle(colorOf(i), 1).fillCircle(x, y, i === this.color ? 8 : 6);
    }
    // ball and trail
    if (b) {
      this.trail.forEach((q, i) => { const k = i / this.trail.length; g.fillStyle(colorOf(q.c), k * 0.5); g.fillCircle(q.x, q.y, R.ballR * k); });
      const bcol = colorOf(b.color);
      g.fillStyle(bcol, 0.3).fillCircle(b.x, b.y, R.ballR + 7);
      g.fillStyle(bcol, 1).fillCircle(b.x, b.y, R.ballR);
      g.lineStyle(2, INK, 0.9).strokeCircle(b.x, b.y, R.ballR);
      g.fillStyle(WHITE, 0.6).fillCircle(b.x - 3, b.y - 3, 3.5);
    }
    for (const q of this.parts) { g.fillStyle(q.c, Math.min(1, q.l * 2.2)); g.fillCircle(q.x, q.y, q.r); }
    // HUD: balls as dots
    for (let i = 0; i < Math.min(this.balls, 20); i++) { g.fillStyle(INK, 0.85); g.fillCircle(28 + i * 20, 28, 7); }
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

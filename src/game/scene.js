// The play scene: turn flow, scoring, input and everything the player sees.
// Rules/tuning → rules.js · ball movement → physics.js · colours → colors.js · levels → src/levels/*.json
import Phaser from 'phaser';
import { R, W, H, LX, LY, BY, BW, FONT, NAME } from './rules.js';
import { step, pegForce } from './physics.js';
import { colorOf, css, HUES, spriteOf, SPRITE } from './colors.js';
import { LEVELS, LEVEL_ERRORS, playOf, saveBest } from './levels.js';
import { beep, star, PX, snap, pxDisc, pxRing, pxLine, pxSquare } from './fx.js';
import { RULES, pegRule } from '../game-rules.js';
// Gura's pixel art: assets/ball_<colour>_0001.png and assets/bucket_<colour>_0001.png
const ART = import.meta.glob('../../assets/*_0001.png', { eager: true, import: 'default' });

export const KEY = { scene: null };
// Pixel-art look: the board is a wall (#ddd6cd), every peg is a paint bucket, the cannon throws paint balls.
const WALL = 0xddd6cd, INK = 0x2b2722, WHITE = 0xffffff, GOLD = 0xffb703;
const lerpColor = (a, b, t) => {
  const c = (s) => Math.round(((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * t));
  return (c(16) << 16) | (c(8) << 8) | c(0);
};
const lighten = (c, t) => lerpColor(c, WHITE, t);

export class Play extends Phaser.Scene {
  constructor() { super('play'); }
  preload() {
    for (const [path, url] of Object.entries(ART)) {
      const m = path.match(/(ball|bucket)_(\w+)_0001\.png$/); if (m) this.load.image(`${m[1]}-${m[2]}`, url);
    }
  }
  // a sprite for a ball or bucket of colour id (Gura's art; ids above 4 are the blank art tinted)
  sprite(kind, id, x, y, size) {
    const { key, tint } = spriteOf(kind, id);
    return this.add.image(x, y, key).setScale(size / 64).setTint(tint);
  }
  setSprite(img, kind, id) { const { key, tint } = spriteOf(kind, id); img.setTexture(key).setTint(tint); }
  init(data) { this.li = Phaser.Math.Clamp(data?.level ?? 0, 0, Math.max(0, LEVELS.length - 1)); }

  create() {
    KEY.scene = this;
    const bg = this.add.graphics();
    bg.fillStyle(WALL, 1).fillRect(0, 0, W, H);
    for (let y = 0, row = 0; y < H; y += 32, row++) { // pixel brick wall
      bg.fillStyle(0x000000, 0.045).fillRect(0, y, W, PX / 2);
      for (let x = (row % 2) * 32; x < W; x += 64) bg.fillRect(x, y, PX / 2, 32);
    }
    for (let i = 0; i < 900; i++) { bg.fillStyle(Math.random() < 0.5 ? 0x000000 : WHITE, 0.04 + Math.random() * 0.05); bg.fillRect(snap(Math.random() * W), snap(Math.random() * H), PX, PX); }
    bg.fillStyle(0x000000, 0.07).fillRect(0, 0, W, 132);   // shelf the cannon slides along
    bg.fillStyle(0x000000, 0.16).fillRect(0, 132, W, PX);
    if (!LEVELS.length) return this.noLevels();

    this.lv = playOf(LEVELS[this.li]);
    const colored = this.lv.colors > 0;
    Object.assign(this, {
      balls: R.balls, score: 0, state: 'aim', aim: Math.PI / 2, color: colored ? 1 : 0, ball: null,
      parts: [], trail: [], acc: 0, t: 0, hits: 0, flips: 0, slow: 0, bucket: W / 2, won: false,
      total: this.lv.pegs.filter(p => !p.dead).length || 1, cx: LX, ptr: null, rings: [], charge: 0,
    });
    // what must be cleared and what counts for stars: RULES.pegTypes / RULES.neutral (src/game-rules.js)
    this.targets = this.lv.pegs.filter(p => pegRule(p.type).mustClear);
    if (!this.targets.length) this.targets = this.lv.pegs.filter(p => p.color > 0);
    if (!this.targets.length) this.targets = this.lv.pegs.filter(p => !p.dead);

    this.paint = this.add.graphics();             // paint splashes stay on the board
    const walls = this.add.graphics();
    for (const L of this.lv.lines) {
      pxLine(walls, L.x1 + PX, L.y1 + PX, L.x2 + PX, L.y2 + PX, R.lineW + 2, 0x000000, 0.15);
      pxLine(walls, L.x1, L.y1, L.x2, L.y2, R.lineW + 2, 0x5a534b, 1);
    }
    this.under = this.add.graphics();             // glows, tethers and ripples under the pegs
    // every peg is Gura's paint bucket in its colour; a dead (empty) bucket is the blank one, greyed
    for (const p of this.lv.pegs) {
      p.spr = this.sprite('bucket', p.color, snap(p.x), snap(p.y), R.pegSprite);
      if (p.dead) p.spr.setTint(0x9a9188);
    }
    this.g = this.add.graphics();
    this.aimBall = this.sprite('ball', 0, 0, 0, R.ballSprite);
    this.ballSpr = this.sprite('ball', 0, 0, 0, R.ballSprite).setVisible(false);
    this.picker = [];                             // colour picker: one of Gura's balls per level colour
    for (let i = 1; i <= this.lv.colors; i++) this.picker.push(this.sprite('ball', i, 24 + i * 28, 90, 20));
    this.hudBalls = [];                           // balls left
    for (let i = 0; i < 20; i++) this.hudBalls.push(this.sprite('ball', 0, 28 + i * 22, 28, 18));

    const st = { fontFamily: FONT, fontSize: '16px', color: '#2b2722' };
    this.tScore = this.add.text(W - 20, 16, '0', { ...st, fontSize: '24px' }).setOrigin(1, 0);
    this.tSub = this.add.text(20, 52, '', { ...st, fontSize: '10px', color: '#6b6259' });
    this.add.text(W / 2, 14, NAME, { ...st, fontSize: '24px', color: '#ffffff', stroke: '#2b2722', strokeThickness: 6 }).setOrigin(0.5, 0)
      .setTint(HUES[0], HUES[2], HUES[1], HUES[3]);
    this.add.text(W - 20, 52, `LEVEL ${this.li + 1}/${LEVELS.length} ${this.lv.name.toUpperCase()}`, { ...st, fontSize: '10px', color: '#6b6259' }).setOrigin(1, 0);
    if (LEVEL_ERRORS.length) this.add.text(W / 2, H - 8, `${LEVEL_ERRORS.length} LEVEL FILE(S) SKIPPED: SEE THE CONSOLE`, { ...st, fontSize: '10px', color: '#b5470b' }).setOrigin(0.5, 1);
    this.tBig = this.add.text(W / 2, H / 2 - 240, 'LAST TARGET!', { ...st, fontSize: '32px', color: '#ffb703', stroke: '#2b2722', strokeThickness: 8 }).setOrigin(0.5).setAlpha(0);
    this.tMenu = this.add.text(W - 20, 72, '< LEVELS (ESC)', { ...st, fontSize: '10px', color: '#6b6259' })
      .setOrigin(1, 0).setInteractive({ useHandCursor: true })
      .on('pointerover', () => this.tMenu.setColor('#2b2722')).on('pointerout', () => this.tMenu.setColor('#6b6259'));

    this.input.on('pointermove', p => { this.ptr = { x: p.x, y: p.y }; this.aimAt(p); });
    this.input.on('pointerdown', (p, over) => {
      if (over.includes(this.tMenu)) { this.menu(); return; }
      if (this.state === 'over') { this.goto(this.won ? this.li + 1 : this.li); return; }
      if (p.rightButtonDown()) { this.cycle(); return; }
      if (this.state === 'aim') { this.aimAt(p); this.startCharge(); } else if (this.state === 'fly') this.cycle();
    });
    this.input.on('pointerup', () => this.release());
    this.input.on('gameout', () => this.release());
    this.input.on('wheel', (p, o, dx, dy) => { if (this.state === 'aim') this.cycle(dy > 0 ? 1 : -1); });
  }

  noLevels() {
    this.state = 'none';
    const lines = LEVEL_ERRORS.flatMap(e => [e.file + ':', ...e.err.slice(0, 6).map(x => '  ' + x)]);
    this.add.text(40, 60, ['NO PLAYABLE LEVEL', '', ...(lines.length ? lines : ['src/levels/ has no level files'])].join('\n'),
      { fontFamily: FONT, fontSize: '12px', color: '#2b2722', lineSpacing: 8, wordWrap: { width: W - 80 } });
  }
  menu() { this.scene.start('select', { level: this.li }); }
  goto(i) { this.scene.restart({ level: ((i % LEVELS.length) + LEVELS.length) % LEVELS.length }); }

  aimAt(p) {
    if (this.state !== 'aim') return;
    let a = Math.atan2(p.y - LY, p.x - this.cx);
    if (a < 0) a = p.x < this.cx ? Math.PI : 0;
    this.aim = Phaser.Math.Clamp(a, 0.1, Math.PI - 0.1);
  }
  // charged shot: press starts charging, release shoots; power 0..1 grows with the time held
  power() { return Math.min(1, this.charge / R.chargeTime); }
  startCharge() { if (this.state !== 'aim') return; this.state = 'charge'; this.charge = 0; beep(200, 0.05, 'sine', 0.05); }
  release() { if (this.state === 'charge') this.shoot(); }
  shoot() {
    const c = Math.cos(this.aim), s = Math.sin(this.aim), pw = this.power(), v = R.launchMin + (R.launchMax - R.launchMin) * pw;
    this.ball = { x: this.cx + c * 46, y: LY + s * 46, vx: c * v, vy: s * v, color: this.color };
    this.burst(this.ball.x, this.ball.y, colorOf(this.color), Math.round(10 + 30 * pw), 200 + 300 * pw, true);
    this.balls--; this.hits = 0; this.flips = R.flipsPerShot; this.trail = []; this.slow = 0; this.acc = 0;
    this.state = 'fly'; beep(120 + 120 * pw, 0.15 + 0.1 * pw, 'square', 0.05 + 0.04 * pw);
    this.cameras.main.shake(70 + 120 * pw, 0.002 + 0.006 * pw);
  }
  // change the ball colour: before the shot freely, during the flight a limited number of times
  cycle(dir = 1) { this.setColor(this.lv.colors ? (((this.color - 1 + dir) % this.lv.colors) + this.lv.colors) % this.lv.colors + 1 : 0); }
  setColor(c) {
    if (!this.lv.colors || c < 1 || c > this.lv.colors) return;
    if (this.state === 'aim' || this.state === 'charge') { this.color = c; beep(420 + c * 90, 0.06); return; }
    if (this.state !== 'fly' || c === this.ball.color) return;
    if (this.flips <= 0) { beep(90, 0.08, 'sawtooth', 0.05); return; }
    this.flips--; this.ball.color = this.color = c;
    this.burst(this.ball.x, this.ball.y, colorOf(c), 14, 220);
    beep(420 + c * 90, 0.09, 'sine', 0.1);
  }

  // n is the base amount; R.fx multiplies it. rainbow mixes in other paint colours, white and gold.
  burst(x, y, c, n, sp = 180, rainbow = false) {
    n = Math.round(n * R.fx);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * sp, roll = Math.random();
      const col = !rainbow || roll < 0.55 ? (Math.random() < 0.3 ? lighten(c, 0.35) : c)
        : roll < 0.8 ? HUES[Math.floor(Math.random() * HUES.length)] : roll < 0.9 ? WHITE : GOLD;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, l: 0.45 + Math.random() * 0.6, c: col,
        s: Math.random() < 0.7 ? PX : PX * 2 });
    }
    if (this.parts.length > 4000) this.parts.splice(0, this.parts.length - 4000);
  }
  splash(x, y, c, big = false) { // pixel paint thrown on the wall: a blot, spatter, and drips that run down
    const pg = this.paint, k = big ? 1.4 : 1;
    pxDisc(pg, x, y, (13 + Math.random() * 6) * k, c, 0.9);
    for (let i = 0; i < 6; i++) { const a = Math.random() * 6.283, d = (10 + Math.random() * 10) * k; pxDisc(pg, x + Math.cos(a) * d, y + Math.sin(a) * d, (5 + Math.random() * 6) * k, c, 0.9); }
    for (let i = 0; i < 12 * R.fx; i++) {
      const a = Math.random() * 6.283, d = (22 + Math.random() * 70) * k;
      pxSquare(pg, x + Math.cos(a) * d, y + Math.sin(a) * d, Math.random() < 0.75 ? PX : PX * 2, Math.random() < 0.8 ? c : lighten(c, 0.4), 0.6 + Math.random() * 0.4);
    }
    for (let i = 0, n = 1 + Math.floor(Math.random() * (big ? 4 : 3)); i < n; i++) {
      const dx = snap(x + (Math.random() - 0.5) * 24 * k), len = snap(16 + Math.random() * 60 * k), w = Math.random() < 0.6 ? PX : PX * 2;
      pg.fillStyle(c, 0.9); pg.fillRect(dx, snap(y), w, len); pg.fillRect(dx - PX / 2, snap(y) + len, w + PX, PX * 1.5);
    }
  }
  pop(x, y, str, color, size = 20) {
    const t = this.add.text(snap(x), snap(y), str, { fontFamily: FONT, fontSize: Math.round(size * 0.6) + 'px', color, stroke: '#2b2722', strokeThickness: 4 }).setOrigin(0.5);
    this.tweens.add({ targets: t, y: y - 48, alpha: 0, duration: 800, ease: 'Stepped', easeParams: [8], onComplete: () => t.destroy() });
  }

  hit(p) {
    const rule = pegRule(p.type), col = colorOf(p.color);
    if (p.dead) { // empty bucket: only a bump, nothing else
      if (this.t - p.cool < 120) return;
      p.cool = this.t;
      this.tweens.add({ targets: p.spr, scale: R.pegSprite / 64 * 1.18, duration: 70, yoyo: true });
      this.burst(p.x, p.y, 0xbdb5aa, 4, 120);
      beep(110, 0.05, 'square', 0.04);
      return;
    }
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
    this.burst(p.x, p.y, col, big ? 40 : 26, big ? 460 : 320, true);
    this.burst(p.x, p.y, lighten(col, 0.6), big ? 12 : 6, 260);
    if (big) this.burst(p.x, p.y, colorOf(this.ball.color), 14, 520, true);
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
    const counted = this.lv.pegs.filter(p => !p.dead && pegRule(p.type).countsForStars && (p.color || RULES.neutral.countsForStars));
    const frac = counted.length ? counted.filter(p => p.gone).length / counted.length : 1;
    if (win) for (let i = 0; i < 8; i++) this.burst(100 + Math.random() * (W - 200), 200 + Math.random() * 400, HUES[i % HUES.length], 30, 600, true);
    const n = win ? 1 + (frac >= RULES.stars.two) + (frac >= RULES.stars.three) : 0;
    const left = win ? this.balls * RULES.scoring.leftoverBallPoints : 0;
    this.score += left;
    if (win) saveBest(this.lv.file, n, this.score);
    this.add.rectangle(W / 2, H / 2, W, H, INK, 0.84);
    this.add.text(W / 2, H / 2 - 140, win ? 'LEVEL CLEARED' : 'OUT OF BALLS', { fontFamily: FONT, fontSize: '32px', color: '#ffffff' }).setOrigin(0.5);
    const g = this.add.graphics();
    for (let i = 0; i < 3; i++) this.pxStar(g, W / 2 + (i - 1) * 100, H / 2 - 34, 40, i < n ? GOLD : 0x4a4540);
    this.add.text(W / 2, H / 2 + 50, 'SCORE ' + this.score.toLocaleString('en'), { fontFamily: FONT, fontSize: '24px', color: '#ffd23f' }).setOrigin(0.5);
    this.add.text(W / 2, H / 2 + 92, `${Math.round(frac * 100)}% CLEARED` + (left ? `  +${left.toLocaleString('en')} FOR ${this.balls} BALL(S) LEFT` : ''), { fontFamily: FONT, fontSize: '12px', color: '#d8d0c4' }).setOrigin(0.5);
    const next = win ? (this.li + 1 < LEVELS.length ? 'CLICK FOR THE NEXT LEVEL' : 'CLICK TO START AGAIN') : 'CLICK OR PRESS R TO TRY AGAIN';
    this.add.text(W / 2, H / 2 + 140, next, { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setOrigin(0.5);
    this.add.text(W / 2, H / 2 + 172, 'ESC: LEVEL SELECT', { fontFamily: FONT, fontSize: '12px', color: '#d8d0c4' }).setOrigin(0.5);
    this.children.bringToTop(this.tMenu);
    beep(win ? 523 : 160, 0.4, 'triangle', 0.12);
  }

  pxStar(g, cx, cy, r, color) { // pixel star: blocks inside a 5-point star
    g.fillStyle(color, 1);
    const inside = (x, y) => { const a = Math.atan2(y, x) + Math.PI / 2, k = ((a % (Math.PI * 2 / 5)) + Math.PI * 2 / 5) % (Math.PI * 2 / 5) / (Math.PI * 2 / 5);
      const lim = r * (0.45 + 0.55 * Math.abs(1 - 2 * k) ** 1.6); return Math.hypot(x, y) <= lim; };
    for (let y = -r; y <= r; y += PX) for (let x = -r; x <= r; x += PX) if (inside(x + PX / 2, y + PX / 2)) g.fillRect(snap(cx + x), snap(cy + y), PX, PX);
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
    if (this.state === 'charge') this.charge += delta / 1000;
    let scale = 1;
    if (this.state === 'fly') {
      const l = this.targetsLeft();
      if (l.length === 1 && Math.hypot(l[0].x - this.ball.x, l[0].y - this.ball.y) < R.slowmoRadius) scale = R.lastSlowmo;
      this.tBig.setAlpha(scale < 1 ? 1 : Math.max(0, this.tBig.alpha - 0.05));
      this.acc += Math.min(delta, 50) / 1000 * scale;
      const hh = 1 / 240;
      while (this.acc >= hh && this.state === 'fly') { this.acc -= hh; this.physics(hh); }
      if (this.ball) {
        this.trail.push({ x: this.ball.x, y: this.ball.y, c: this.ball.color }); if (this.trail.length > 24) this.trail.shift();
        if (Math.random() < 0.9) this.burst(this.ball.x, this.ball.y, colorOf(this.ball.color), 0.5, 60, true); // sparkle trail
      }
    }
    const dt = delta / 1000 * scale;
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 500 * dt; q.vx *= 1 - 0.8 * dt; q.l -= dt; q.rot += q.spin * dt; }
    this.parts = this.parts.filter(q => q.l > 0);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter(r => r.t < 0.45);
    this.draw();
  }

  draw() {
    const g = this.g, b = this.ball, T = this.t / 1000; g.clear();
    // buckets: most sit a little faded; targets and bonus buckets glow, and any bucket acting on the ball
    // lights up (pull draws a dotted pixel tether, push a pixel ripple)
    const u = this.under; u.clear();
    for (const p of this.lv.pegs) {
      if (p.gone) continue;
      const rule = pegRule(p.type), col = colorOf(p.color), r = R.pegR, special = rule.mustClear || rule.extraBalls > 0;
      const f = b ? pegForce(b, p, this.lv.colors) : null;
      let lit = special;
      if (f) {
        const s = Math.min(1, Math.hypot(f[0], f[1]) / 1500);
        if (!f[2]) pxLine(u, b.x, b.y, p.x, p.y, PX + (s > 0.5 ? PX : 0), col, 0.25 + 0.5 * s, PX);
        else pxRing(u, p.x, p.y, r + 12 + 10 * s + 4 * Math.sin(T * 12), PX, col, 0.3 + 0.5 * s);
        pxDisc(u, p.x, p.y, r + 10, col, 0.3 + 0.3 * s);
        lit = true;
      } else if (special) pxDisc(u, p.x, p.y, r + 10, col, 0.3 + 0.1 * Math.sin(T * 4));
      if (p.dead) { p.spr.setAlpha(0.75); continue; }
      p.spr.setAlpha(lit ? 1 : 0.8);
      if (rule.mustClear) pxRing(g, p.x, p.y, r + 8 + (Math.sin(T * 4) > 0 ? PX : 0), PX, INK, 0.9);
      if (rule.extraBalls > 0) this.pxStar(g, p.x + r, p.y - r, 9, GOLD);
      if (p.hp > 1 || p.cracks) { // tough bucket: hits left as blocks, cracks drawn over it
        for (let i = 0; i < p.hp; i++) pxSquare(g, p.x - (p.hp - 1) * 5 + i * 10, p.y + r + 10, PX * 1.5, INK, 0.9);
        for (let i = 0; i < (p.cracks || 0); i++) { const a = 0.6 + i * 2.1; pxLine(g, p.x, p.y, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, PX, INK, 0.9); }
      }
    }
    // explosions: pixel shockwave rings + flash
    for (const q of this.rings) {
      const k = q.t / 0.45, e = 1 - (1 - k) ** 3, R0 = q.big ? 95 : 60;
      pxRing(g, q.x, q.y, 10 + R0 * e, q.big ? PX * 2 : PX, q.c, 1 - k);
      pxRing(g, q.x, q.y, 6 + R0 * 0.65 * e, PX, lighten(q.c, 0.5), (1 - k) * 0.8);
      if (k < 0.35) { pxDisc(g, q.x, q.y, 22 + 30 * k, q.c, (0.35 - k) * 2.4); pxDisc(g, q.x, q.y, 8 + 8 * k, WHITE, (0.35 - k) * 2); }
    }
    // cannon + aim guide (longer the harder the charge)
    const aiming = this.state === 'aim' || this.state === 'charge', pw = this.state === 'charge' ? this.power() : 0;
    const c = Math.cos(this.aim), s = Math.sin(this.aim), bcId = aiming ? this.color : (b ? b.color : this.color), bc = colorOf(bcId);
    const X = this.cx;
    g.fillStyle(0x000000, 0.2).fillRect(snap(LX - R.cannonSweep - 40), LY - PX / 2, snap(2 * R.cannonSweep + 80), PX); // rail
    if (aiming) { const n = 5 + Math.round(9 * pw); for (let i = 1; i <= n; i++) pxSquare(g, X + c * (56 + i * 20), LY + s * (56 + i * 20), i < n / 2 ? PX * 2 : PX, bc, 0.95 - i * 0.05); }
    if (this.state === 'charge') { // charge meter: pixel ring round the cannon, cold to hot, shaking when full
      const j = pw >= 1 ? (Math.sin(T * 60) > 0 ? PX : 0) : 0, steps = 28;
      pxRing(g, X, LY, 44, PX * 2, 0x000000, 0.18);
      for (let i = 0; i < steps * pw; i++) {
        const a = -Math.PI / 2 + (i / steps) * Math.PI * 2, t = i / steps;
        pxSquare(g, X + j + Math.cos(a) * 44, LY + Math.sin(a) * 44, PX * 2, t < 0.6 ? lerpColor(HUES[1], HUES[2], t / 0.6) : lerpColor(HUES[2], HUES[0], (t - 0.6) / 0.4), 1);
      }
      pxDisc(g, X, LY, 40 + 14 * pw, bc, 0.18 + 0.3 * pw);
    }
    pxLine(g, X, LY, X + c * 40, LY + s * 40, 20, 0x3d3a36, 1);       // barrel
    pxLine(g, X + c * 34, LY + s * 34, X + c * 44, LY + s * 44, 24, 0x2b2722, 1); // muzzle
    pxDisc(g, X, LY, 28, 0x3d3a36, 1);
    pxDisc(g, X - 6, LY - 6, 8, 0x6b6259, 1);                         // highlight
    pxDisc(g, X, LY, 12, bc, 1);
    this.aimBall.setVisible(aiming).setPosition(snap(X + c * 46), snap(LY + s * 46)).setScale(R.ballSprite / 64 * (1 + 0.3 * pw));
    if (aiming) this.setSprite(this.aimBall, 'ball', bcId);
    // paint tray at the bottom: catch the ball for a free one
    if (RULES.catcher.enabled) {
      const tx = snap(this.bucket - BW / 2);
      g.fillStyle(0x000000, 0.15).fillRect(tx + PX, BY + PX, snap(BW), 24);
      g.fillStyle(0x5a534b, 1).fillRect(tx, BY - PX, snap(BW), 24);
      g.fillStyle(GOLD, 1).fillRect(tx + PX * 2, BY - PX, snap(BW) - PX * 4, PX * 2);
    }
    // colour picker (Gura's balls) and balls left
    this.picker.forEach((img, i) => { img.setVisible(aiming).setScale((i + 1 === this.color ? 26 : 18) / 64); });
    if (aiming && this.color) pxRing(g, this.picker[this.color - 1].x, 90, 16, PX, INK, 1);
    this.hudBalls.forEach((img, i) => img.setVisible(i < this.balls));
    // ball (Gura's sprite) and its pixel trail
    if (b) {
      this.trail.forEach((q, i) => { const k = i / this.trail.length; pxSquare(g, q.x, q.y, k > 0.6 ? PX * 3 : k > 0.3 ? PX * 2 : PX, colorOf(q.c), k * 0.8); });
      pxDisc(g, b.x, b.y, R.ballR + 8, colorOf(b.color), 0.25);
      this.setSprite(this.ballSpr, 'ball', b.color);
      this.ballSpr.setVisible(true).setPosition(snap(b.x), snap(b.y));
    } else this.ballSpr.setVisible(false);
    for (const q of this.parts) pxSquare(g, q.x, q.y, q.s, q.c, Math.min(1, q.l * 2.2));
    const tl = this.targetsLeft().length;
    this.tSub.setText(`TARGETS ${tl}` + (this.state === 'fly' ? `  COLOUR CHANGES ${this.flips}` : this.state === 'charge' ? `  POWER ${Math.round(this.power() * 100)}%`
      : `  HOLD=CHARGE` + (this.lv.colors ? `  SPACE=COLOUR` : '')));
    this.tScore.setText(this.score.toLocaleString('en'));
  }
}

// Keyboard: Space next colour · 1-9 pick colour · hold Enter to charge, release to shoot · ←/→ aim · R restart · N/P next/previous level · Esc level select
window.addEventListener('keydown', e => {
  const sc = KEY.scene; if (!sc) return;
  if (e.code === 'Escape') { sc.menu(); return; }
  if (sc.state === 'none') return;
  if (e.code === 'Space') { e.preventDefault(); sc.cycle(); }
  else if (/^Digit[1-9]$/.test(e.code)) sc.setColor(+e.code.slice(5));
  else if (e.code === 'KeyR') sc.goto(sc.li);
  else if (e.code === 'KeyN') sc.goto(sc.li + 1);
  else if (e.code === 'KeyP') sc.goto(sc.li - 1);
  else if (e.code === 'Enter' && !e.repeat) sc.startCharge();
  else if (e.code === 'ArrowLeft' && sc.state === 'aim') sc.aim = Math.min(Math.PI - 0.1, sc.aim + 0.03);
  else if (e.code === 'ArrowRight' && sc.state === 'aim') sc.aim = Math.max(0.1, sc.aim - 0.03);
});
window.addEventListener('keyup', e => { if (e.code === 'Enter') KEY.scene?.release(); });

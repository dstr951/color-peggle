import Phaser from 'phaser';

// Polarity prototype: black/white pegs pull (opposite colour) or push (same colour) the ball.
// Custom physics in step(); every tuning number lives in R.
// ---- tune me ----
const R = {
  gravity: 900, launch: 640, ballR: 9, pegR: 12,
  pullRange: 150, pullK: 6e6, pullMax: 2200, pushMax: 650,
  bounce: 0.72, balls: 10, flipsPerShot: 3,
  pts: { n: 10, opposite: 100, same: 250 }, stars: [4500, 7500]
};
const W = 800, H = 900, LX = W / 2, LY = 52, BY = H - 34, BW = 120;
const INK = 0x141414, PAPER = 0xf4f1ea, CARD = 0xa8a39a, NEU = 0x6f6a62, GOLD = 0xffc93c;
const FONT = '"Archivo Black", Impact, sans-serif';

function level() {
  const P = [], add = (x, y, c) => P.push({ x, y, c, lit: false, gone: false, a: 1, fadeAt: 0 });
  for (let i = 0; i < 13; i++) add(70 + i * 55, 220 + 28 * Math.sin(i * 0.9), 'n');
  const ring = (cx, cy, r, n, c, mid) => {
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2; add(cx + r * Math.cos(a), cy + r * Math.sin(a), c); }
    add(cx, cy, mid);
  };
  ring(215, 430, 78, 9, 'b', 'w'); ring(585, 430, 78, 9, 'w', 'b');
  add(400, 330, 'w'); add(400, 430, 'n'); add(400, 530, 'b');
  for (let i = 0; i < 13; i++) add(70 + i * 55, 630 + (i % 2) * 22, i % 4 === 1 ? 'b' : i % 4 === 3 ? 'w' : 'n');
  for (let i = 0; i < 4; i++) { add(130 + i * 55, 735 + i * 18, 'n'); add(670 - i * 55, 735 + i * 18, 'n'); }
  return P;
}

// one physics step; onHit returning true stops the step (used by the aim preview)
function step(b, pegs, dt, onHit) {
  let ax = 0, ay = R.gravity;
  for (const p of pegs) {
    if (p.c === 'n' || p.lit || p.gone) continue;
    const dx = p.x - b.x, dy = p.y - b.y, d2 = dx * dx + dy * dy;
    if (d2 > R.pullRange ** 2) continue;
    const d = Math.sqrt(d2) || 1, same = p.c === b.c;
    const f = Math.min(R.pullK / (d2 + 400), same ? R.pushMax : R.pullMax) * (same ? -1 : 1);
    ax += f * dx / d; ay += f * dy / d;
  }
  b.vx += ax * dt; b.vy += ay * dt;
  const sp = Math.hypot(b.vx, b.vy); if (sp > 1100) { b.vx *= 1100 / sp; b.vy *= 1100 / sp; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < R.ballR) { b.x = R.ballR; b.vx = Math.abs(b.vx) * 0.9; }
  if (b.x > W - R.ballR) { b.x = W - R.ballR; b.vx = -Math.abs(b.vx) * 0.9; }
  if (b.y < R.ballR) { b.y = R.ballR; b.vy = Math.abs(b.vy) * 0.9; }
  const rr = R.ballR + R.pegR;
  for (const p of pegs) {
    if (p.gone) continue;
    const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) continue;
    const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d;
    b.x = p.x + nx * rr; b.y = p.y + ny * rr;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + R.bounce) * vn * nx; b.vy -= (1 + R.bounce) * vn * ny; }
    if (onHit(p) === true) return true;
  }
  return false;
}

let AC = null;
function beep(f, d = 0.09, type = 'triangle', v = 0.12) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d);
  } catch (e) {}
}
function star(g, cx, cy, r, fill) {
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; pts.push({ x: cx + q * Math.cos(a), y: cy + q * Math.sin(a) }); }
  g.fillStyle(fill, 1); g.fillPoints(pts, true);
}
const KEY = { scene: null };

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    Object.assign(this, { pegs: level(), balls: R.balls, score: 0, state: 'aim', aim: Math.PI / 2, color: 'w',
      ball: null, parts: [], trail: [], acc: 0, t: 0, hits: 0, flips: 0, slow: 0, bucket: W / 2 });
    KEY.scene = this;
    const bg = this.add.graphics();
    bg.fillStyle(CARD, 1).fillRect(0, 0, W, H);
    bg.lineStyle(1, 0x000000, 0.05);
    for (let x = -H; x < W; x += 22) bg.lineBetween(x, 0, x + H, H);
    bg.fillStyle(INK, 1).fillRect(0, BY + 18, W, H);
    this.g = this.add.graphics();
    const st = { fontFamily: FONT, fontSize: '22px', color: '#141414' };
    this.tLeft = this.add.text(18, 12, '', st);
    this.tScore = this.add.text(W - 18, 12, '', st).setOrigin(1, 0);
    this.tSub = this.add.text(18, 40, '', { ...st, fontSize: '15px' });
    this.tSlow = this.add.text(W / 2, H / 2 - 260, 'LAST ONE!', { fontFamily: FONT, fontSize: '40px', color: '#ffc93c', stroke: '#141414', strokeThickness: 8 }).setOrigin(0.5).setAlpha(0);
    this.input.on('pointermove', p => this.aimAt(p));
    this.input.on('pointerdown', p => {
      if (this.state === 'over') { this.scene.restart(); return; }
      if (p.rightButtonDown()) { this.flip(); return; }
      if (this.state === 'aim') { this.aimAt(p); this.shoot(); } else this.flip();
    });
  }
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
    const mult = Math.min(5, 1 + Math.floor(this.hits / 5)), pts = base * mult;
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
    this.state = 'over';
    const n = win ? 1 + (this.score >= R.stars[0]) + (this.score >= R.stars[1]) : 0;
    this.add.rectangle(W / 2, H / 2, W, H, INK, 0.82);
    this.add.text(W / 2, H / 2 - 130, win ? 'BOARD CLEARED' : 'OUT OF BALLS', { fontFamily: FONT, fontSize: '46px', color: '#f4f1ea' }).setOrigin(0.5);
    const g = this.add.graphics();
    for (let i = 0; i < 3; i++) star(g, W / 2 + (i - 1) * 90, H / 2 - 30, 36, i < n ? GOLD : 0x3a3a3a);
    this.add.text(W / 2, H / 2 + 50, 'SCORE ' + this.score.toLocaleString('en'), { fontFamily: FONT, fontSize: '28px', color: '#ffc93c' }).setOrigin(0.5);
    this.add.text(W / 2, H / 2 + 100, 'click or press R to play again', { fontFamily: 'Inter, sans-serif', fontSize: '18px', color: '#bdb8ae' }).setOrigin(0.5);
    beep(win ? 523 : 160, 0.4, 'triangle', 0.12);
  }
  physics(h) {
    const b = this.ball;
    step(b, this.pegs, h, p => this.hit(p));
    if (!this.ball) return;
    this.slow = Math.hypot(b.vx, b.vy) < 35 ? this.slow + h : 0;
    if (this.slow > 1.2) { // stuck: clear what the ball rests on
      for (const p of this.pegs) if (!p.gone && Math.hypot(p.x - b.x, p.y - b.y) < R.ballR + R.pegR + 4) { this.hit(p); p.gone = true; p.fadeAt = this.t; }
      this.slow = 0; b.vy += 120;
    }
    if (b.vy > 0 && b.y + R.ballR > BY && b.y < BY + 14 && Math.abs(b.x - this.bucket) < BW / 2 - 4) return this.endTurn(true);
    if (b.y > H + 30) this.endTurn(false);
  }
  update(time, delta) {
    this.t += delta;
    this.bucket = W / 2 + (W / 2 - BW / 2 - 20) * Math.sin(this.t * 0.0008);
    let scale = 1;
    if (this.state === 'fly') {
      const l = this.left();
      if (l.length === 1 && Math.hypot(l[0].x - this.ball.x, l[0].y - this.ball.y) < 120) scale = 0.3;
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
    if (b) for (const p of this.pegs) { // force lines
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
    // bucket
    g.fillStyle(INK, 1).fillRoundedRect(this.bucket - BW / 2, BY - 8, BW, 30, 8);
    g.fillStyle(GOLD, 1).fillRect(this.bucket - BW / 2 + 8, BY - 8, BW - 16, 5);
    // aim preview
    if (this.state === 'aim') {
      const c = Math.cos(this.aim), s = Math.sin(this.aim);
      const sim = { x: LX + c * 38, y: LY + s * 38, vx: c * R.launch, vy: s * R.launch, c: this.color };
      g.fillStyle(this.color === 'w' ? PAPER : INK, 0.85);
      for (let i = 0; i < 240; i++) {
        if (step(sim, this.pegs, 1 / 120, () => true) || sim.y > H) break;
        if (i % 5 === 0) g.fillCircle(sim.x, sim.y, 3 - i / 160);
      }
    }
    // launcher
    const c = Math.cos(this.aim), s = Math.sin(this.aim);
    g.lineStyle(18, INK, 1).lineBetween(LX, LY, LX + c * 40, LY + s * 40);
    g.fillStyle(INK, 1).fillCircle(LX, LY, 26);
    g.fillStyle(GOLD, 1).fillCircle(LX, LY, 6);
    if (this.state === 'aim') { const bc = this.color === 'w'; g.fillStyle(bc ? PAPER : INK, 1).fillCircle(LX + c * 40, LY + s * 40, R.ballR); g.lineStyle(2, bc ? INK : PAPER, 1).strokeCircle(LX + c * 40, LY + s * 40, R.ballR); }
    // ball + trail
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

window.addEventListener('keydown', e => {
  const sc = KEY.scene; if (!sc) return;
  if (e.code === 'Space') { e.preventDefault(); sc.flip(); }
  else if (e.code === 'KeyR') sc.scene.restart();
  else if (e.code === 'Enter' && sc.state === 'aim') sc.shoot();
  else if (e.code === 'ArrowLeft' && sc.state === 'aim') sc.aim = Math.min(Math.PI - 0.12, sc.aim + 0.03);
  else if (e.code === 'ArrowRight' && sc.state === 'aim') sc.aim = Math.max(0.12, sc.aim - 0.03);
});

const start = () => new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: W, height: H, backgroundColor: '#a8a39a', disableContextMenu: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: [Play]
});
Promise.race([document.fonts.load('20px "Archivo Black"'), new Promise(r => setTimeout(r, 1500))]).then(start, start);

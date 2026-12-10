// The play scene: turn flow, scoring, input and everything the player sees.
// Rules/tuning → rules.js · ball movement → physics.js · colours → colors.js · levels → src/levels/*.json
import Phaser from 'phaser';
import frameUrl from '../../assets/9panel-ui.png';
import paletteUrl from '../../assets/under-bar.png';
import floorUrl from '../../assets/wall.png';
import { R, W, H, HUD_H, LX, LY, BY, FONT, NAME, TOUCH, FIELD, PORTRAIT, UI_H, colorButtons } from './rules.js';
import { step, pegForce, gravityFactor } from './physics.js';
import { colorOf, paintOf, wallColor, css, HUES } from './colors.js';
import { LEVELS, LEVEL_ERRORS, playOf, saveBest, hasWon, levelLabel, levelCount, starScores, starsFor, fitScreen } from './levels.js';
import { Lesson, promptText } from './lesson.js';
import { beep, star, disc, dot, snapTo } from './fx.js';
import { RULES, pegRule, paintRule } from '../game-rules.js';
import { ComboTone } from './combo-tone.js';
import { DryingPaint, LINES_DEPTH } from './drying-paint.js';
import { addWallImages } from './wall-image.js';
// Gura's art: assets/bucket_<colour>_0001.png, assets/ball_<colour>_0001.png and assets/brash_<colour>_0001.png (the brush).
// Which picture a colour ID gets: RULES.paints in src/game-rules.js (the ball uses the ball_ picture of the same colour).
const ART = Object.fromEntries(Object.entries(
  import.meta.glob('../../assets/*_0001.png', { eager: true, query: '?url', import: 'default' }),
).map(([path, url]) => [path.split('/').pop(), url]));

export const KEY = { scene: null };
const HELD = {}; // arrow keys held down right now
// colour picker buttons under the score line: big enough for a finger on phones
const PICK = TOUCH ? { x0: 40, dx: 54, y: 168, r: 22 } : { x0: 44, dx: 46, y: 112, r: 19 };
const colorName = id => (paintRule(id).asset.match(/bucket_(\w+?)_/)?.[1] ?? '').toUpperCase();   // 'RED', 'BLUE'...
const BRUSH_SCALE = 1;   // the brush pictures are 64×128, handle up, hairs down
const METER = { along: 10, length: 56, thick: 18 }; // energy meter, lying across the brush: px from the brush's middle toward the hairs (its metal band), size
const RETURN_S = 0.65;   // seconds the caught ball takes to ride back up to the brush
// rows inside the frame (24px border + 12px padding): A title, score, balls · B info lines · C colour picker, ◀ LEVELS
const ROW = TOUCH ? { a: 36, b: 86, c: 114 } : { a: 36, b: 78, c: 100 };
const IN = 40;   // stats bar content: left margin (inside the frame)
// The board is a wall (#ddd6cd); a paint bucket at the top throws the paint ball at it.
const WALL = 0xddd6cd, INK = 0x2b2722, WHITE = 0xffffff, GOLD = 0xffb703;
const lerpColor = (a, b, t) => {
  const c = (s) => Math.round(((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * t));
  return (c(16) << 16) | (c(8) << 8) | c(0);
};
const lighten = (c, t) => lerpColor(c, WHITE, t);

export class Play extends Phaser.Scene {
  constructor() { super('play'); }
  preload() {
    this.load.image('hud_frame', frameUrl);
    this.load.image('palette', paletteUrl);
    this.load.image('floor', floorUrl);
    for (const [file, url] of Object.entries(ART)) this.load.image(file.replace('_0001.png', ''), url);
    for (const [id, { asset, brush }] of Object.entries(RULES.paints))
      for (const file of [asset, brush]) if (!ART[file]) console.warn(`RULES.paints[${id}]: assets/${file} not found`);
  }
  // texture of a ball or bucket of colour id, from RULES.paints (blank when the picture is missing)
  art(kind, id) { const k = paintRule(id).asset.replace(/^bucket/, kind).replace('_0001.png', ''); return this.textures.exists(k) ? k : `${kind}_blank`; }
  // texture of the brush loaded with colour id (the clean brush when the picture is missing)
  brushArt(id) { const k = paintRule(id).brush.replace('_0001.png', ''); return this.textures.exists(k) ? k : 'brash_blank'; }
  setArt(img, kind, id) { const k = this.art(kind, id); if (img.texture.key !== k) img.setTexture(k); img.clearTint(); return img; }
  // Outline of a ball/bucket picture: its silhouette grown by outlineBlack px in black, then by outlineWhite more px in
  // white. Black and white together read over any paint and over the wall. Baked once per picture and size.
  outlineTex(key, scale) {
    const B = R.outlineBlack, Wt = R.outlineWhite, src = this.textures.get(key).getSourceImage();
    const w = Math.round(src.width * scale), h = Math.round(src.height * scale), pad = B + Wt, name = `outline_${key}_${w}x${h}_${B}_${Wt}_${R.px ? 1 : 0}`;
    if (this.textures.exists(name)) return name;
    const mk = (cw, ch) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d'); x.imageSmoothingEnabled = !R.px; return [c, x]; };
    const [cv, cx] = mk(w + 2 * pad, h + 2 * pad);
    const sil = (color) => { const [c, x] = mk(cv.width, cv.height); x.drawImage(src, pad, pad, w, h); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); return c; };
    const grow = (c, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 0.5) cx.drawImage(c, dx, dy); };
    grow(sil('#fff'), pad); grow(sil('#000'), B);
    this.textures.addCanvas(name, cv);
    if (R.px) this.textures.get(name).setFilter(Phaser.Textures.FilterMode.NEAREST);
    return name;
  }
  // put the outline image ol behind sprite spr; base = the scale the sprite normally has (the outline is baked at it)
  halo(spr, ol, base) {
    if (!spr.visible || R.outlineBlack + R.outlineWhite <= 0) return ol.setVisible(false);
    const name = this.outlineTex(spr.texture.key, base);
    if (ol.texture.key !== name) ol.setTexture(name);
    ol.setVisible(true).setPosition(spr.x, spr.y).setScale(spr.scaleX / base);
  }
  // Walls and dots. Normal walls are wall.png blocks bent along the wall (wall-image.js); bouncy walls are a pink line.
  // Called again when a tutorial step turns the walls into another type.
  drawWalls() {
    for (const o of this.wallParts) o.destroy();
    const walls = this.add.graphics(), bouncy = this.lv.lines.filter(l => l.type === 'bouncy');
    for (const L of bouncy) walls.lineStyle(R.lineW + 4, 0x000000, 0.12).lineBetween(L.x1 + 2, L.y1 + 3, L.x2 + 2, L.y2 + 3);
    for (const D of this.lv.dots) walls.fillStyle(0x000000, 0.12).fillCircle(D.x + 2, D.y + 3, R.dotR + 2);
    for (const L of bouncy) {
      const c = wallColor(L.type);
      walls.lineStyle(R.lineW, c, 1).lineBetween(L.x1, L.y1, L.x2, L.y2);
      walls.fillStyle(c, 1).fillCircle(L.x1, L.y1, R.lineW / 2).fillCircle(L.x2, L.y2, R.lineW / 2);
    }
    const wood = addWallImages(this, this.lv.lines.filter(l => l.type !== 'bouncy'), R.lineW, 'wall');
    for (const D of this.lv.dots) walls.fillStyle(wallColor(D.type), 1).fillCircle(D.x, D.y, R.dotR);
    this.wallParts = [walls, ...wood];
  }
  init(data) { fitScreen(this); this.li = Phaser.Math.Clamp(data?.level ?? 0, 0, Math.max(0, LEVELS.length - 1)); }

  create() {
    KEY.scene = this;
    this.tone = new ComboTone();
    const bg = this.add.graphics().setDepth(-2);   // the wall; the stats frame (depth -1) sits on it, everything else over both
    bg.fillStyle(WALL, 1).fillRect(0, 0, W, H);
    // assets/wall.png: the whole picture is one block of a level's wall lines; its bottom 28 rows alone
    // are the wooden floor (2x, tiled sideways)
    const floor = this.textures.get('floor');
    floor.setFilter(Phaser.Textures.FilterMode.NEAREST);
    if (!floor.has('boards')) floor.add('boards', 0, 0, 36, 64, 28);
    this.add.tileSprite(0, H, W, 56, 'floor', 'boards').setOrigin(0, 1).setTileScale(2).setDepth(-2);
    if (!LEVELS.length) return this.noLevels();

    this.lv = playOf(LEVELS[this.li]);
    this.tSave = this.tNext = this.tRetry = null;   // made by over(); the scene object is reused after a restart
    const colored = this.lv.colors > 0;
    Object.assign(this, {
      balls: R.balls, score: 0, state: 'aim', aim: Math.PI / 2, color: colored ? 1 : 0, ball: null,
      parts: [], trail: [], acc: 0, t: 0, hits: 0, slow: 0, bucket: W / 2, btns: colorButtons(this.lv.colors), frozen: false, flown: 0,
      // catcher line: phone upright = just under the level; elsewhere the bottom of the board
      by: PORTRAIT ? Math.min(BY, Math.round(this.lv.bottom + 130)) : BY, won: false,
      total: this.lv.pegs.filter(p => !p.dead).length || 1, cx: LX, ptr: null, rings: [], charge: 0,
    });
    // the level is won when every bucket is broken; stars 2 and 3 come from the score (starScores, RULES.stars)
    this.targets = this.lv.pegs.filter(p => !p.dead);
    this.th = starScores(this.targets);
    // tutorial levels: only the buckets of the steps reached are on the board (this.lv.pegs); the rest wait
    this.lesson = this.lv.tutorial ? new Lesson(this.lv.tutorial) : null;
    this.locked = this.lv.tutorial === 'basics' && !hasWon(this.lv.file);   // first run: no leaving until it is won
    this.color = this.lesson?.current.firstColor ?? this.color;
    const allPegs = this.lv.pegs;
    this.waiting = this.lesson ? allPegs.filter(p => !this.lesson.shows(p)) : [];
    this.lv.pegs = allPegs.filter(p => !this.waiting.includes(p));

    // paint that stays on the wall: drawn into this.paint, then stamped onto a texture (so it never piles up as commands)
    this.paintRT = this.add.renderTexture(0, 0, W, H).setOrigin(0).setAlpha(R.paintOnWall).setDepth(LINES_DEPTH);   // lines, trail: over the big splashes
    this.paint = this.make.graphics({}, false);
    this.splashes = new DryingPaint(this, W, H);   // the big splashes have their own layers
    if (RULES.features.pollock && RULES.features.pollockCanvas) this.pollockCanvas();
    this.wallParts = [];
    this.drawWalls();
    this.tray = this.add.image(0, 0, 'palette').setOrigin(0.5, 0).setVisible(false);   // the free-ball catcher: Gura's palette
    this.under = this.add.graphics();             // glows, tethers and ripples under the pegs
    // every peg is Gura's paint bucket in its colour; a dead (empty) bucket is his blank bucket, greyed
    for (const p of allPegs) {
      const on = !this.waiting.includes(p);
      p.ol = this.add.image(p.x, p.y, 'bucket_blank').setVisible(on);
      p.spr = this.setArt(this.add.image(p.x, p.y, 'bucket_blank'), 'bucket', p.dead ? 0 : p.color).setScale(R.pegSprite / 64).setVisible(on);
      if (p.dead) p.spr.setTint(0x8f877d);
    }
    this.g = this.add.graphics();
    this.aimSpr = this.add.image(0, 0, 'ball_blank').setScale(R.ballR * 2.3 / 64).setVisible(false);   // ball waiting to be shot (shown when the brush is off)
    this.ballOl = this.add.image(0, 0, 'ball_blank').setVisible(false);
    this.ballSpr = this.add.image(0, 0, 'ball_blank').setScale(R.ballR * 2.3 / 64).setVisible(false);  // flying ball
    // the brush: over the ball, so a shot comes out from under its hairs. It turns round its middle.
    for (const { brush } of Object.values(RULES.paints)) this.textures.get(brush.replace('_0001.png', '')).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.brush = this.add.image(0, 0, 'brash_blank').setScale(BRUSH_SCALE);
    // the shot's power: the empty meter and, over it, the full one cropped from the top
    const meterImg = key => { this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST); const img = this.add.image(0, 0, key).setVisible(false); return img.setScale(METER.thick / img.width, METER.length / img.height); };   // upright pictures: turned a quarter in draw()
    this.meterBg = meterImg('energy-meter_background');
    this.meterFull = meterImg('energy-meter_full');
    this.fg = this.add.graphics();                // particles over the ball

    const st = { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: '#2b2722' };
    const RX = W - 50;   // stats bar content: right edge
    // wooden frame round the stats bar (assets/9panel-ui.png: 192px, 12px border, drawn 2x, pixels kept sharp)
    this.textures.get('hud_frame').setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.add.nineslice(0, 0, 'hud_frame', undefined, W / 2, HUD_H / 2, 12, 12, 12, 12).setOrigin(0).setScale(2).setDepth(-1);   // under everything: the ball dots are drawn by this.g, made earlier
    this.tScore = this.add.text(TOUCH ? RX : W - 130, ROW.a, '0', { ...st, fontSize: TOUCH ? '40px' : '30px' }).setOrigin(1, 0);
    this.tSub = this.add.text(IN, ROW.b, '', { ...st, fontSize: TOUCH ? '24px' : '14px', fontStyle: TOUCH ? '800' : '500', color: '#6b6259' });
    if (PORTRAIT) { // phone upright: score and info large, in the free space between the catcher and the colour buttons
      const top = this.by + 60, bot = H - UI_H - 20, mid = Math.max(top + 70, (top + bot) / 2);
      this.tScore.setOrigin(0.5).setPosition(W / 2, mid - 45).setFontSize(Math.min(110, Math.max(56, (bot - top) * 0.28)));
      this.tSub.setOrigin(0.5).setPosition(W / 2, mid + 40).setFontSize(34);
    }
    this.add.text(W / 2, ROW.a + 2, NAME, { ...st, fontSize: '30px', color: '#ffffff', stroke: '#2b2722', strokeThickness: 7 }).setOrigin(0.5, 0)
      .setTint(HUES[0], HUES[2], HUES[1], HUES[3]);
    this.add.text(RX, ROW.b, this.lv.tutorial ? 'TUTORIAL' : `${levelLabel(LEVELS, this.li)}/${levelCount(LEVELS)}`, { ...st, fontSize: TOUCH ? '22px' : '14px', fontStyle: '500', color: '#6b6259' }).setOrigin(1, 0);
    // star goals: 1 for clearing every bucket, 2 and 3 by score
    this.tStars = this.add.text(TOUCH ? IN : 300, ROW.c + (TOUCH ? 0 : 6), '', { ...st, fontSize: TOUCH ? '22px' : '14px', fontStyle: '800', color: '#6b6259' });
    // the ball's colour, big, beside the brush: updates when it is picked and whenever a bucket changes it
    this.badgeBase = R.ballR * 2.3 / 64 * 3.4;
    this.badgeOl = this.add.image(0, 0, 'ball_blank').setVisible(false);
    this.badge = this.add.image(FIELD.x0 + 80, TOUCH ? LY + 14 : LY, 'ball_blank').setScale(this.badgeBase);
    this.badgeColor = -1;   // the scene object is reused: paint the new badge, whatever the last level's was
    const label = this.add.text(this.badge.x, this.badge.y - this.badge.displayHeight / 2 - 2, 'Selected color:', { ...st, fontSize: TOUCH ? '24px' : '16px' })
      .setOrigin(0.5, 1).setVisible(this.lv.colors > 0);
    label.x = Math.max(label.x, FIELD.x0 + label.width / 2 + 8);   // phones: the bigger text stays on the board
    if (LEVEL_ERRORS.length) this.add.text(W / 2, H - 6, `${LEVEL_ERRORS.length} level file(s) skipped: see the browser console`, { ...st, fontSize: '13px', fontStyle: '500', color: '#b5470b' }).setOrigin(0.5, 1);
    this.tMenu = this.add.text(RX, ROW.c, TOUCH ? '◀ LEVELS' : '◀ LEVELS (ESC)', { ...st, fontSize: TOUCH ? '26px' : '13px', fontStyle: '800', color: '#6b6259',
      ...(TOUCH ? { backgroundColor: '#e9e2d8', padding: { x: 14, y: 8 } } : {}) })
      .setOrigin(1, 0).setInteractive({ useHandCursor: true })
      .on('pointerover', () => this.tMenu.setColor('#2b2722')).on('pointerout', () => this.tMenu.setColor('#6b6259'))
      .setVisible(!this.locked);
    this.tPrompt = this.add.text(W / 2, LY + 125, '', { ...st, fontSize: TOUCH ? '38px' : '28px', color: '#ffffff', backgroundColor: '#2b2722',
      padding: { x: 22, y: 12 }, align: 'center', wordWrap: { width: 900 } }).setOrigin(0.5).setDepth(30);
    this.showPrompt();
    this.tBig = this.add.text(W / 2, H / 2 - 240, 'LAST BUCKET!', { ...st, fontSize: '44px', color: '#ffb703', stroke: '#2b2722', strokeThickness: 10 }).setOrigin(0.5).setAlpha(0);

    this.input.on('pointermove', p => { this.ptr = { x: p.x, y: p.y }; this.aimAt(p); });
    this.input.on('pointerdown', (p, over) => {
      if (over.includes(this.tMenu)) { this.menu(); return; }
      if (over.includes(this.tSave)) { this.savePicture(); return; }
      const pick = this.pickerAt(p.x, p.y); if (pick) { this.setColor(pick); return; }
      if (this.state === 'over') { // only the buttons move on, so a stray click does not leave the picture
        if (over.includes(this.tNext)) this.next(); else if (over.includes(this.tRetry)) this.goto(this.li);
        return;
      }
      if (p.rightButtonDown()) { this.cycle(); return; }
      if (this.state === 'aim') { this.aimAt(p); this.startCharge(); }
    });
    this.input.on('pointerup', () => this.release());
    this.input.on('gameout', () => this.release());
    this.input.on('wheel', (p, o, dx, dy) => this.cycle(dy > 0 ? 1 : -1));
  }

  // the result screen's NEXT LEVEL button; after the last level it is LEVELS
  next() { if (this.li + 1 < LEVELS.length) this.goto(this.li + 1); else this.menu(); }
  // a big rounded button of the result screen
  button(x, y, label, size, fill, hover) {
    const bg = this.add.graphics();   // drawn apart from the text: a text background cannot have round corners
    const t = this.add.text(x, y, label, { fontFamily: FONT, fontSize: size + 'px', fontStyle: '800', color: '#2b2722', padding: { x: Math.round(size * 0.7), y: Math.round(size * 0.4) } })
      .setOrigin(0.5).setInteractive({ useHandCursor: true });
    const box = t.getBounds(), paint = c => bg.clear().fillStyle(c, 1).fillRoundedRect(box.x, box.y, box.width, box.height, 10);
    paint(fill);
    t.on('pointerover', () => paint(hover)).on('pointerout', () => paint(fill));
    return t;
  }
  showPrompt() {
    const text = this.lesson ? promptText(this.lesson.current, this.frozen, TOUCH) : '';
    this.tPrompt.setText(text).setVisible(!!text);
  }
  // tutorial: the step is done, put the next step's buckets on the board
  nextStep() {
    const now = this.waiting.filter(p => this.lesson.shows(p));
    this.waiting = this.waiting.filter(p => !now.includes(p));
    for (const p of now) { this.lv.pegs.push(p); p.spr.setVisible(true); p.ol.setVisible(true); }
    this.color = this.lesson.current.startColor ?? this.color;
    const type = this.lesson.current.walls;
    if (type) { // this step changes what the walls are made of
      for (const L of this.lv.lines) L.type = type;
      this.drawWalls();
      for (const o of this.wallParts) this.children.moveBelow(o, this.tray);   // back under the buckets and the ball
    }
    this.showPrompt();
    beep(784, 0.18, 'sine', 0.1);
  }

  noLevels() {
    this.state = 'none';
    const lines = LEVEL_ERRORS.flatMap(e => [e.file + ':', ...e.err.slice(0, 6).map(x => '  ' + x)]);
    this.add.text(40, 60, ['NO PLAYABLE LEVEL', '', ...(lines.length ? lines : ['src/levels/ has no level files'])].join('\n'),
      { fontFamily: FONT, fontSize: '16px', color: '#ffffff', wordWrap: { width: W - 80 } });
  }
  menu() { if (!this.locked || (this.state === 'over' && this.won)) this.scene.start('select', { level: this.li }); }
  goto(i) { this.scene.restart({ level: ((i % LEVELS.length) + LEVELS.length) % LEVELS.length }); }

  aimAt(p) { // aim before the shot, while charging it and while the ball flies (aiming the next one; no second ball)
    if (this.state !== 'aim' && this.state !== 'charge' && this.state !== 'fly') return;
    let a = Math.atan2(p.y - LY, p.x - this.cx);
    if (a < 0) a = p.x < this.cx ? Math.PI : 0;
    this.aim = Phaser.Math.Clamp(a, 0.1, Math.PI - 0.1);
  }
  // charged shot: press starts charging, release shoots; power 0..1 grows with the time held
  // power 0..1. 'fill': grows with the time held. 'bounce' (phones by default): runs up and down, let go at the right moment
  power() {
    const st = RULES.physics.chargeStyle, bounce = st === 'bounce' || (st === 'auto' && TOUCH);
    if (!bounce) return Math.min(1, this.charge / R.chargeTime);
    const k = (this.charge / Math.max(0.05, RULES.physics.bounceTime)) % 2;
    return k <= 1 ? k : 2 - k;
  }
  startCharge() {
    if (this.state !== 'aim' || (this.lesson && !this.lesson.canShoot())) return;
    if (!RULES.features.chargedShot) { this.state = 'charge'; this.charge = R.chargeTime / 2; this.shoot(); return; } // no charging: middle speed
    this.state = 'charge'; this.charge = 0; beep(200, 0.05, 'sine', 0.05); }
  release() { if (this.state === 'charge') this.shoot(); }
  shoot() {
    const c = Math.cos(this.aim), s = Math.sin(this.aim), pw = this.power(), v = R.launchMin + (R.launchMax - R.launchMin) * pw;
    this.color = this.lesson?.startShot() ?? this.color;
    this.ball = { x: this.cx + c * 16, y: LY + s * 16, vx: c * v, vy: s * v, color: this.color };
    this.flown = 0; this.frozen = false;
    if (!this.lesson) this.balls--;   // tutorials: the balls never run out
    this.hits = 0; this.tier = 0; this.jackpot = false; this.shotPts = 0; this.trail = []; this.slow = 0; this.acc = 0;
    this.burst(this.ball.x, this.ball.y, colorOf(this.color), Math.round(10 + 30 * pw), 200 + 300 * pw, true); // muzzle burst, bigger with power
    this.state = 'fly'; beep(120 + 120 * pw, 0.15 + 0.1 * pw, 'square', 0.05 + 0.04 * pw);
    this.shake(60 + 80 * pw, 0.0015 + 0.003 * pw);
  }
  // pick the ball colour: before the shot; also while it flies in levels with mid_flight_color
  cycle(dir = 1) { this.setColor(this.lv.colors ? (((this.color - 1 + dir) % this.lv.colors) + this.lv.colors) % this.lv.colors + 1 : 0); }
  setColor(c) {
    if (!this.lv.colors || c < 1 || c > this.lv.colors || c === this.color) return;
    const when = this.state === 'aim' || this.state === 'charge' ? 'aim' : this.state === 'fly' ? (this.frozen ? 'frozen' : 'fly') : null;
    if (!when || (when !== 'aim' && !this.lv.midFlight) || (this.lesson && !this.lesson.canPick(c, when))) return;
    this.color = c;
    if (this.ball) this.repaintBall(c); else beep(420 + c * 90, 0.06);
    this.frozen = false;
    if (this.lesson?.picked(c)) this.nextStep(); else this.showPrompt();
  }
  repaintBall(c) { // a new colour in flight: flash and sound
    this.ball.color = this.color = c;
    this.rings.push({ x: this.ball.x, y: this.ball.y, c: colorOf(c), t: 0, big: true });
    beep(420 + c * 90, 0.12, 'sine', 0.1);
  }
  pickerAt(x, y) { // colour picker dot under (x, y), or 0
    if (this.btns) { const i = this.btns.findIndex(b => Math.abs(x - b.x) < b.s / 2 + 12 && Math.abs(y - b.y) < b.s / 2 + 12); return i + 1; }
    for (let i = 1; i <= (this.lv?.colors || 0); i++) if (Math.hypot(x - (PICK.x0 + i * PICK.dx), y - PICK.y) < PICK.r + (TOUCH ? 6 : 0)) return i;
    return 0;
  }
  shake(d, i) { if (RULES.features.screenShake) this.cameras.main.shake(d, i); }
  // drops of paint; RULES.feel.particles scales the amount. rainbow (with features.confetti): mixed paint colours,
  // white and gold, round drops and tumbling confetti
  burst(x, y, c, n, sp = 180, rainbow = false) {
    n = Math.round(n * R.fx);
    const mix = rainbow && RULES.features.confetti;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * sp, roll = Math.random();
      const col = !mix || roll < 0.55 ? (Math.random() < 0.25 ? lerpColor(c, 0x000000, 0.2) : Math.random() < 0.3 ? lerpColor(c, 0xffffff, 0.35) : c)
        : roll < 0.8 ? HUES[Math.floor(Math.random() * HUES.length)] : roll < 0.9 ? 0xffffff : 0xffb703;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, l: 0.4 + Math.random() * (mix ? 0.6 : 0.35),
        c: col, r: 1.5 + Math.random() * 3.5, sq: mix && Math.random() < 0.35, rot: Math.random() * 6.3, spin: (Math.random() - 0.5) * 18 });
    }
    const cap = TOUCH ? 1800 : 4000; // phones: fewer particles alive at once keeps it smooth
    if (this.parts.length > cap) this.parts.splice(0, this.parts.length - cap);
  }
  drip(b) { // the flying ball paints its colour on the wall the whole way (stays); with pollock: a thin wobbly drip
    const last = this.lastDrip, c = colorOf(b.color), sp = Math.hypot(b.vx, b.vy);
    if (last && RULES.features.pollock) {
      const amt = RULES.feel.dripAmount;
      if (Math.random() < amt) {
        const w = Math.max(0.7, 2.6 - sp / 500) * (0.6 + Math.random() * 0.8), j = () => (Math.random() - 0.5) * 2.2;
        if (R.px) dot(this.paint, b.x, b.y, w > 1.6 ? 3 : 2, c, 0.85, R.px);
        else this.paint.lineStyle(w, c, 0.85).lineBetween(last.x + j(), last.y + j(), b.x + j(), b.y + j());
        if (Math.random() < 0.02 * amt) disc(this.paint, b.x, b.y, 2 + Math.random() * 3, c, 0.85, R.px);
        this.paintDirty = true;
      }
    } else if (last) { // a row of light pixel-art circles along the flight
      const F = RULES.feel, gap = Math.max(2, F.paintTrailGap);
      this.trailRun = (this.trailRun || 0) + Math.hypot(b.x - last.x, b.y - last.y);
      if (this.trailRun >= gap) {
        this.trailRun %= gap;
        disc(this.paint, b.x, b.y, F.paintTrailWidth / 2, lighten(c, F.paintTrailLighten), F.paintTrailStrength, Math.round(F.paintTrailPixel));
        this.paintDirty = true;
      }
    }
    this.lastDrip = { x: b.x, y: b.y };
  }
  flushPaint() { if (this.paintDirty) { this.paintRT.draw(this.paint); this.paintRT.render(); this.paint.clear(); this.paintDirty = false; } }

  // ---- Jackson Pollock: paint flung and dripped in long thin skeins -------------------------------------
  pollockColor(c) { // mostly the bucket's colour, sometimes Pollock's black or white
    const r = Math.random(), bw = RULES.feel.blackAndWhite;
    return r < bw * 0.6 ? INK : r < bw ? 0xf4efe6 : c;
  }
  // one flung line: a smooth random walk, thin and thick by turns, with pools where it slows and spatter round it
  skein(x, y, ang, len, c, w0 = 2.4, alpha = 0.9) {
    const pg = this.paint, s = R.px, st = 3;
    let turn = (Math.random() - 0.5) * 0.06, w = w0;
    for (let d = 0; d < len; d += st) {
      turn += (Math.random() - 0.5) * 0.03; turn *= 0.96; ang += turn;
      const nx = x + Math.cos(ang) * st, ny = y + Math.sin(ang) * st;
      w = Math.max(0.6, Math.min(w0 * 2.2, w + (Math.random() - 0.5) * 0.7)) * (1 - 0.25 * d / len);
      if (s) dot(pg, nx, ny, w > 2 ? 3 : 2, c, alpha, s);
      else { pg.lineStyle(w, c, alpha).lineBetween(x, y, nx, ny); pg.fillStyle(c, alpha).fillCircle(nx, ny, w / 2); }
      if (Math.random() < 0.025) disc(pg, nx, ny, w * (1.2 + Math.random() * 1.4), c, alpha, s);               // pool
      if (Math.random() < 0.06) dot(pg, nx + (Math.random() - 0.5) * 18, ny + (Math.random() - 0.5) * 18, 0.8 + Math.random() * 1.6, c, alpha, s); // spatter
      x = nx; y = ny;
    }
    this.paintDirty = true;
  }
  pollockSplash(x, y, c, big) { // a broken bucket throws its paint: a small pour and skeins flung out from it
    const k = big ? 1.5 : 1, n = Math.max(1, Math.round(RULES.feel.skeins * k));
    disc(this.paint, x, y, (7 + Math.random() * 5) * k, c, 0.9, R.px);
    for (let i = 0; i < n; i++) {
      const len = RULES.feel.skeinLength * k * (0.4 + Math.random() * 1.2);
      this.skein(x, y, Math.random() * Math.PI * 2, len, this.pollockColor(c), 1.4 + Math.random() * 2.2);
    }
  }
  pollockCanvas() { // a faint drip painting already on the wall, in the level's colours plus black and white
    const n = Math.max(1, this.lv.colors);
    for (let i = 0; i < 26; i++) {
      const c = this.pollockColor(colorOf(1 + (i % n)));
      this.skein(40 + Math.random() * (W - 80), 160 + Math.random() * (H - 260), Math.random() * Math.PI * 2, 120 + Math.random() * 380, c, 0.8 + Math.random() * 1.4, 0.16);
    }
  }

  splash(x, y, c, vx = 0, vy = 0) { // paint thrown on the wall
    if (!RULES.features.paintOnWall || c == null) return; // a bucket without paint (RULES.paints color: null) throws nothing
    // the splash lands past the peg along the ball's direction at impact, further the faster it hit (Daniel)
    const sp = Math.hypot(vx, vy);
    if (sp > 0) { const d = R.splashShift * Math.min(1, sp / R.maxSpeed); x += vx / sp * d; y += vy / sp * d; }
    const big = sp >= R.bigSplashSpeed; // a hard hit throws a bigger splash
    if (RULES.features.bigSplash) this.bigSplash(x, y, c, big);
    if (RULES.features.pollock) this.pollockSplash(x, y, c, big);
  }
  bigSplash(x, y, c, big) { // Daniel's square splash: a blot, spatter and drips that run down
    const pg = this.make.graphics({}, false), k = big ? 1.4 : 1;
    const sq = (sx, sy, r) => { // square blob at a random angle, r = half the side
      const a = Math.random() * Math.PI / 2, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      pg.fillPoints([{ x: sx - ca + sa, y: sy - sa - ca }, { x: sx + ca + sa, y: sy + sa - ca },
        { x: sx + ca - sa, y: sy + sa + ca }, { x: sx - ca - sa, y: sy - sa + ca }], true);
    };
    pg.fillStyle(c, 1); sq(x, y, (13 + Math.random() * 6) * k);
    const m = R.splashPaint;
    for (let i = 0; i < 4 * m; i++) { const a = Math.random() * 6.283, d = (8 + Math.random() * 10) * k; sq(x + Math.cos(a) * d, y + Math.sin(a) * d, (5 + Math.random() * 6) * k); }
    for (let i = 0; i < 20 * RULES.feel.particles * m; i++) {
      const a = Math.random() * 6.283, d = (22 + Math.random() * 128) * k;
      pg.fillStyle(Math.random() < 0.8 ? c : lighten(c, 0.4), 1); sq(x + Math.cos(a) * d, y + Math.sin(a) * d, 1 + Math.random() * 3.5);
    }
    for (let i = 0, n = Math.round((1 + Math.floor(Math.random() * (big ? 4 : 3))) * m); i < n; i++) {
      const dx = x + (Math.random() - 0.5) * 22 * k, len = 18 + Math.random() * 60 * k, w = 2 + Math.random() * 3;
      pg.fillStyle(c, 1); pg.fillRect(dx - w / 2, y, w, len); sq(dx, y + len, w * 0.9);
    }
    this.splashes.add(pg, x, y, 160 * k); // 150 k = the furthest spatter
    pg.destroy();
  }
  pop(x, y, str, color, size = 20, plain = false) {
    if (!RULES.features.scorePopups) return;
    const t = this.add.text(x, y, str, { fontFamily: FONT, fontSize: size + 'px', fontStyle: '800', color, ...(plain ? {} : { stroke: '#2b2722', strokeThickness: 5 }) }).setOrigin(0.5);
    this.tweens.add({ targets: t, y: y - 46, alpha: 0, scale: 1.25, duration: 800, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  hit(p, vx = 0, vy = 0) {
    const rule = pegRule(p.type), col = colorOf(p.color);
    if (!p.dead && R.lowG && this.ball) this.ball.lowT = 0; // low gravity: starts again from the minimum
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
      this.burst(p.x, p.y, col, 4, 180); this.splash(p.x, p.y, paintOf(p.color), vx, vy);
      beep(200, 0.08, 'square', 0.06); this.shake(50, 0.002);
      return;
    }
    p.gone = true; this.hits++; p.spr?.destroy(); p.ol?.destroy();
    const S = RULES.scoring, same = p.color && p.color === this.ball.color;
    const base = Math.round(rule.points * (p.color ? 1 : RULES.neutral.pointsMultiplier));
    this.comboStep(p.x, p.y);
    const mult = this.comboMult() * (same ? S.sameColorMultiplier : 1);
    const pts = Math.round(base * mult);
    this.score += pts;
    this.shotPts = (this.shotPts || 0) + pts;
    if (pts && (mult > 1 || rule.mustClear || rule.extraBalls > 0)) this.pop(p.x, p.y - 22, '+' + pts + (mult > 1 ? ' ×' + mult : ''), p.color ? css(col) : '#ffffff', 18);
    // explosion: shockwave + flash + colour shards + sparks + paint that stays
    const big = rule.mustClear || rule.extraBalls > 0 || rule.hits > 1 || mult > 1;
    if (RULES.features.explosions) this.rings.push({ x: p.x, y: p.y, c: col, t: 0, big });
    this.burst(p.x, p.y, col, big ? 40 : 26, big ? 460 : 320, true);
    this.burst(p.x, p.y, lerpColor(col, 0xffffff, 0.6), big ? 12 : 6, 260);
    if (big) this.burst(p.x, p.y, colorOf(this.ball.color), 14, 520, true);
    this.splash(p.x, p.y, paintOf(p.color), vx, vy);
    if (this.tone.enabled) this.tone.ping(this.hits, this.tier, this.jackpot); // rising ping (combo-tone.js)
    else beep(262 * 2 ** (Math.min(this.hits, 24) / 12), 0.12, 'triangle', 0.1);
    if (rule.extraBalls > 0) { this.balls += rule.extraBalls; this.pop(p.x, p.y - 50, `+${rule.extraBalls} BALL`, '#ffb703', 24); beep(880, 0.2, 'sine', 0.1); }
    this.shake(big ? 110 : 40, big ? 0.004 : 0.0012);
    if (p.color && rule.changesColor) this.afterHit(p.color);
    // the last bucket (of the level, or of a tutorial's board): the shot ends now, not when the ball lands
    if (!this.targetsLeft().length || this.lesson?.boardClear(this.lv.pegs)) { this.endTurn(false); return true; }
  }
  // Big colour buttons inside the game (phones): tap one to pick the ball colour; a tap here never shoots
  drawButtons(g, aiming, canFlip, b) {
    const cur = b ? b.color : this.color, on = aiming || canFlip || this.state === 'over';
    this.btns.forEach((q, k) => {
      const i = k + 1, sel = i === cur, h = q.s / 2, lift = sel ? 6 : 0, a = on ? 1 : 0.35;
      g.fillStyle(0x000000, 0.2 * a).fillRoundedRect(q.x - h, q.y - h + 6, q.s, q.s, 18);
      g.fillStyle(sel ? INK : 0xf4f0ea, a).fillRoundedRect(q.x - h - 5, q.y - h - 5 - lift, q.s + 10, q.s + 10, 22);
      g.fillStyle(colorOf(i), a).fillRoundedRect(q.x - h + 4, q.y - h + 4 - lift, q.s - 8, q.s - 8, 16);
      g.fillStyle(0xffffff, 0.25 * a).fillRoundedRect(q.x - h + 12, q.y - h + 10 - lift, q.s - 24, q.s * 0.22, 10);
    });
  }
  // Combo (RULES.scoring.combo): tiers by hits in this shot, and the jackpot that multiplies the whole shot
  tiers() {
    const C = RULES.scoring.combo;
    return [[C.tier1Hits, C.tier1Multiplier, 'NICE', '#2ec4b6'], [C.tier2Hits, C.tier2Multiplier, 'GREAT', '#3a86ff'],
      [C.tier3Hits, C.tier3Multiplier, 'AMAZING', '#9b5de5']].filter(t => t[0] > 0).sort((a, b) => a[0] - b[0]);
  }
  comboMult() {
    const C = RULES.scoring.combo; if (!C.enabled) return 1;
    let m = 1; for (const [h, x] of this.tiers()) if (this.hits >= h) m = Math.max(m, x);
    return m * (this.jackpot ? C.jackpotMultiplier : 1);
  }
  comboStep(x, y) { // called after this.hits went up: celebrate a new tier, fire the jackpot
    const C = RULES.scoring.combo; if (!C.enabled) return;
    const ts = this.tiers(), reached = ts.filter(t => this.hits >= t[0]).length;
    if (reached > this.tier) {
      this.tier = reached; const [, m, word, col] = ts[reached - 1];
      this.banner(`${word}!  ×${m}`, col, 40 + reached * 8);
      this.burst(x, y, parseInt(col.slice(1), 16), 20 + reached * 15, 420 + reached * 80, true);
      [0, 90, 180].forEach((d, i) => this.time.delayedCall(d, () => beep(523 * 2 ** ((reached * 2 + i * 4) / 12), 0.14, 'triangle', 0.1)));
      this.shake(120 + reached * 60, 0.003 + reached * 0.002);
    }
    if (!this.jackpot && C.jackpotHits > 0 && this.hits >= C.jackpotHits) {
      this.jackpot = true;
      const extra = Math.round((this.shotPts || 0) * (C.jackpotMultiplier - 1)); // ×N on everything this shot already scored
      this.score += extra; this.shotPts = (this.shotPts || 0) + extra;
      this.banner(`JACKPOT!  ×${C.jackpotMultiplier} ON EVERYTHING`, '#ffb703', 52);
      if (extra) this.pop(W / 2, H / 2 - 150, '+' + extra.toLocaleString('en'), '#ffb703', 34);
      for (let i = 0; i < 10; i++) this.burst(100 + Math.random() * (W - 200), 180 + Math.random() * 500, HUES[i % HUES.length], 24, 600, true);
      [0, 100, 200, 300, 450].forEach((d, i) => this.time.delayedCall(d, () => beep(392 * 2 ** ([0, 4, 7, 12, 16][i] / 12), 0.2, 'square', 0.07)));
      this.shake(400, 0.012);
    }
  }
  banner(str, color, size) { // big text across the middle, pops in and fades (also when score popups are off)
    const t = this.add.text(W / 2, H / 2 - 200, str, { fontFamily: FONT, fontSize: size + 'px', fontStyle: '800', color, stroke: '#2b2722', strokeThickness: 10 })
      .setOrigin(0.5).setScale(0.3).setDepth(50);
    this.tweens.add({ targets: t, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, y: H / 2 - 260, delay: 900, duration: 500, onComplete: () => t.destroy() });
  }
  // the ball's colour after it breaks a coloured bucket: RULES.features.colorChangeAfterHit + RULES.ball.afterHit
  afterHit(pegColor) {
    if (!RULES.features.colorChangeAfterHit) return;
    const n = this.lv.colors, cur = this.ball.color, mode = RULES.ball.afterHit;
    let c = cur;
    if (mode === 'peg') c = pegColor;
    else if (mode === 'next' && n) c = (cur % n) + 1;
    else if (mode === 'random' && n > 1) { c = 1 + Math.floor(Math.random() * (n - 1)); if (c >= cur) c++; }
    if (c === cur) return;
    this.repaintBall(c);
    this.pop(this.ball.x, this.ball.y - 34, `→ ${colorName(c)}`, css(colorOf(c)), 26);
  }
  targetsLeft() { return this.targets.filter(p => !p.gone); }
  endTurn(free) {
    this.ball = null; this.lastDrip = null; this.tBig.setAlpha(0);
    if (this.shotPts) { this.pop(W - 70, 112, '+' + this.shotPts.toLocaleString('en'), '#2b2722', 20, true); this.shotPts = 0; }
    if (free) { this.balls += RULES.catcher.freeBalls; this.pop(this.bucket, this.by - 34, 'FREE BALL', '#ffb703', 24); beep(660, 0.25, 'sine', 0.12); }
    if (this.lesson) this.balls = R.balls;
    if (!this.targetsLeft().length) this.over(true);
    else if (this.balls <= 0) this.over(false);
    else { this.state = 'aim'; if (this.lesson?.shotEnded(this.lv.pegs)) this.nextStep(); }
  }
  over(win) {
    this.state = 'over'; this.won = win;
    this.tPrompt.setVisible(false);
    const left_ = this.targetsLeft().length;
    if (win) for (let i = 0; i < 8; i++) this.burst(100 + Math.random() * (W - 200), 200 + Math.random() * 400, HUES[i % HUES.length], 30, 600, true); // fireworks
    // tutorials are not scored: finishing one is 3 stars, with no leftover-ball bonus and no star goals shown
    const left = win && !this.lesson ? this.balls * RULES.scoring.leftoverBallPoints : 0;
    this.score += left;
    const n = this.lesson ? 3 : starsFor(win, this.score, this.th);
    if (win) saveBest(this.lv.file, n, this.score);
    this.add.rectangle(W / 2, H / 2, W, H, INK, 0.84);
    this.add.text(W / 2, H / 2 - 140, win ? 'LEVEL CLEARED' : 'LEVEL FAILED', { fontFamily: FONT, fontSize: '54px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    const g = this.add.graphics();
    for (let i = 0; i < 3; i++) star(g, W / 2 + (i - 1) * 100, H / 2 - 34, 40, i < n ? GOLD : 0x3a3560);
    this.add.text(W / 2, H / 2 + 50, 'SCORE ' + this.score.toLocaleString('en'), { fontFamily: FONT, fontSize: '32px', fontStyle: '800', color: '#ffd23f' }).setOrigin(0.5);
    if (!this.lesson) this.add.text(W / 2, H / 2 + 92, win ? (left ? `+${left.toLocaleString('en')} for ${this.balls} ball(s) left  ·  ` : '') + `★★ at ${this.th.two.toLocaleString('en')}  ·  ★★★ at ${this.th.three.toLocaleString('en')}`
      : `out of balls with ${left_} bucket${left_ === 1 ? '' : 's'} left: clear every bucket to pass  ·  ★★ at ${this.th.two.toLocaleString('en')}  ·  ★★★ at ${this.th.three.toLocaleString('en')}`, { fontFamily: FONT, fontSize: '18px', color: '#b9b4e6' }).setOrigin(0.5);
    this.tMenu.setVisible(true);
    const by = H / 2 + 158, size = TOUCH ? 48 : 30, dx = TOUCH ? 215 : 135;
    this.tRetry = this.button(W / 2 - (win ? dx : 0), by, 'RETRY', size, 0xf4f0ea, WHITE);
    if (win) this.tNext = this.button(W / 2 + dx, by, this.li + 1 < LEVELS.length ? 'NEXT LEVEL' : 'LEVELS', size, GOLD, 0xffd166);
    this.tSave = this.button(W / 2, H / 2 + 290, 'SAVE PICTURE', TOUCH ? 83 : 51, 0xb7e4a8, 0xd3f2c8);
    this.children.bringToTop(this.tMenu);
    beep(win ? 523 : 160, 0.4, 'triangle', 0.12);
  }

  // the wall as the player painted it (no pegs, cannon or HUD), downloaded as a square PNG
  savePicture() {
    this.flushPaint();
    const file = `color-peggle-${this.lv.file.split('/').pop().replace(/\.json$/, '')}-${Date.now()}.png`;
    // bottom to top, as on screen: the dried big splashes, then the lines
    this.splashes.dried.snapshot(splashes => this.paintRT.snapshot(paint => {
      if (!splashes || !paint) return console.warn('Save picture: could not read the paint');
      const side = Math.max(W, H), cv = document.createElement('canvas'); cv.width = cv.height = side;
      const x = cv.getContext('2d');
      x.fillStyle = css(WALL); x.fillRect(0, 0, side, side);
      x.translate(Math.round((side - W) / 2), Math.round((side - H) / 2));   // empty wall split evenly: above and below, or left and right
      x.globalAlpha = this.splashes.dried.alpha; x.drawImage(splashes, 0, 0);
      x.globalAlpha = R.paintOnWall; x.drawImage(paint, 0, 0);
      cv.toBlob(blob => {
        if (!blob) return console.warn('Save picture: could not make the PNG');
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);   // not at once: the download has to start first
      }, 'image/png');
    }));
  }

  physics(h) {
    const b = this.ball;
    if (step(b, this.lv, h, (p, vx, vy) => this.hit(p, vx, vy)) || this.state !== 'fly') return;   // the last bucket ended the level
    this.slow = Math.hypot(b.vx, b.vy) < 35 ? this.slow + h : 0;
    if (this.slow > R.stuckSeconds) { this.slow = 0; b.vy += 220; b.vx += (Math.random() - 0.5) * 200; }
    if (RULES.catcher.enabled && b.vy > 0 && b.y + R.ballR > this.by && b.y < this.by + 16 && Math.abs(b.x - this.bucket) < R.bw / 2 - 4) { this.state = 'return'; this.ret = { x: b.x, y: this.by - 4, t: 0 }; this.lastDrip = null; this.tBig.setAlpha(0); beep(660, 0.12, 'sine', 0.1); return; }
    if (b.y > this.by + 100) this.endTurn(false); // fell past the catcher
  }
  update(time, delta) {
    if (this.state === 'none') return;
    this.paintRT.setAlpha(R.paintOnWall);
    this.splashes.sync();
    if (this.pxNow !== R.px) { // pixel look switched: crisp (nearest) or smooth sprite scaling
      this.pxNow = R.px; const m = R.px ? Phaser.Textures.FilterMode.NEAREST : Phaser.Textures.FilterMode.LINEAR;
      for (const k of this.textures.getTextureKeys()) if (/^(bucket|ball)/.test(k)) this.textures.get(k).setFilter(m);
    }
    this.t += delta;
    this.bucket = W / 2 + ((FIELD.x1 - FIELD.x0) / 2 - R.bw / 2 - 40) * Math.sin(this.t * 0.0008); // moves across the play field only
    this.cx = LX + R.cannonSweep * Math.sin(this.t / 1000 * R.cannonSpeed);
    const turn = (HELD.ArrowLeft ? 1 : 0) - (HELD.ArrowRight ? 1 : 0); // held arrows turn the cannon smoothly
    if (turn && (this.state === 'aim' || this.state === 'charge' || this.state === 'fly')) {
      this.ptr = null; // the keyboard has the cannon until the mouse moves again
      this.aim = Phaser.Math.Clamp(this.aim + turn * R.aimSpeed * delta / 1000, 0.1, Math.PI - 0.1);
    }
    if (this.ptr) this.aimAt(this.ptr);
    if (this.state === 'charge') this.charge += delta / 1000;
    if (this.state === 'return') { // caught in the tray: the ball rides back up to the cannon, then the free ball is given
      const r = this.ret; r.t += delta / 1000;
      const k = Math.min(1, r.t / RETURN_S), e = k * k * (3 - 2 * k), b = this.ball;
      b.x = r.x + (this.cx - r.x) * e; b.y = r.y + (LY - r.y) * e - Math.sin(k * Math.PI) * 40;
      if (k >= 1) this.endTurn(true);
    }
    let scale = 1;
    if (this.state === 'fly' && !this.frozen) {
      const l = this.targetsLeft();
      if (l.length === 1 && Math.hypot(l[0].x - this.ball.x, l[0].y - this.ball.y) < R.slowmoRadius) scale = R.lastSlowmo;
      this.tBig.setAlpha(scale < 1 ? 1 : Math.max(0, this.tBig.alpha - 0.05));
      this.acc += Math.min(delta, 50) / 1000 * scale;
      const hh = 1 / 240;
      while (this.acc >= hh && this.state === 'fly') {
        if (this.lesson?.shouldFreeze(this.flown, this.ball, this.lv.pegs)) { this.frozen = true; this.acc = 0; this.showPrompt(); break; }
        this.acc -= hh; this.flown += hh; this.physics(hh);
      }
      if (this.ball) {
        if (RULES.features.paintTrail) this.drip(this.ball);
        if (RULES.features.confetti && Math.random() < 0.9) this.burst(this.ball.x, this.ball.y, colorOf(this.ball.color), 0.5, 60, true); // sparkle trail
        if (RULES.features.ballTrail) { this.trail.push({ x: this.ball.x, y: this.ball.y, c: this.ball.color }); while (this.trail.length > RULES.feel.trailLength) this.trail.shift(); } else this.trail = [];
      }
    }
    const dt = delta / 1000 * scale;
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 500 * dt; q.vx *= 1 - 0.8 * dt; q.l -= dt; q.rot += q.spin * dt; }
    this.parts = this.parts.filter(q => q.l > 0);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter(r => r.t < 0.45);
    this.flushPaint();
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
      const f = b ? pegForce(b, p) : null;
      let lit = special;
      if (f && RULES.features.forceLines) {
        const s = Math.min(1, Math.hypot(f[0], f[1]) / 1500);
        if (!f[2]) { u.lineStyle(2 + 3 * s, col, 0.15 + 0.45 * s); u.lineBetween(b.x, b.y, p.x, p.y); }
        else { u.lineStyle(2, col, 0.5 * s + 0.15); u.strokeCircle(p.x, p.y, r + 10 + 10 * s + 4 * Math.sin(T * 12)); }
        u.fillStyle(col, 0.3 + 0.3 * s); u.fillCircle(p.x, p.y, r + 10);
        lit = true;
      } else if (special) { u.fillStyle(col, 0.3 + 0.1 * Math.sin(T * 4)); u.fillCircle(p.x, p.y, r + 10); }
      this.halo(p.spr, p.ol, R.pegSprite / 64);
      if (p.dead) { p.spr.setAlpha(0.9); continue; }
      p.spr.setAlpha(lit ? 1 : 0.85);
      if (rule.changesColor && p.color) { // colour changer: a white + coloured ring that pulses, so it reads as "hit me to change colour"
        const pr = r + 8 + Math.sin(T * 5) * 1.5;
        g.lineStyle(5, WHITE, 1).strokeCircle(p.x, p.y, pr); g.lineStyle(3, col, 1).strokeCircle(p.x, p.y, pr);
      }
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
    const fg = this.fg; fg.clear();               // everything above the brush
    // launcher + short aim guide (direction only)
    const aiming = this.state === 'aim' || this.state === 'charge', pw = this.state === 'charge' ? this.power() : 0;
    const c = Math.cos(this.aim), s = Math.sin(this.aim), bc = colorOf(aiming ? this.color : (b ? b.color : this.color));
    const X = this.cx;
    const cannon = RULES.features.cannon;
    // aim guide: square dots, longer the harder the charge
    const M = cannon ? this.brush.displayHeight / 2 : 14;   // pivot → tip of the hairs
    if (aiming) { const n = 4 + Math.round(8 * pw); for (let i = 1; i <= n; i++) { const d = M + 8 + i * 20, w = i < 4 ? 6 : 3; g.fillStyle(bc, 0.9 - i * 0.06).fillRect(Math.round(X + c * d - w / 2), Math.round(LY + s * d - w / 2), w, w); } }
    // the brush, loaded with the ball's colour: hairs point where the shot goes, pulls back while charging
    const rec = -6 * pw;
    this.brush.setTexture(this.brushArt(aiming ? this.color : (b ? b.color : this.color)))
      .setVisible(cannon).setPosition(X + c * rec, LY + s * rec).setRotation(this.aim - Math.PI / 2);
    // charge meter (Gura's energy meter), only while charging: lies across the brush and turns with it, fills left to right,
    // shakes when full
    const meter = this.state === 'charge' && RULES.features.chargedShot, shiver = pw >= 1 ? (Math.sin(T * 60) > 0 ? 2 : -2) : 0;
    const md = rec + (cannon ? METER.along : -26), mx = X + c * md + s * shiver, my = LY + s * md - c * shiver, turn = this.aim;   // aim = the brush's turn + a quarter
    const mh = this.meterFull.height, rows = Math.round(mh * pw);
    this.meterBg.setVisible(meter).setPosition(mx, my).setRotation(turn);
    this.meterFull.setVisible(meter && rows > 0).setPosition(mx, my).setRotation(turn).setCrop(0, mh - rows, this.meterFull.width, rows);
    this.aimSpr.setVisible(aiming && !cannon).setPosition(X + c * rec, LY + s * rec).setScale(R.ballR * 2.3 / 64);
    if (aiming) this.setArt(this.aimSpr, 'ball', this.color);
    // free-ball catcher at the bottom: catch the ball for a free one
    this.tray.setVisible(RULES.catcher.enabled).setPosition(this.bucket, this.by - 4).setScale(R.bw / this.tray.width);
    // colour picker (click a colour, or Space / wheel / 1-9): also in flight with mid_flight_color
    const canFlip = this.lv.midFlight && this.state === 'fly';
    if (this.btns && this.lv.colors) this.drawButtons(g, aiming, canFlip, b);
    else if (aiming || this.state === 'fly' || this.state === 'return') for (let i = 1; i <= this.lv.colors; i++) {
      const x = PICK.x0 + i * PICK.dx, y = PICK.y, cur = i === (b ? b.color : this.color), a = aiming || canFlip ? 1 : 0.3, r = PICK.r;
      if (cur) g.fillStyle(INK, a).fillRect(x - r + 1, y - r + 1, 2 * r - 2, 2 * r - 2).fillStyle(WALL, 1).fillRect(x - r + 3, y - r + 3, 2 * r - 6, 2 * r - 6);
      const w = (cur ? 1.27 : 0.9) * r; g.fillStyle(colorOf(i), a).fillRect(x - w / 2, y - w / 2, w, w);
    }
    this.drawPickHint(g, T);
    // tutorial: a pulsing ring round the buckets this step asks for
    if (this.lesson && this.lesson.current.ring !== false && this.state !== 'over') {
      for (const p of this.lv.pegs) {
        if (p.gone || p.step !== this.lesson.n) continue;
        const rr = R.pegR + 18 + 5 * Math.sin(T * 6);
        g.lineStyle(6, INK, 0.8).strokeCircle(p.x, p.y, rr); g.lineStyle(3, WHITE, 1).strokeCircle(p.x, p.y, rr);
      }
    }
    // ball and trail
    if (b) {
      // trail: a tapered ribbon in the ball's colour (each piece keeps the colour the ball had there), fading out behind
      const tr = [...this.trail, { x: b.x, y: b.y, c: b.color }];
      for (let i = 1; i < tr.length; i++) {
        const k = i / (tr.length - 1), col = colorOf(tr[i].c), w = R.ballR * 2 * (0.15 + 0.75 * k);
        if (R.px) disc(g, tr[i].x, tr[i].y, w / 2, col, 0.6 * k, R.px);
        else { g.lineStyle(w, col, 0.6 * k).lineBetween(tr[i - 1].x, tr[i - 1].y, tr[i].x, tr[i].y); g.fillStyle(col, 0.6 * k).fillCircle(tr[i].x, tr[i].y, w / 2); }
      }
      const bcol = colorOf(b.color);
      const gf = gravityFactor(b);
      if (gf < 1) { // low gravity: a soft ring round the ball; the arc shows how far gravity still is from normal
        const k = R.lowGMin < 1 ? (1 - gf) / (1 - R.lowGMin) : 0, rr = R.ballR + 9 + Math.sin(this.t / 90) * 1.5;
        g.lineStyle(2, 0x7fdbff, 0.35).strokeCircle(b.x, b.y, rr);
        g.lineStyle(3, 0x7fdbff, 0.9).beginPath().arc(b.x, b.y, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k).strokePath();
      }
      this.setArt(this.ballSpr, 'ball', b.color).setVisible(true).setPosition(snapTo(b.x, R.px), snapTo(b.y, R.px)).setScale(R.ballR * 2.3 / 64);
      this.halo(this.ballSpr, this.ballOl, R.ballR * 2.3 / 64);
    } else { this.ballSpr.setVisible(false); this.ballOl.setVisible(false); }
    // big ball-colour badge (ball in flight, in the tray's ride or waiting)
    const cc = b ? b.color : this.color;
    if (cc !== this.badgeColor) {
      if (this.badgeColor !== -1) this.tweens.add({ targets: this.badge, scale: this.badgeBase * 1.4, duration: 130, yoyo: true });
      this.badgeColor = cc; this.setArt(this.badge, 'ball', cc);
    }
    this.badge.setVisible(this.lv.colors > 0); this.halo(this.badge, this.badgeOl, this.badgeBase * 1);
    for (const q of this.parts) {
      const al = Math.min(1, q.l * 2.2);
      if (q.sq && !R.px) { const w = q.r * 2.2 * Math.abs(Math.cos(q.rot)) + 1; fg.fillStyle(q.c, al).fillRect(q.x - w / 2, q.y - q.r, w, q.r * 2); } // tumbling confetti
      else dot(fg, q.x, q.y, q.r, q.c, al, R.px);
    }
    // HUD: balls as dots
    for (let i = 0; i < Math.min(this.balls, 20); i++) { g.fillStyle(INK, 0.85); g.fillCircle(IN + 8 + i * 20, ROW.a + 18, 7); }
    const tl = this.targetsLeft().length - this.waiting.length;   // tutorials: only the buckets on the board
    this.tStars.setText(this.lesson ? '' : `★ CLEAR ALL   ★★ ${this.th.two.toLocaleString('en')}   ★★★ ${this.th.three.toLocaleString('en')}`);
    const C = RULES.scoring.combo, nextT = C.enabled && this.tiers().find(t => this.hits < t[0]);
    const gNow = this.state === 'fly' && this.ball ? gravityFactor(this.ball) : 1;
    const power = this.state === 'charge' ? Math.round(this.power() * 100) : null;
    if (TOUCH) { // phones: short line
      const parts = [`BUCKETS ${tl}`];
      if (this.state === 'fly') { if (C.enabled) parts.push(`HITS ${this.hits} ×${this.comboMult()}`); if (gNow < 1) parts.push(`G ${Math.round(gNow * 100)}%`); }
      else if (power !== null) parts.push(`POWER ${power}%`);
      this.tSub.setText(parts.join('  ·  ')); this.tScore.setText(this.score.toLocaleString('en')); return;
    }
    const lowTxt = gNow < 1 ? `   ·   GRAVITY ${Math.round(gNow * 100)}%` + (this.ball.lowT < R.lowGHold ? ` (BACK IN ${(R.lowGHold - this.ball.lowT).toFixed(1)}s)` : ' ↑') : '';
    const comboTxt = lowTxt + (this.state !== 'fly' || !C.enabled ? '' : `   ·   HITS ${this.hits}   ·   COMBO ×${this.comboMult()}`
      + (nextT ? `   ·   ×${nextT[1]} IN ${nextT[0] - this.hits}` : !this.jackpot && C.jackpotHits > this.hits ? `   ·   JACKPOT IN ${C.jackpotHits - this.hits}` : ''));
    this.tSub.setText(`BUCKETS ${tl}` + comboTxt + (power !== null ? `   ·   POWER ${power}%` : ''));
    this.tScore.setText(this.score.toLocaleString('en'));
  }
  // tutorial: a pulsing ring and arrow on the colour the step asks for
  drawPickHint(g, T) {
    const s = this.lesson?.current;
    if (this.state === 'over' || !s?.pick || (s.freezeAt && !this.frozen)) return;
    const q = this.btns?.[s.pick - 1];
    const x = q ? q.x : PICK.x0 + s.pick * PICK.dx, y = q ? q.y : PICK.y, r = (q ? q.s / 2 + 12 : PICK.r + 3) + 4 * Math.sin(T * 7);
    g.lineStyle(7, INK, 0.9).strokeCircle(x, y, r); g.lineStyle(3, WHITE, 1).strokeCircle(x, y, r);
    const above = !!q && PORTRAIT, tip = above ? y - r - 6 : y + r + 6, back = above ? -26 : 26;   // phone upright: from above
    g.fillStyle(INK, 1).fillTriangle(x, tip, x - 15, tip + back, x + 15, tip + back);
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
  else if (e.code === 'KeyN' && (!sc.locked || (sc.state === 'over' && sc.won))) sc.goto(sc.li + 1);
  else if (e.code === 'KeyP' && !sc.locked) sc.goto(sc.li - 1);
  else if (e.code === 'Enter' && !e.repeat) sc.startCharge();
  else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); HELD[e.code] = true; }
});
window.addEventListener('keyup', e => { HELD[e.code] = false; if (e.code === 'Enter') KEY.scene?.release(); });
window.addEventListener('blur', () => { HELD.ArrowLeft = HELD.ArrowRight = false; });

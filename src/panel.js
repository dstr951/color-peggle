// Settings panel beside the game: every value in src/game-rules.js as a slider, every on/off as a switch,
// every push/pull choice as buttons. Changes apply at once (R is rebuilt by syncR) and are kept in this
// browser (localStorage). "Copy rules" gives the whole RULES object with your values, to paste into
// src/game-rules.js so the whole team gets them.
import { RULES } from './game-rules.js';
import { syncR } from './game/rules.js';
import { KEY } from './game/scene.js';

const STORE = 'splatter.rules.v11'; // bump when the defaults change so old saved values do not hide them
const DEFAULTS = structuredClone(RULES);

// slider ranges [min, max, step]; anything not listed gets 0 .. 2× its default
const RANGE = {
  'physics.gravity': [0, 2500, 10], 'physics.launchMin': [100, 1500, 10], 'physics.launchMax': [200, 2500, 10],
  'physics.chargeTime': [0.2, 3, 0.05], 'physics.bounceTime': [0.2, 2, 0.05], 'physics.lowGravityMin': [0, 1, 0.05], 'physics.lowGravityHold': [0, 6, 0.1], 'physics.lowGravityReturn': [0, 6, 0.1], 'physics.maxSpeed': [300, 3000, 10], 'physics.ballRadius': [4, 24, 1],
  'feel.comboToneVolume': [0, 0.3, 0.01],
  'physics.pegRadius': [6, 30, 1], 'physics.wallThickness': [2, 20, 1], 'physics.dotRadius': [2, 60, 1],
  'physics.pegBounce': [0, 1.2, 0.01], 'physics.wallBounce': [0, 1.2, 0.01], 'physics.bouncyBounce': [0, 3, 0.1], 'physics.edgeBounce': [0, 1.2, 0.01],
  'colorForce.pullRange': [0, 500, 5], 'colorForce.pushRange': [0, 500, 5], 'colorForce.strength': [0, 3e7, 1e5],
  'colorForce.softening': [10, 3000, 10], 'colorForce.maxPull': [0, 6000, 50], 'colorForce.maxPush': [0, 3000, 50],
  'ball.perLevel': [1, 30, 1], 'ball.stuckSeconds': [0.2, 5, 0.1],
  'neutral.pointsMultiplier': [0, 2, 0.05], 'scoring.sameColorMultiplier': [1, 5, 0.5],
  'scoring.combo.tier1Hits': [1, 40, 1], 'scoring.combo.tier2Hits': [1, 40, 1], 'scoring.combo.tier3Hits': [1, 40, 1], 'scoring.combo.jackpotHits': [0, 60, 1],
  'scoring.combo.tier1Multiplier': [1, 10, 0.5], 'scoring.combo.tier2Multiplier': [1, 15, 0.5], 'scoring.combo.tier3Multiplier': [1, 25, 0.5], 'scoring.combo.jackpotMultiplier': [1, 10, 0.5],
  'scoring.leftoverBallPoints': [0, 5000, 100],
  'stars.two': [0, 20, 0.5], 'stars.three': [0, 30, 0.5],
  'cannon.sweep': [0, 450, 5], 'cannon.speed': [0, 2, 0.05], 'cannon.aimSpeed': [0.3, 4, 0.1], 'catcher.width': [40, 400, 5], 'catcher.freeBalls': [0, 5, 1],
  'feel.lastTargetSlowmo': [0.05, 1, 0.05], 'feel.slowmoRadius': [0, 400, 5], 'feel.pegSprite': [16, 64, 1],
  'feel.particles': [0, 6, 0.25], 'feel.paintOnWall': [0, 1, 0.05], 'feel.pixelSize': [1, 8, 1], 'feel.splashDry': [0, 1, 0.05], 'feel.splashDryTime': [0, 5, 0.1], 'feel.outlineBlack': [0, 6, 1], 'feel.outlineWhite': [0, 6, 1], 'feel.trailLength': [2, 60, 1], 'feel.paintTrailWidth': [2, 30, 1], 'feel.paintTrailGap': [2, 60, 1], 'feel.paintTrailStrength': [0, 1, 0.05], 'feel.paintTrailLighten': [0, 1, 0.05], 'feel.paintTrailPixel': [0, 6, 1], 'feel.skeins': [0, 12, 1], 'feel.skeinLength': [20, 500, 10], 'feel.dripAmount': [0, 1, 0.05], 'feel.blackAndWhite': [0, 1, 0.05],
};
const POINTS = [0, 2000, 50], HITS = [1, 5, 1], EXTRA = [0, 5, 1];
const rangeOf = (path, v) => RANGE[path] || (path.startsWith('colorForce.differences.') ? [0, 1, 0.05] :path.endsWith('.points') ? POINTS : path.endsWith('.hits') ? HITS
  : path.endsWith('.extraBalls') ? EXTRA : [0, Math.max(1, v * 2), Number.isInteger(v) ? 1 : 0.01]);
// changing these only shows on a fresh level, so the level restarts when you let go
const RESTART = /^(ball\.perLevel|feel\.pegSprite|physics\.dotRadius|neutral\.deadBuckets|pegTypes\.)/;
const CHOICES = { 'physics.chargeStyle': ['auto', 'fill', 'bounce'], 'ball.afterHit': ['peg', 'next', 'random', 'keep'], 'colorForce.sameColor': ['push', 'pull', 'none'], 'colorForce.differentColor': ['push', 'pull', 'none'] };

const get = path => path.split('.').reduce((o, k) => o[k], RULES);
function set(path, v) { const ks = path.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], RULES)[last] = v; }
const label = k => k.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());

function merge(dst, src) { // copy saved values over the defaults, only for keys that still exist
  for (const k of Object.keys(src || {})) {
    if (!(k in dst)) continue;
    if (dst[k] && typeof dst[k] === 'object') merge(dst[k], src[k]);
    else if (typeof src[k] === typeof dst[k]) dst[k] = src[k];
  }
}
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(RULES)); } catch { /* optional */ } };
const restart = () => { const s = KEY.scene; if (s && s.li != null && s.state !== 'none') s.goto(s.li); };

// Load saved values before the game starts
export function loadSaved() {
  try { merge(RULES, JSON.parse(localStorage.getItem(STORE))); } catch { /* none saved */ }
  syncR();
}

const fmt = (v, step) => (step >= 1 ? String(Math.round(v)) : v >= 1e4 ? v.toExponential(1) : String(+v.toFixed(3)));

function control(path) {
  const v = get(path), row = document.createElement('div');
  row.className = 'row';
  const name = document.createElement('span'); name.className = 'name'; name.textContent = label(path.split('.').pop());
  row.append(name);
  const changed = () => { syncR(); save(); };
  if (typeof v === 'boolean') {
    const sw = document.createElement('label'); sw.className = 'switch';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = v;
    cb.onchange = () => { set(path, cb.checked); changed(); if (RESTART.test(path)) restart(); };
    sw.append(cb, document.createElement('i')); row.append(sw); row.classList.add('toggle');
    row.sync = () => { cb.checked = get(path); };
  } else if (CHOICES[path]) {
    const seg = document.createElement('span'); seg.className = 'seg';
    const btns = CHOICES[path].map(o => {
      const b = document.createElement('button'); b.textContent = o;
      b.onclick = () => { set(path, o); changed(); row.sync(); };
      seg.append(b); return b;
    });
    row.append(seg); row.classList.add('toggle');
    row.sync = () => btns.forEach(b => b.classList.toggle('on', b.textContent === get(path)));
    row.sync();
  } else if (typeof v === 'number') {
    const [min, max, step] = rangeOf(path, DEFAULTS_AT(path) ?? v);
    const out = document.createElement('span'); out.className = 'val';
    const r = document.createElement('input'); r.type = 'range'; r.min = min; r.max = Math.max(max, v); r.step = step; r.value = v;
    r.oninput = () => { set(path, +r.value); out.textContent = fmt(+r.value, step); changed(); };
    r.onchange = () => { if (RESTART.test(path)) restart(); };
    out.textContent = fmt(v, step);
    row.append(out, r); row.classList.add('slider');
    row.sync = () => { r.value = get(path); out.textContent = fmt(get(path), step); };
  }
  return row;
}
const DEFAULTS_AT = path => { try { return path.split('.').reduce((o, k) => o[k], DEFAULTS); } catch { return undefined; } };

function group(title, obj, prefix, parent, open) {
  const d = document.createElement('details'); d.open = open;
  const s = document.createElement('summary'); s.textContent = title; d.append(s);
  for (const k of Object.keys(obj)) {
    const path = prefix + k;
    if (obj[k] && typeof obj[k] === 'object') group(label(k), obj[k], path + '.', d, true);
    else d.append(control(path));
  }
  parent.append(d);
}

function rulesText() { // the RULES object as JS, keys unquoted, to paste into src/game-rules.js
  const js = JSON.stringify(RULES, null, 2).replace(/"([A-Za-z_]\w*)":/g, '$1:').replace(/"/g, "'");
  return 'export const RULES = ' + js + ';\n';
}

export function buildPanel() {
  const panel = document.getElementById('panel'), body = panel.querySelector('.body');
  const order = ['features', 'physics', 'colorForce', 'ball', 'pegTypes', 'neutral', 'scoring', 'stars', 'cannon', 'catcher', 'feel'];
  const skip = ['paints']; // asset names and colours, not values to slide
  for (const k of [...order, ...Object.keys(RULES).filter(k => !order.includes(k) && !skip.includes(k))]) {
    if (RULES[k] && typeof RULES[k] === 'object') group(label(k), RULES[k], k + '.', body, k === 'features' || k === 'physics');
  }
  const syncAll = () => body.querySelectorAll('.row').forEach(r => r.sync?.());
  panel.querySelector('[data-act=restart]').onclick = () => restart();
  panel.querySelector('[data-act=reset]').onclick = () => {
    merge(RULES, structuredClone(DEFAULTS)); syncR(); save(); syncAll(); restart();
  };
  panel.querySelector('[data-act=copy]').onclick = async e => {
    const txt = rulesText(), btn = e.currentTarget;
    try { await navigator.clipboard.writeText(txt); btn.textContent = 'Copied ✓'; }
    catch { const ta = panel.querySelector('textarea'); ta.hidden = false; ta.value = txt; ta.select(); btn.textContent = 'Select + copy below'; }
    setTimeout(() => { btn.textContent = 'Copy rules'; }, 1800);
  };
  document.getElementById('panel-toggle').onclick = () => document.body.classList.toggle('no-panel');
  // The keyboard always plays the game, never the panel: the panel lets go of the focus after every click, and a key
  // pressed while one of its controls still has the focus does nothing there (no slider move, no switch flip, no
  // button press) and goes on to the game. Only the "copy rules" text box keeps its keys.
  const mine = el => el && el !== document.body && el.tagName !== 'TEXTAREA' && (panel.contains(el) || el.id === 'panel-toggle');
  const letGo = () => { if (mine(document.activeElement)) document.activeElement.blur(); };
  for (const ev of ['pointerup', 'change', 'click']) document.addEventListener(ev, () => setTimeout(letGo, 0));
  for (const ev of ['keydown', 'keyup', 'keypress']) window.addEventListener(ev, e => {
    if (mine(e.target)) { e.preventDefault(); letGo(); }
  }, true);
}

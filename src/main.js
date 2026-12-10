import Phaser from 'phaser';
import { R, W, H, TOUCH, PORTRAIT, screenWidth } from './game/rules.js';
import { Play, KEY } from './game/scene.js';
import { LevelSelect } from './game/select.js';
import { Ending } from './game/ending.js';
import { loadSaved, buildPanel } from './panel.js';

loadSaved();   // values changed on the settings panel, kept in this browser
buildPanel();
// Phones: the settings panel starts closed (it opens as a sheet from the ⚙ button)
if (matchMedia('(max-width: 760px), (max-height: 500px)').matches) document.body.classList.add('no-panel');
// Phones: the game is laid out for the screen's shape when it starts (src/game/rules.js). Turning the phone
// between upright and sideways starts it again in the new shape, on the same level.
if (TOUCH) addEventListener('resize', () => {
  if ((innerHeight > innerWidth * 1.15) === PORTRAIT) return;
  try { sessionStorage.setItem('splatter.level', String(KEY.scene?.li ?? '')); } catch { /* optional */ }
  location.reload();
});
// Full screen button, only where the browser allows it
const fs = document.getElementById('fs-toggle');
if (document.fullscreenEnabled || document.webkitFullscreenEnabled) {
  fs.hidden = false;
  fs.onclick = () => {
    const d = document, el = d.documentElement;
    try {
      if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else { const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); }
    } catch { /* not allowed here */ }
  };
}

// Rules: src/game-rules.js (+ panel.js: the settings panel beside the game) · Code map: game/select.js (level select, first screen) · game/ending.js (end of the game) · game/rules.js (layout) · game/physics.js (ball movement) · game/colors.js (colour IDs)
//           game/scene.js (turns, scoring, drawing) · game/levels.js (loads src/levels/*.json, docs/level-format.md)
const start = () => new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: W, height: H, backgroundColor: '#ddd6cd', disableContextMenu: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: [LevelSelect, Play, Ending],
});
let game = null;
const boot = () => { game = start(); };
Promise.race([document.fonts.load('800 20px Rubik'), new Promise(r => setTimeout(r, 1500))]).then(boot, boot);
// the panel opening/closing, rotating the phone or full screen change the game's space: fit it again. A new width
// (computers) needs the scene started again, so a level that is being played keeps its width until it is restarted.
let refitTimer = 0;
const refit = () => { clearTimeout(refitTimer); refitTimer = setTimeout(() => {
  if (!game) return;
  if (screenWidth() !== W) {
    const menu = ['select', 'ending'].map(k => game.scene.getScene(k)).find(s => s?.scene.isActive()), play = KEY.scene;
    if (menu) menu.scene.restart({ level: menu.sel });
    // no shot yet (tutorials: still on the first step, their balls never run out): nothing to lose
    else if (play && play.state === 'aim' && play.balls === R.balls && !(play.lesson?.n > 1)) play.goto(play.li);
  }
  game.scale.refresh();
}, 60); };
addEventListener('orientationchange', refit); addEventListener('resize', refit);
document.addEventListener('fullscreenchange', refit);
document.getElementById('panel-toggle').addEventListener('click', refit);

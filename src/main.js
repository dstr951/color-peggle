import Phaser from 'phaser';
import { W, H } from './game/rules.js';
import { Play } from './game/scene.js';
import { Tutorial } from './game/tutorial.js';
import { LevelSelect } from './game/select.js';
import { loadSaved, buildPanel } from './panel.js';

loadSaved();   // values changed on the settings panel, kept in this browser
buildPanel();
// Phones: the settings panel starts closed (it opens as a sheet from the ⚙ button)
if (matchMedia('(max-width: 760px), (max-height: 500px)').matches) document.body.classList.add('no-panel');
// phone held upright: the colour buttons go in the free space under the board (#touchbar, driven by the play scene)
const portrait = () => {
  const touch = matchMedia('(pointer: coarse)').matches, boardW = Math.min(innerWidth, innerHeight * 1000 / 920);
  document.body.classList.toggle('portrait', touch && innerHeight > innerWidth * 1.15);
  document.body.classList.toggle('side', touch && innerHeight <= innerWidth * 1.15 && (innerWidth - boardW) / 2 >= 90); // room for a button column
};
portrait(); addEventListener('resize', portrait);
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

// Rules: src/game-rules.js (+ panel.js: the settings panel beside the game) · Code map: game/select.js (level select, first screen) · game/rules.js (layout) · game/physics.js (ball movement) · game/colors.js (colour IDs)
//           game/scene.js (turns, scoring, drawing) · game/levels.js (loads src/levels/*.json, docs/level-format.md)
const start = () => new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: W, height: H, backgroundColor: '#ddd6cd', disableContextMenu: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: [LevelSelect, Play, Tutorial],
});
let game = null;
const boot = () => { game = start(); };
Promise.race([document.fonts.load('800 20px Rubik'), new Promise(r => setTimeout(r, 1500))]).then(boot, boot);
// the panel opening/closing, rotating the phone or full screen change the game's space: fit it again
const refit = () => setTimeout(() => game?.scale.refresh(), 60);
addEventListener('orientationchange', refit); addEventListener('resize', refit);
document.addEventListener('fullscreenchange', refit);
document.getElementById('panel-toggle').addEventListener('click', refit);

import Phaser from 'phaser';
import { W, H } from './game/rules.js';
import { Play } from './game/scene.js';
import { LevelSelect } from './game/select.js';
import { loadSaved, buildPanel } from './panel.js';

loadSaved();   // values changed on the settings panel, kept in this browser
buildPanel();

// Rules: src/game-rules.js (+ panel.js: the settings panel beside the game) · Code map: game/select.js (level select, first screen) · game/rules.js (layout) · game/physics.js (ball movement) · game/colors.js (colour IDs, difference)
//           game/scene.js (turns, scoring, drawing) · game/levels.js (loads src/levels/*.json, docs/level-format.md)
const start = () => new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: W, height: H, backgroundColor: '#ddd6cd', disableContextMenu: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: [LevelSelect, Play],
});
Promise.race([document.fonts.load('800 20px Rubik'), new Promise(r => setTimeout(r, 1500))]).then(start, start);

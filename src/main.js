import Phaser from 'phaser';
import { W, H } from './game/rules.js';
import { Play } from './game/scene.js';

// Code map: game/rules.js (tuning) · game/physics.js (ball movement) · game/scene.js (turns, scoring, drawing)
//           game/levels.js (loads + checks src/levels/*.json) · levels format: docs/LEVEL-FORMAT.md
const start = () => new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: W, height: H, backgroundColor: '#a8a39a', disableContextMenu: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: [Play],
});
Promise.race([document.fonts.load('20px "Archivo Black"'), new Promise(r => setTimeout(r, 1500))]).then(start, start);

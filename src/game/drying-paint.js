// Big splashes land wet (full colour), then dry to a pale tint that stays, so the board stays readable.
// All dried paint is one layer with one alpha: splashes on top of each other never get darker than a single one.
// Each wet splash is its own small texture on top of it, which fades out and is destroyed.
import { R } from './rules.js';

// under the walls and buckets (depth 0), over the wall and the stats frame (-2, -1)
export const DRIED_DEPTH = -0.7, WET_DEPTH = -0.6, LINES_DEPTH = -0.5; // line splashes stay on top, full strength

export class DryingPaint {
  constructor(scene, width, height) {
    this.scene = scene;
    this.dried = scene.add.renderTexture(0, 0, width, height).setOrigin(0).setDepth(DRIED_DEPTH);
    this.sync();
  }

  /** Follow the settings panel (call every frame). */
  sync() { this.dried.setAlpha(R.paintOnWall * R.splashDry); }

  /** Put the splash drawn in graphics g on the wall; reach = how far it extends from (x, y), px. */
  add(g, x, y, reach) {
    this.dried.draw(g);
    this.dried.render();
    if (R.splashDry >= 1 || R.splashDryTime <= 0) return; // nothing to fade
    const left = Math.floor(x - reach), top = Math.floor(y - reach), size = Math.ceil(reach * 2) + 1;
    const wet = this.scene.add.renderTexture(left, top, size, size).setOrigin(0).setDepth(WET_DEPTH).setAlpha(R.paintOnWall);
    wet.draw(g, -left, -top);
    wet.render();
    this.scene.tweens.add({ targets: wet, alpha: 0, duration: R.splashDryTime * 1000, ease: 'Quad.easeIn', onComplete: () => wet.destroy() });
  }
}

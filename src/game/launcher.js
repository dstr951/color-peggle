// The paint cannon in pixel art, drawn pixel by pixel into small textures (scaled up crisp, no smoothing).
//   cn_base   the trolley: two wheels on the rail and a strut down to the pivot (does not turn)
//   cn_barrel the barrel; it turns round the pivot. Its chamber is a round window: the ball sits INSIDE it
//             (the ball sprite is drawn under the barrel and shows through the window)
//   cn_tip    the muzzle ring, white, tinted to the ball's colour
// Each grid cell becomes PX × PX screen pixels.
import Phaser from 'phaser';

export const PX = 3;
const INK = '#2b2722', IRON = '#3d3a36', DARK = '#2f2c29', LIGHT = '#6b6259', BAND = '#5a534b';

// barrel grid: 26 × 13 cells, pivot (centre of the chamber window) at cell (7, 6)
const BW = 26, BH = 13, CX = 7, CY = 6, WINDOW = 3.5;
const half = x => (x >= 21 ? 6 : x >= 14 ? 4 : 5);           // half height per column: back, taper, muzzle
const inBody = (x, y) => x >= 0 && x < BW && y >= 0 && y < BH && Math.abs(y - CY) <= half(x);
const inWindow = (x, y) => Math.hypot(x - CX, y - CY) <= WINDOW;

function paint(scene, key, w, h, cell) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * PX, h * PX), ctx = tex.getContext();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = cell(x, y); if (!c) continue;
    ctx.fillStyle = c; ctx.fillRect(x * PX, y * PX, PX, PX);
  }
  tex.refresh(); tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

export function makeLauncher(scene) {
  paint(scene, 'cn_barrel', BW, BH, (x, y) => {
    if (!inBody(x, y) || inWindow(x, y)) return null;
    const edge = !inBody(x - 1, y) || !inBody(x + 1, y) || !inBody(x, y - 1) || !inBody(x, y + 1);
    if (edge || Math.hypot(x - CX, y - CY) <= WINDOW + 1.1 || x === 21 || x === 25) return INK; // outline, window rim, muzzle lips
    if (x >= 22 && x <= 24) return null;                         // muzzle ring: drawn by cn_tip in the ball's colour
    if (x === 13 || x === 17) return BAND;                       // iron bands
    if (y === CY - half(x) + 1) return LIGHT;                    // top light
    if (y === CY + half(x) - 1) return DARK;                     // bottom shade
    return IRON;
  });
  paint(scene, 'cn_tip', BW, BH, (x, y) => (x >= 22 && x <= 24 && inBody(x, y) && Math.abs(y - CY) < half(x) ? '#ffffff' : null));
  // trolley grid: 22 × 11 cells, pivot at cell (11, 10) (bottom middle)
  const wheel = (x, y, cx) => Math.hypot(x - cx, y - 2.5) <= 2.6;
  paint(scene, 'cn_base', 22, 11, (x, y) => {
    for (const cx of [4.5, 16.5]) if (wheel(x, y, cx)) return Math.hypot(x - cx, y - 2.5) <= 1 ? LIGHT : INK;
    if (y >= 5 && y <= 7 && x >= 2 && x <= 19) return y === 5 ? LIGHT : y === 7 ? INK : IRON;    // plate
    if (y >= 8 && x >= 8 && x <= 13) return x === 8 || x === 13 ? INK : IRON;                    // strut to the pivot
    return null;
  });
  return {
    barrelOrigin: [(CX + 0.5) / BW, (CY + 0.5) / BH],
    baseOrigin: [11 / 22, 10.5 / 11],
    muzzle: (BW - CX) * PX,                                      // pivot → muzzle end, px
  };
}

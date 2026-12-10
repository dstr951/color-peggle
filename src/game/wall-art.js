// Bends the wall.png block along a wall, curves included. No Phaser here, so it can be tested.
// Every pixel of the wall asks: how far along the wall am I (u), and how far above or below its middle (v)?
// It then takes the block's pixel at (u, v), so the picture follows the curve without joints.

/**
 * Joined pieces (a curve is a chain of short straight lines) → point lists. The picture's white top lies on the walker's
 * left going along a list, so the list's direction picks the side: a line's `white` ('left' or 'right', seen from its
 * start to its end), or without it left to right, so the wood stays underneath.
 */
export function chains(lines) {
  const out = [];
  for (const L of lines) {
    const last = out.at(-1), end = last?.pts.at(-1);
    if (end && last.white === L.white && Math.hypot(L.x1 - end[0], L.y1 - end[1]) < 0.5) last.pts.push([L.x2, L.y2]);
    else out.push({ white: L.white, pts: [[L.x1, L.y1], [L.x2, L.y2]] });
  }
  return out.map(({ white, pts }) => (white === 'right' || (!white && pts.at(-1)[0] < pts[0][0]) ? pts.reverse() : pts));
}

/**
 * The picture of one chain. block = square RGBA picture { width, height, data }; res = picture pixels per game pixel.
 * Returns { x, y, width, height, data }: x, y = top left corner in game px; width, height in picture pixels.
 */
export function bendBlock(pts, thickness, block, res = 2) {
  const half = thickness / 2, pad = Math.ceil(thickness);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x = Math.floor(Math.min(...xs)) - pad, y = Math.floor(Math.min(...ys)) - pad;
  const width = (Math.ceil(Math.max(...xs)) + pad - x) * res, height = (Math.ceil(Math.max(...ys)) + pad - y) * res;
  const data = new Uint8ClampedArray(width * height * 4);
  const near = new Float32Array(width * height).fill(Infinity);   // distance to the closest piece so far
  const texel = block.width / thickness;                          // block pixels per game pixel
  let run = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], len = Math.hypot(bx - ax, by - ay);
    if (!len) continue;
    const dx = (bx - ax) / len, dy = (by - ay) / len;
    // the two ends of the whole wall reach half a thickness further, as the ball bounces off them too, and are cut flat
    const first = i === 0, last = i === pts.length - 2, lo = first ? -half : 0, hi = last ? len + half : len;
    const left = Math.max(0, Math.floor((Math.min(ax, bx) - pad - x) * res)), right = Math.min(width, Math.ceil((Math.max(ax, bx) + pad - x) * res));
    const top = Math.max(0, Math.floor((Math.min(ay, by) - pad - y) * res)), bottom = Math.min(height, Math.ceil((Math.max(ay, by) + pad - y) * res));
    for (let row = top; row < bottom; row++) {
      for (let col = left; col < right; col++) {
        const px = x + (col + 0.5) / res - ax, py = y + (row + 0.5) / res - ay;
        const along = px * dx + py * dy, across = py * dx - px * dy;   // across: + is below a wall running right
        if ((first && along < lo) || (last && along > hi)) continue;   // nothing wraps around the tips
        const t = Math.max(lo, Math.min(hi, along));
        const dist = Math.hypot(along - t, across), at = row * width + col;
        // outside a joint the nearest point is the joint itself: round it off at half a thickness
        const side = t === along ? Math.abs(across) : dist;
        if (side > half || dist >= near[at]) continue;
        near[at] = dist;
        const sx = ((Math.floor((run + t) * texel) % block.width) + block.width) % block.width;
        const v = (across < 0 ? -side : side) + half;
        const sy = Math.max(0, Math.min(block.height - 1, Math.floor(v * texel)));
        const from = (sy * block.width + sx) * 4;
        for (let c = 0; c < 4; c++) data[at * 4 + c] = block.data[from + c];
      }
    }
    run += len;
  }
  return { x, y, width, height, data };
}

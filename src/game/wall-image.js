// The pictures of the normal (wooden) walls: assets/wall.png bent along each wall (wall-art.js).
// Used by the play scene and by the level select's thumbnails, so both always look the same.
import { chains, bendBlock } from './wall-art.js';

// One image per wall (a curve counts as one). thickness in screen px; res = picture pixels per screen px.
// name: prefix of the textures made, which replace the ones made before under the same name.
export function addWallImages(scene, lines, thickness, name, res = 2) {
  if (!lines.length) return [];
  const src = scene.textures.get('floor').getSourceImage(), read = document.createElement('canvas').getContext('2d');
  read.canvas.width = src.width; read.canvas.height = src.height;
  read.drawImage(src, 0, 0);
  const block = read.getImageData(0, 0, src.width, src.height);
  return chains(lines).map((pts, i) => {
    const art = bendBlock(pts, thickness, block, res), key = `${name}_${i}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const canvas = scene.textures.createCanvas(key, art.width, art.height);
    canvas.context.putImageData(new ImageData(art.data, art.width, art.height), 0, 0);
    canvas.refresh();
    return scene.add.image(art.x, art.y, key).setOrigin(0).setScale(1 / res);   // baked bigger, so the edges stay smooth
  });
}

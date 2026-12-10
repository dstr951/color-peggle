import { describe, expect, it } from 'vitest';
import { chains, bendBlock } from '../src/game/wall-art.js';

// a 4x4 block whose red channel is the row and green the column
const block = { width: 4, height: 4, data: new Uint8ClampedArray(64).map((_, i) => [Math.floor(i / 16), Math.floor(i / 4) % 4, 0, 255][i % 4]) };
const pixel = (art, x, y) => {
  const at = ((y - art.y) * art.width + (x - art.x)) * 4;
  return [...art.data.slice(at, at + 4)];
};

describe('wall art', () => {
  it('joins the pieces of a curve and runs them left to right', () => {
    const lines = [{ x1: 20, y1: 0, x2: 10, y2: 5 }, { x1: 10, y1: 5, x2: 0, y2: 0 }, { x1: 50, y1: 0, x2: 60, y2: 0 }];
    expect(chains(lines)).toEqual([[[0, 0], [10, 5], [20, 0]], [[50, 0], [60, 0]]]);
  });
  it('puts the white side where the line says, seen from its start', () => {
    const line = { x1: 20, y1: 0, x2: 0, y2: 0 };
    expect(chains([{ ...line, white: 'left' }])).toEqual([[[20, 0], [0, 0]]]);
    expect(chains([{ ...line, white: 'right' }])).toEqual([[[0, 0], [20, 0]]]);
  });
  it('lays the block along a flat wall, bottom of the picture underneath', () => {
    const art = bendBlock([[0, 0], [20, 0]], 4, block, 1);
    expect(pixel(art, 5, -2)).toEqual([0, 1, 0, 255]);
    expect(pixel(art, 5, 1)).toEqual([3, 1, 0, 255]);
    expect(pixel(art, 5, 3)).toEqual([0, 0, 0, 0]);
  });
  it('cuts both ends flat, half a thickness past the points', () => {
    const art = bendBlock([[0, 0], [20, 0]], 4, block, 1);
    for (const y of [-2, 1]) {
      expect(pixel(art, -2, y)[3]).toBe(255);
      expect(pixel(art, 21, y)[3]).toBe(255);
      expect(pixel(art, -3, y)[3]).toBe(0);
      expect(pixel(art, 22, y)[3]).toBe(0);
    }
  });
  it('leaves no hole on the outer side of a bend', () => {
    const art = bendBlock([[0, 0], [20, 0], [34, 14]], 4, block, 1);
    expect(pixel(art, 20, -2)[3]).toBe(255);
  });
});

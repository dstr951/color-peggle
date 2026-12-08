# Level format

Levels are plain JSON files in `src/levels/`. The game loads every `.json` file there, **sorted by file name**,
so name them `01-...json`, `02-...json`, and so on. You never need to touch the game code to add a level.

```json
{
  "name": "Two Rings",
  "balls": 10,
  "stars": [4500, 7500],
  "pegs": [
    { "x": 215, "y": 352, "c": "b" },
    { "x": 400, "y": 430, "c": "n" }
  ]
}
```

| Field | Required | Meaning |
|---|---|---|
| `name` | yes | Shown in the top-right corner |
| `balls` | no | Balls for this level, 1–99 (default 10, from `src/game/rules.js`) |
| `stars` | no | `[score for 2 stars, score for 3 stars]`. Clearing all black and white pegs always gives star 1 |
| `pegs` | yes | List of pegs. `c` is `"n"` neutral (grey), `"b"` black or `"w"` white |

## The board
- 800 wide × 900 tall, with (0, 0) at the top-left. The launcher is at x 400, y 52, and the bucket moves along the bottom.
- Keep pegs between **y 110 and y 820**, and between **x 12 and x 788**.
- Pegs are 12 px in radius. Their centres must be **at least 26 px apart**.
- A level needs **at least one black or white peg**. The level is won when all of them are cleared.

## How the colours play
Opposite colours **pull** the ball, and the same colour **pushes** it away (within 150 px). Neutral pegs only
bounce. The player can flip the ball colour 3 times during each shot. So a white peg inside a black ring is hard
to reach with a black ball and easy with a white one. Design around this.

## Testing your level
- `npm run dev` and open the page. **N** goes to the next level, **P** to the previous one, and **R** restarts.
- If a file is broken, the game skips it, shows "level file(s) skipped" at the bottom, and lists the exact
  problems in the browser console (for example "pegs 4 and 9 overlap" or "peg 12: y=60 is outside 110–820").

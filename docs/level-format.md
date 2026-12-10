# Level file format

Each level is one JSON file in `src/levels/`. The filename identifies the level (e.g. `01-first-steps.json`).
The structure is defined by [`src/levels/level.schema.json`](../src/levels/level.schema.json).
To build levels visually, use the level editor: `npm run editor`, then Export the file into `src/levels/`.

## Example

```json
{
  "$schema": "./level.schema.json",
  "width": 1000,
  "height": 750,
  "max_colors": 3,
  "pegs": [
    { "x": 500, "y": 300, "type": "normal", "color": 1 },
    { "x": 540, "y": 300, "type": "target", "color": 0 }
  ],
  "lines": [
    { "x1": 0, "y1": 200, "x2": 150, "y2": 350, "type": "bouncy" }
  ],
  "dots": [
    { "x": 300, "y": 500 }
  ]
}
```

## Top-level fields

| Field | Required | Type | Meaning |
|---|---|---|---|
| `$schema` | no | string | Points the editor at the schema, which gives validation and autocomplete in VS Code. The game ignores it. |
| `width` | yes | number > 0 | Width of the level's coordinate space, in level units. |
| `height` | yes | number > 0 | Height of the level's coordinate space, in level units. |
| `max_colors` | yes | integer ≥ 0 | Number of colors the level uses. See [Colors](#colors). |
| `mid_flight_color` | no | boolean | `true`: the player may change the ball's colour while it flies. Left out = only before the shot. |
| `tutorial` | no | `"basics"`, `"walls"` or `"midflight"` | Makes it a tutorial level: it plays the steps of that name in `src/game/lesson.js`, each waiting until the player does what it asks. Balls never run out, and it is shown as TUTORIAL instead of a level number. The `basics` one opens on the first run, until won once. |
| `pegs` | yes | array | Pegs: points the ball collides with. May be empty. |
| `lines` | yes | array | Lines: walls that block the ball, straight or curved. May be empty. |
| `dots` | no | array | Dots: small round walls. May be left out or empty. |

No other fields are allowed, at the top level or on pegs, lines and dots, so a typo like `maxColors` is reported as an error.

## Coordinate space

- The origin `(0, 0)` is the **top-left** corner. +x goes right and +y goes **down**, the same as Phaser.
- Every point must be inside the level: `0 ≤ x ≤ width` and `0 ≤ y ≤ height`.
- Units are abstract. `width` and `height` don't say how many pixels the level is, only its proportions. 1000 × 750 and 4 × 3 describe the same shape.

## Pegs

| Field | Required | Type | Meaning |
|---|---|---|---|
| `x`, `y` | yes | number | Center of the peg. |
| `type` | yes | non-empty string | Kind of peg, e.g. `normal`, `target`, `bonus`, `changer` (breaking it changes the ball to its colour). The game defines the full list of types. |
| `color` | yes | integer | Color ID. See [Colors](#colors). |
| `step` | no | integer ≥ 1 | Tutorial levels only: the step at which the peg appears. Left out = 1. The last step shows every peg. |

A peg is a point. The level doesn't set its size: the game draws it and decides its radius.

## Lines

| Field | Required | Type | Meaning |
|---|---|---|---|
| `x1`, `y1` | yes | number | Start point. |
| `x2`, `y2` | yes | number | End point. Must be a different point from the start. |
| `cx`, `cy` | no | number | Control point of a curve. Give both or neither. Inside the level, like every point. See [Curves](#curves). |
| `type` | no | `normal` or `bouncy` | How the ball bounces off it. Left out means `normal`. |
| `white` | no | `left` or `right` | Which side the white part of the wall picture faces, as seen walking from the start point to the end point. Left out means on top. Only changes the look, and only of `normal` lines. |

Lines have no color.

Without `cx`/`cy` a line is one straight segment. The game decides line thickness.

### Curves

With `cx` and `cy` the line is a **quadratic Bézier curve**: it starts at `(x1, y1)`, ends at `(x2, y2)` and is pulled toward the control point `(cx, cy)` without touching it. The middle of the curve is at `((x1 + 2·cx + x2) / 4, (y1 + 2·cy + y2) / 4)`. A control point on the straight line between the ends gives a straight wall.

```json
{ "x1": 100, "y1": 600, "x2": 500, "y2": 600, "cx": 300, "cy": 400 }
```

In the editor, select a line and drag the round handle in its middle (or press **Bend line**); **Straighten line** removes the curve. The game turns a curve into many short straight walls (within a pixel of the true curve), so the ball bounces off it like any other wall.

## Dots

| Field | Required | Type | Meaning |
|---|---|---|---|
| `x`, `y` | yes | number | Center of the dot. |
| `type` | no | `normal` or `bouncy` | Same as for lines. |

A dot is a permanent obstacle like a line, but round: it has no color and never breaks. The level doesn't set its size: the game decides the radius (`physics.dotRadius`).

## Colors

- Every peg has a `color`. Lines and dots don't.
- `color` is a **color ID**, an integer from `0` to `max_colors`. It is not an actual color value like `#ff0000`.
- `0` is the **neutral** color. `1` to `max_colors` are the level's colors.
- The game maps each ID to a real color on screen.

## No extra properties

Pegs, lines and dots may only have the fields listed above. Any other field (e.g. `"points": 500` on a peg, or `"color"` on a line) is a validation error. To add a property, add it to the schema and to this document first.

## For the game developer

Import a level with Vite:

```js
import level from './levels/01-first-steps.json';
```

Scale the level into the game area uniformly, so its proportions stay the same, and center it:

```js
const s = Math.min(screenW / level.width, screenH / level.height);
const offsetX = (screenW - level.width * s) / 2;
const offsetY = (screenH - level.height * s) / 2;

const toScreen = (x, y) => ({ x: offsetX + x * s, y: offsetY + y * s });
```

A line or dot may have no `type`, and a level may have no `dots`.

## Validating levels

```
npm run validate-levels                          # every level in src/levels/
node scripts/validate-levels.js path/to/a.json   # specific files
```

The script checks each file against the schema and also checks:
- that every peg's `color` is at most `max_colors`
- that every point is inside `width` × `height`
- that no line has zero length
- that `cx` and `cy` come together and the control point is inside the level

It prints `OK` or the list of errors for each file, and exits with code 1 if any file is invalid.

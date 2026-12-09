# Changelog

All notable changes to the level editor are listed here, newest first.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the
version numbers match `version` in `editor/package.json`.

## [Unreleased]

### Added

- Dot tool (D): add small round walls, stored in the level's optional `dots` list.
- Lines and dots have a `type`: `normal` or `bouncy` (drawn pink).
- Curved lines: select a line and drag the round handle in its middle to bend it, or use **Bend line** / **Straighten line** in the Properties panel. Curves are stored as an optional control point `cx`, `cy` on the line (see `docs/level-format.md`).
- New level properties from the schema: **mid_flight_color** and **tutorial** in the Level panel, **step** on pegs. Boolean properties show as a checkbox.

## [0.1.0] - 2026-12-09

First version: a separate Vite app in `editor/` for building levels visually.
Run it with `npm run editor` from the project root.

### Added

- Select, Peg and Line tools: add pegs and lines, select them, drag them, and nudge
  them with the arrow keys (Shift moves 10 units).
- Drag handles to move either end of a line.
- Level and properties panels, built from `src/levels/level.schema.json`, so a property
  added to the schema appears without code changes.
- Screen size presets: 16:9 (1600 × 900, the default), 4:3, 3:4, 9:16, or a custom size.
  Resizing scales every position, so the layout keeps its shape.
- Grid display, snap to grid, and a configurable grid size.
- Undo and redo (Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z).
- Autosave to the browser, restored when the editor is opened again.
- Validation as you edit, using the schema and the shared rule checks in
  `src/levels/level-rules.js`. Click an error to select the object it refers to.
- New, Open… and Export (Ctrl+S) for level `.json` files. Opening checks the file
  against the schema. Exporting warns if the level has validation errors.

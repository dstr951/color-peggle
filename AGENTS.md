# Agent instructions

Phaser 4 + Vite game. Entry point: `src/main.js`, loaded by `index.html`.

## Node.js is project-local, not global

`node`, `npm` and `npx` are **not** on the system PATH. They live in `.nodeenv/`, a venv-style Node install (created by `nodeenv`, version pinned in `.nvmrc`). Never install Node globally and never use `npm install -g`.

### First-time setup (if `.nodeenv/` or `node_modules/` is missing)

Requires Python 3. The scripts are idempotent, so re-running them is safe.

- Windows: `powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1`
- macOS / Linux: `./setup.sh`

They create `.tools/` (a Python venv holding `nodeenv`), `.nodeenv/` (Node) and run `npm install`.

### Running commands

Always **activate in the same command** you run npm/npx in. Activation doesn't carry over between separate shell invocations. Calling `npm` by its full path is not enough: npm scripts start `node` from PATH and fail.

| Shell | Command |
|---|---|
| PowerShell | `. .\.nodeenv\Scripts\Activate.ps1; npm run build` |
| Git Bash on Windows | `source .nodeenv/Scripts/activate && npm run build` |
| macOS / Linux | `. .nodeenv/bin/activate && npm run build` |

## Scripts

- `npm run dev`: Vite dev server (long-running, so run it in the background)
- `npm run build`: production build to `dist/`. Use it to check that changes compile.
- `npm run preview`: serve `dist/`

- `npm test`: Vitest unit tests in `tests/` (pure logic: curves, physics, combo tone)
- `npm run validate-levels`: check every level in `src/levels/` against the schema and the extra rules
- `npm run editor`: start the level editor's dev server (see below)

## Level editor

`editor/` is a separate Vite app with its own `package.json` (setup installs it too). It reads `src/levels/level.schema.json` and the shared checks in `src/levels/level-rules.js`, so a schema change shows up in the editor's property panels. Run it with `npm run editor` from the root, or `npm run dev` / `npm run build` inside `editor/` (after activating `.nodeenv`). The level format itself is described in `docs/level-format.md`.

## Rules

- `.nodeenv/`, `.tools/`, `node_modules/` and `dist/` are gitignored and OS-specific. Never commit them.
- Commit `package-lock.json` whenever dependencies change.
- To change the Node version, edit `.nvmrc`, delete `.nodeenv/` and re-run setup.
- Keep `setup.sh` and `setup.ps1` in sync. `.gitattributes` keeps `.sh` files as LF and `.ps1` files as CRLF.

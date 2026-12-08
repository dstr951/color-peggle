# Color Peggle

Phaser 4 + Vite. Node.js is installed locally in `.nodeenv/`, the same way a Python venv works, with the version pinned in `.nvmrc`. Nothing is installed globally.

## Setup (once per machine, needs Python 3)

| OS | Setup | Activate (each new shell) |
|---|---|---|
| Windows (PowerShell) | `.\setup.ps1` | `.\.nodeenv\Scripts\Activate.ps1` |
| Windows (cmd) | run `setup.ps1` once | `.nodeenv\Scripts\activate.bat` |
| macOS / Linux | `./setup.sh` | `. .nodeenv/bin/activate` |

Run `deactivate` to leave the environment.

> If PowerShell blocks scripts, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.

AI agents: see [AGENTS.md](AGENTS.md).

## Scripts

- `npm run dev`: start the dev server
- `npm run build`: production build to `dist/`
- `npm run preview`: serve the build

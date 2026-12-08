#!/usr/bin/env sh
# Creates a project-local Node.js environment in .nodeenv (like a Python venv).
# Requires Python 3. Usage: ./setup.sh   then: . .nodeenv/bin/activate
set -e
cd "$(dirname "$0")"
NODE_VERSION="$(tr -d '[:space:]' < .nvmrc)"
PY="$(command -v python3 || command -v python)"

if [ ! -x .tools/bin/nodeenv ]; then
  "$PY" -m venv .tools
  .tools/bin/python -m pip install -q nodeenv
fi
if [ ! -d .nodeenv ]; then
  .tools/bin/nodeenv --node="$NODE_VERSION" --prebuilt .nodeenv
fi

. .nodeenv/bin/activate
npm install
(cd editor && npm install)
echo "Done. Activate with:  . .nodeenv/bin/activate"

#!/bin/sh
# macOS: double-click to open the website editor. Close the window (or press Ctrl+C) to stop it.
# Linux: run "sh edit-site.command".
# Edits are saved straight into the data/ folder (with backups in admin/backups/).

cd "$(dirname "$0")" || exit 1

if python3 -c "import http.server" >/dev/null 2>&1; then PY=python3
elif python -c "import http.server" >/dev/null 2>&1; then PY=python
else
  echo "Python 3 is needed for the website editor."
  echo "Install it from https://www.python.org/downloads/ and run this file again."
  echo "Press Enter to close."; read -r _; exit 1
fi

exec "$PY" admin/server.py

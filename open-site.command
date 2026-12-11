#!/bin/sh
# macOS: double-click to view the website on this computer. Close the window (or press Ctrl+C) to stop it.
# Linux: run "sh open-site.command".
# Browsers will not load the data/*.json files from a page opened straight from disk, so this serves the folder locally.

cd "$(dirname "$0")" || exit 1
PORT=8765

if python3 -c "import http.server" >/dev/null 2>&1; then PY=python3
elif python -c "import http.server" >/dev/null 2>&1; then PY=python
else
  echo "Python 3 is needed to preview the website."
  echo "Install it from https://www.python.org/downloads/ and run this file again."
  echo "Press Enter to close."; read -r _; exit 1
fi

echo "Website running at http://localhost:$PORT/"
echo "Close this window or press Ctrl+C to stop it."
(
  sleep 1
  if command -v open >/dev/null 2>&1; then open "http://localhost:$PORT/"
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "http://localhost:$PORT/"
  fi
) &
exec "$PY" -m http.server "$PORT" --bind 127.0.0.1

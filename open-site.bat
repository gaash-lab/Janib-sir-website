@echo off
rem Windows: double-click to view the website on this computer. Close the window to stop it.
rem Browsers will not load the data/*.json files from a page opened straight from disk, so this serves the folder locally.

cd /d "%~dp0"
set PORT=8765

set PY=
python --version >nul 2>&1 && set PY=python
if not defined PY py -3 --version >nul 2>&1 && set PY=py -3
if not defined PY (
  echo Python 3 is needed to preview the website.
  echo Install it from https://www.python.org/downloads/ and run this file again.
  pause
  exit /b 1
)

echo Website running at http://localhost:%PORT%/
echo Close this window to stop it.
start "" /b cmd /c "timeout /t 1 /nobreak >nul && start http://localhost:%PORT%/"
%PY% -m http.server %PORT% --bind 127.0.0.1
pause

@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org and try again.
  pause
  exit /b 1
)
node -e "require('node:sqlite')" >nul 2>nul
if errorlevel 1 (
  echo Your Node.js is too old. Install the current LTS version from https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules call npm install --omit=dev
echo Keep this window open while using the site. Press Ctrl+C to stop.
start "" /min cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"
node server/index.js
pause

@echo off
setlocal
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 with npm from https://nodejs.org then open this launcher again.
  pause
  exit /b 1
)
node tools\check-install.mjs >nul
if errorlevel 1 (
  echo Packages are missing or out of date. Installing the locked versions from npm.
  echo Internet access is needed for this step.
  call npm ci --ignore-scripts --no-audit --no-fund
  if errorlevel 1 (
    echo Installation failed. Check your network connection and try again.
    pause
    exit /b 1
  )
)
node workbench/server.mjs
if errorlevel 1 pause

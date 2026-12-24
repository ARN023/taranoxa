@echo off
setlocal
set "NEED_INSTALL="
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 with npm from https://nodejs.org then open this launcher again.
  pause
  exit /b 1
)
if not exist node_modules\three\package.json set "NEED_INSTALL=1"
if not exist node_modules\cannon-es\package.json set "NEED_INSTALL=1"
if defined NEED_INSTALL (
  echo First launch. Installing locked packages from npm. Internet access is needed once.
  call npm ci --ignore-scripts --no-audit --no-fund
  if errorlevel 1 (
    echo Installation failed. Check your network connection and try again.
    pause
    exit /b 1
  )
)
node workbench/server.mjs
if errorlevel 1 pause

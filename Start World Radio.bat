@echo off
cd /d "%~dp0"
if exist "release\World-Radio-Portable.exe" (
  start "" "release\World-Radio-Portable.exe"
  exit /b 0
)
if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
)
start "" /b npm start

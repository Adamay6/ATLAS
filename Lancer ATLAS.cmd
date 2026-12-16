@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  if exist "ATLAS.html" (start "" "ATLAS.html") else (start "" "index.html")
  exit /b
)
node.exe server.mjs --open
if errorlevel 1 pause

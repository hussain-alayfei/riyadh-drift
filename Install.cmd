@echo off
rem Copies the game to this Windows user (no administrator needed), puts "Riyadh Drift" on the Desktop and in the Start menu, and starts it.
setlocal
set "HERE=%~dp0"
if not exist "%HERE%game\index.html" (
  echo.
  echo  Please extract the whole ZIP first: right-click it, "Extract All", then open the new folder and start Install.cmd there.
  echo.
  pause
  exit /b 1
)
title Riyadh Drift
echo.
echo  Installing Riyadh Drift ...
powershell -NoProfile -ExecutionPolicy Bypass -File "%HERE%package\install.ps1" %*
if errorlevel 1 (
  echo.
  echo  It did not work. You can still play from this folder: double-click Play.cmd
  echo.
  pause
  exit /b 1
)
exit /b 0

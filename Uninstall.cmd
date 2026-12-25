@echo off
rem Removes the installed game and its two shortcuts. Close the game first.
setlocal
echo.
choice /m " Remove Riyadh Drift from this computer"
if errorlevel 2 exit /b 0
copy /y "%~dp0package\uninstall.ps1" "%TEMP%\riyadh-drift-uninstall.ps1" >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\riyadh-drift-uninstall.ps1" %*
pause

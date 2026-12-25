@echo off
rem Starts Riyadh Drift. Needs nothing installed when the folder "runtime" is there (it comes with the download from Releases).
setlocal
set "HERE=%~dp0"
set "NODE=%HERE%runtime\node.exe"
if exist "%NODE%" goto go
for /f "delims=" %%N in ('where node 2^>nul') do if not defined FOUND set "FOUND=%%N"
if defined FOUND set "NODE=%FOUND%" & goto go
echo.
echo  This copy has no "runtime" folder and Node.js is not installed.
echo  Download RiyadhDrift-Windows.zip from the Releases page and use that one: nothing else is needed.
echo.
pause
exit /b 1
:go
cd /d "%HERE%game"
start "" "%SystemRoot%\System32\conhost.exe" --headless "%NODE%" tools\serve.mjs --play
exit /b 0

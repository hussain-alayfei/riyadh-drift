# Removes what install.ps1 made: its folder and the shortcuts that point into it. Nothing else.
param([string]$To = (Join-Path $env:LOCALAPPDATA 'RiyadhDrift'), [string]$Desktop = [Environment]::GetFolderPath('Desktop'), [string]$Menu = [Environment]::GetFolderPath('Programs'))
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath (Join-Path $To 'riyadh-drift.txt'))) { Write-Host ' Riyadh Drift is not installed here.'; exit 0 }
$sh = New-Object -ComObject WScript.Shell
foreach ($p in $Desktop, $Menu) { $f = Join-Path $p 'Riyadh Drift.lnk'; if ((Test-Path -LiteralPath $f) -and $sh.CreateShortcut($f).WorkingDirectory -eq (Join-Path $To 'game')) { Remove-Item -LiteralPath $f } }
Set-Location $env:TEMP
foreach ($d in 'game', 'runtime', 'package') { $a = Join-Path $To $d; if (Test-Path -LiteralPath $a) { Remove-Item -LiteralPath $a -Recurse -Force } }
foreach ($f in 'Play.cmd', 'README.md', 'LICENSES.md', 'riyadh-drift.txt') { $a = Join-Path $To $f; if (Test-Path -LiteralPath $a) { Remove-Item -LiteralPath $a } }
Write-Host ' Riyadh Drift is removed.'
exit 0

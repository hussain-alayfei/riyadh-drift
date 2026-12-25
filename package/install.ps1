# Installs Riyadh Drift for the current Windows user. Nothing outside these places is touched:
#   %LOCALAPPDATA%\RiyadhDrift, one shortcut on the Desktop, one in the Start menu.
param([string]$To = (Join-Path $env:LOCALAPPDATA 'RiyadhDrift'), [string]$Desktop = [Environment]::GetFolderPath('Desktop'), [string]$Menu = [Environment]::GetFolderPath('Programs'), [switch]$NoStart)
$ErrorActionPreference = 'Stop'
$from = Split-Path $PSScriptRoot -Parent
$node = Join-Path $from 'runtime\node.exe'
$own = Test-Path $node
if (-not $own) { $n = Get-Command node -ErrorAction SilentlyContinue; if (-not $n) { Write-Host ' This copy has no "runtime" folder. Download RiyadhDrift-Windows.zip from the Releases page.'; exit 1 }; $node = $n.Source }
# only ever empty a folder that this installer made
$mark = Join-Path $To 'riyadh-drift.txt'
if ((Test-Path $To) -and -not (Test-Path $mark) -and (Get-ChildItem $To -Force | Select-Object -First 1)) { Write-Host " The folder $To holds other files, so nothing was changed."; exit 1 }
New-Item -ItemType Directory -Force $To | Out-Null
Set-Content -Path $mark -Value 'Riyadh Drift, installed by Install.cmd. Uninstall.cmd in this folder removes it.' -Encoding ascii
foreach ($d in 'game', 'runtime', 'package') { $a = Join-Path $from $d; if (Test-Path $a) { & "$env:SystemRoot\System32\robocopy.exe" $a (Join-Path $To $d) /MIR /NFL /NDL /NJH /NJS /NP /MT:8 | Out-Null; if ($LASTEXITCODE -ge 8) { Write-Host " Copying $d failed ($LASTEXITCODE)."; exit 1 } } }
foreach ($f in 'Play.cmd', 'Uninstall.cmd', 'README.md', 'LICENSES.md') { $a = Join-Path $from $f; if (Test-Path $a) { Copy-Item $a $To -Force } }
Get-ChildItem $To -Recurse -File | Unblock-File -ErrorAction SilentlyContinue
if ($own) { $node = Join-Path $To 'runtime\node.exe' }
$sh = New-Object -ComObject WScript.Shell
foreach ($p in $Desktop, $Menu) { $l = $sh.CreateShortcut((Join-Path $p 'Riyadh Drift.lnk')); $l.TargetPath = "$env:SystemRoot\System32\conhost.exe"; $l.Arguments = "--headless `"$node`" tools\serve.mjs --play"; $l.WorkingDirectory = Join-Path $To 'game'; $l.IconLocation = Join-Path $To 'game\assets\icon.ico'; $l.Description = 'Riyadh Drift'; $l.Save() }
Write-Host ' Done. "Riyadh Drift" is on the Desktop.'
if (-not $NoStart) { Start-Process (Join-Path $Desktop 'Riyadh Drift.lnk') }
exit 0

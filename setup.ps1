# Creates a project-local Node.js environment in .nodeenv (like a Python venv).
# Requires Python 3. Usage: .\setup.ps1   then: .\.nodeenv\Scripts\Activate.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$nodeVersion = (Get-Content .nvmrc -Raw).Trim()

if (-not (Test-Path .tools\Scripts\nodeenv.exe)) {
  if (Get-Command py -ErrorAction SilentlyContinue) { py -3 -m venv .tools } else { python -m venv .tools }
  & .tools\Scripts\python.exe -m pip install -q nodeenv
}
if (-not (Test-Path .nodeenv)) {
  & .tools\Scripts\nodeenv.exe --node=$nodeVersion --prebuilt .nodeenv
}

. .nodeenv\Scripts\Activate.ps1
npm install
Push-Location editor
try { npm install } finally { Pop-Location }
Write-Host "Done. Activate with:  .\.nodeenv\Scripts\Activate.ps1"

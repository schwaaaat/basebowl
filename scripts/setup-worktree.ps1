$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
npm ci --no-audit --no-fund
exit $LASTEXITCODE

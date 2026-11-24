<#
.SYNOPSIS
    Retire un plugin du repo.
.EXAMPLE
    .\tools\Remove-Plugin.ps1 MonPlugin
.EXAMPLE
    .\tools\Remove-Plugin.ps1 MonWidget -Type umbra
.EXAMPLE
    .\tools\Remove-Plugin.ps1 MonPlugin -TestingOnly
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory, Position = 0)][string]$Id,
    [ValidateSet('dalamud', 'umbra')][string]$Type = 'dalamud',
    [switch]$TestingOnly
)
. "$PSScriptRoot\common.ps1"

if ($Type -eq 'umbra') {
    $data = Join-Path $Root "data\umbra\$Id.json"
    $dir = Join-Path $PublicDir "umbra\$Id"
} else {
    $data = Join-Path $Root "data\dalamud\$Id.json"
    $dir = Join-Path $PublicDir "plugins\$Id"
}
if (-not (Test-Path $data)) { throw "Plugin '$Id' ($Type) introuvable. Utilisez l'InternalName (Dalamud) ou l'Id (Umbra)." }

if ($TestingOnly -and $Type -eq 'dalamud') {
    $rec = Read-Json $data
    if (-not $rec.manifest) { throw "Ce plugin n'a qu'une version testing : retirez-le entièrement." }
    $rec.testingManifest = $null
    Write-Json $data $rec
    Remove-Item (Join-Path $dir 'testing') -Recurse -Force -ErrorAction SilentlyContinue
} else {
    Remove-Item $data -Force
    Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Host "Plugin '$Id' retiré." -ForegroundColor Yellow
& "$PSScriptRoot\Build-Repo.ps1"

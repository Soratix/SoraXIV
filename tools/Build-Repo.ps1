<#
.SYNOPSIS
    Régénère public/repo.json (Dalamud) et public/umbra.json à partir du dossier data/.
#>
. "$PSScriptRoot\common.ps1"

$config = Get-SiteConfig
$base = $config.baseUrl

# ---------- Dalamud ----------
$dalamud = New-Object System.Collections.ArrayList
foreach ($file in Get-ChildItem (Join-Path $Root 'data\dalamud') -Filter *.json -ErrorAction SilentlyContinue) {
    $rec = Read-Json $file.FullName
    $stable = $rec.manifest
    $testing = $rec.testingManifest
    $main = if ($stable) { $stable } else { $testing }
    $id = $main.InternalName

    $entry = [ordered]@{}
    foreach ($p in $main.PSObject.Properties) { $entry[$p.Name] = $p.Value }

    if (-not $entry.Contains('ApplicableVersion')) { $entry.ApplicableVersion = 'any' }
    if (-not $entry.Contains('Tags')) { $entry.Tags = @() }

    $stableUrl = "$base/plugins/$id/latest.zip"
    $testingUrl = "$base/plugins/$id/testing/latest.zip"

    $entry.DownloadLinkInstall = if ($stable) { $stableUrl } else { $testingUrl }
    $entry.DownloadLinkUpdate  = $entry.DownloadLinkInstall
    $entry.DownloadLinkTesting = if ($testing) { $testingUrl } else { $entry.DownloadLinkInstall }
    $entry.IsTestingExclusive  = [bool](-not $stable -and $testing)
    if ($testing) {
        $entry.TestingAssemblyVersion = $testing.AssemblyVersion
        if ($testing.PSObject.Properties['DalamudApiLevel']) { $entry.TestingDalamudApiLevel = $testing.DalamudApiLevel }
    }

    if (Test-Path (Join-Path $PublicDir "plugins\$id\icon.png")) {
        $entry.IconUrl = "$base/plugins/$id/icon.png"
    }
    $entry.LastUpdate = [string]$rec.lastUpdate
    if ($rec.changelog) { $entry.Changelog = $rec.changelog }
    $entry.DownloadCount = 0

    [void]$dalamud.Add($entry)
}
$dalamud = @($dalamud | Sort-Object { $_.Name })
Write-Json (Join-Path $PublicDir 'repo.json') $dalamud

# ---------- Umbra ----------
$umbra = New-Object System.Collections.ArrayList
foreach ($file in Get-ChildItem (Join-Path $Root 'data\umbra') -Filter *.json -ErrorAction SilentlyContinue) {
    $rec = Read-Json $file.FullName
    $entry = [ordered]@{}
    foreach ($p in $rec.PSObject.Properties) { $entry[$p.Name] = $p.Value }
    $entry.DownloadUrl = "$base/umbra/$($rec.Id)/$($rec.FileName)"
    if (Test-Path (Join-Path $PublicDir "umbra\$($rec.Id)\icon.png")) {
        $entry.IconUrl = "$base/umbra/$($rec.Id)/icon.png"
    }
    [void]$umbra.Add($entry)
}
$umbra = @($umbra | Sort-Object { $_.Name })
Write-Json (Join-Path $PublicDir 'umbra.json') $umbra

# Config publique pour le site (sans rien de sensible)
Write-Json (Join-Path $PublicDir 'site.json') $config

Write-Host ("repo.json : {0} plugin(s) Dalamud — umbra.json : {1} plugin(s) Umbra" -f $dalamud.Count, $umbra.Count) -ForegroundColor Green

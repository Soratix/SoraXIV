<#
.SYNOPSIS
    Génère public/umbra.json à partir des dépôts GitHub des widgets Umbra.

.DESCRIPTION
    - Lit umbra.sources.json (propriétaire GitHub + liste des dépôts).
    - Découvre automatiquement les nouveaux dépôts du propriétaire dont le nom commence par
      "discoverPrefix" (par défaut "Umbra") et les ajoute à umbra.sources.json.
    - Pour chaque dépôt : description, dernière release (version, date, notes, .dll),
      nom du widget et fonctionnalités lus dans le README.

    Champs optionnels par dépôt dans umbra.sources.json, pour forcer une valeur :
      "name", "widget", "description", "tags" (liste), "hidden" (true pour masquer).

    Variable d'environnement GITHUB_TOKEN facultative (limite d'API plus haute).

.EXAMPLE
    .\tools\Update-Umbra.ps1
.EXAMPLE
    .\tools\Update-Umbra.ps1 -NoDiscover
#>
[CmdletBinding()]
param([switch]$NoDiscover)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Root = Split-Path $PSScriptRoot -Parent
$SourcesPath = Join-Path $Root 'umbra.sources.json'
$OutPath = Join-Path $Root 'public\umbra.json'
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$Headers = @{ 'User-Agent' = 'atelier-umbra-updater'; 'Accept' = 'application/vnd.github+json' }
if ($env:GITHUB_TOKEN) { $Headers.Authorization = "Bearer $env:GITHUB_TOKEN" }

function Invoke-GitHub([string]$Url) { Invoke-RestMethod -Uri $Url -Headers $Headers }

function Get-Text([string]$Url) {
    try {
        $bytes = (Invoke-WebRequest -Uri $Url -Headers $Headers -UseBasicParsing).RawContentStream.ToArray()
        return [Text.Encoding]::UTF8.GetString($bytes)
    } catch { return $null }
}

function Write-Json([string]$Path, $Object) {
    [IO.File]::WriteAllText($Path, (ConvertTo-Json -InputObject $Object -Depth 10), $Utf8NoBom)
}

# Retire le markdown simple (gras, code, liens) d'une ligne.
function Remove-Markdown([string]$s) {
    $s = $s -replace '\[([^\]]+)\]\([^)]+\)', '$1'
    $s = $s -replace '\*\*|__|`', ''
    $s.Trim()
}

function Read-Readme([string]$Text) {
    $info = @{ Title = $null; Widget = $null; Features = @() }
    if (-not $Text) { return $info }
    $lines = $Text -split "`r?`n"

    $h1 = $lines | Where-Object { $_ -match '^#\s+' } | Select-Object -First 1
    if ($h1) { $info.Title = (Remove-Markdown ($h1 -replace '^#\s+', '')) -replace '^Umbra\s*[–—:-]\s*', '' }

    $m = [regex]::Match($Text, 'widget\s+\*{0,2}«\s*(.+?)\s*»')
    if ($m.Success) { $info.Widget = $m.Groups[1].Value }

    # Puces de la section "Fonctionnalités" (ou "Features")
    $inSection = $false
    foreach ($l in $lines) {
        if ($l -match '^##\s+') { $inSection = $l -match '(?i)fonctionnalit|features'; continue }
        if ($inSection -and $l -match '^-\s+') { $info.Features += Remove-Markdown ($l -replace '^-\s+', '') }
    }
    return $info
}

$sources = [IO.File]::ReadAllText($SourcesPath, [Text.Encoding]::UTF8) | ConvertFrom-Json
$owner = $sources.owner
$plugins = [System.Collections.ArrayList]@($sources.plugins)

# ---------- Découverte des nouveaux dépôts ----------
if (-not $NoDiscover -and $sources.discoverPrefix) {
    $known = @($plugins | ForEach-Object { $_.repo.ToLower() })
    $repos = Invoke-GitHub "https://api.github.com/users/$owner/repos?per_page=100&type=owner"
    $new = $repos | Where-Object { $_.name -like "$($sources.discoverPrefix)*" -and -not $_.fork -and -not $_.archived -and $known -notcontains $_.name.ToLower() }
    foreach ($r in $new) {
        Write-Host "  Nouveau dépôt détecté : $($r.name)" -ForegroundColor Cyan
        [void]$plugins.Add([pscustomobject]@{ repo = $r.name })
    }
    if ($new) {
        $sources.plugins = @($plugins)
        Write-Json $SourcesPath $sources
    }
}

# ---------- Génération ----------
$out = New-Object System.Collections.ArrayList
foreach ($p in $plugins) {
    if ($p.PSObject.Properties['hidden'] -and $p.hidden) { continue }
    $repoName = $p.repo
    Write-Host "  $owner/$repoName" -NoNewline
    try {
        $repo = Invoke-GitHub "https://api.github.com/repos/$owner/$repoName"
    } catch {
        Write-Host " — introuvable, ignoré" -ForegroundColor Red
        continue
    }

    $release = $null
    try { $release = Invoke-GitHub "https://api.github.com/repos/$owner/$repoName/releases/latest" } catch { }

    $readme = Read-Readme (Get-Text "https://raw.githubusercontent.com/$owner/$repoName/HEAD/README.md")

    $dll = $null
    if ($release) {
        $dll = $release.assets | Where-Object { $_.name -like '*.dll' } | Select-Object -First 1
        if (-not $dll) { $dll = $release.assets | Select-Object -First 1 }
    }

    $override = { param($key, $fallback) if ($p.PSObject.Properties[$key] -and $p.$key) { $p.$key } else { $fallback } }

    $entry = [ordered]@{
        Owner        = $owner
        Repo         = $repo.name
        Name         = & $override 'name' $(if ($readme.Title) { $readme.Title } else { $repo.name })
        Widget       = & $override 'widget' $readme.Widget
        Description  = & $override 'description' $repo.description
        Features     = @($readme.Features)
        Tags         = @(& $override 'tags' @($repo.topics))
        RepoUrl      = $repo.html_url
        Version      = if ($release) { $release.tag_name -replace '^v', '' } else { $null }
        LastUpdate   = if ($release) { $release.published_at } else { $repo.pushed_at }
        Changelog    = if ($release) { $release.body } else { $null }
        ReleaseUrl   = if ($release) { $release.html_url } else { $null }
        DownloadUrl  = if ($dll) { $dll.browser_download_url } else { $null }
        DownloadName = if ($dll) { $dll.name } else { $null }
    }
    [void]$out.Add($entry)
    Write-Host (" — {0} v{1}" -f $entry.Name, $entry.Version) -ForegroundColor Green
}

Write-Json $OutPath @($out)
Write-Host ("umbra.json : {0} widget(s)" -f $out.Count) -ForegroundColor Green

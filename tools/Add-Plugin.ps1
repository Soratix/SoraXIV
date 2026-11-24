<#
.SYNOPSIS
    Ajoute ou met à jour des plugins Dalamud / Umbra dans le repo.

.DESCRIPTION
    Sans argument : traite tout ce qui se trouve dans inbox\dalamud, inbox\dalamud-testing et inbox\umbra
    (les fichiers traités sont retirés de l'inbox), puis régénère repo.json / umbra.json.

    Dalamud : le .zip produit par DalamudPackager (il contient le manifest <InternalName>.json).
    Umbra   : un .zip ou .dll. Les infos (Name, Author, Description, Version, RepoUrl, Tags) viennent
              d'un fichier <même nom>.json posé à côté, sinon des paramètres, sinon de valeurs par défaut.

.EXAMPLE
    .\tools\Add-Plugin.ps1
.EXAMPLE
    .\tools\Add-Plugin.ps1 C:\builds\MonPlugin\latest.zip -Changelog "Correction du crash au login"
.EXAMPLE
    .\tools\Add-Plugin.ps1 .\MonWidget.dll -Type umbra -Name "Mon Widget" -Author Soratix -Version 1.0.0
#>
[CmdletBinding()]
param(
    [Parameter(Position = 0)][string[]]$Path,
    [ValidateSet('dalamud', 'umbra')][string]$Type = 'dalamud',
    [switch]$Testing,
    [string]$Changelog,
    # Umbra uniquement
    [string]$Name,
    [string]$Author,
    [string]$Description,
    [string]$Version,
    [string]$RepoUrl,
    [string[]]$Tags
)
. "$PSScriptRoot\common.ps1"

function Add-DalamudPlugin([string]$File, [bool]$IsTesting, [string]$Notes) {
    if ($File -notmatch '\.zip$') { throw "$File : un plugin Dalamud doit être un .zip." }
    $manifest = Get-ZipManifest $File
    if (-not $manifest) { throw "$File : aucun manifest Dalamud (InternalName/AssemblyVersion) trouvé dans le zip." }
    $id = Get-SafeId $manifest.InternalName

    $pluginDir = Join-Path $PublicDir "plugins\$id"
    $targetDir = if ($IsTesting) { Join-Path $pluginDir 'testing' } else { $pluginDir }
    New-Item -ItemType Directory -Force $targetDir | Out-Null
    Copy-Item $File (Join-Path $targetDir 'latest.zip') -Force
    [void](Export-ZipIcon $File (Join-Path $pluginDir 'icon.png'))

    $dataFile = Join-Path $Root "data\dalamud\$id.json"
    $rec = if (Test-Path $dataFile) { Read-Json $dataFile } else { [pscustomobject]@{ manifest = $null; testingManifest = $null; lastUpdate = 0; changelog = $null } }
    if ($IsTesting) { $rec.testingManifest = $manifest } else { $rec.manifest = $manifest }
    $rec.lastUpdate = Get-UnixNow
    if ($Notes) { $rec.changelog = $Notes }
    Write-Json $dataFile $rec

    $label = if ($IsTesting) { ' (testing)' } else { '' }
    Write-Host "  [Dalamud] $($manifest.Name) v$($manifest.AssemblyVersion)$label" -ForegroundColor Cyan
}

function Add-UmbraPlugin([string]$File, [string]$Notes) {
    if ($File -notmatch '\.(zip|dll)$') { throw "$File : un plugin Umbra doit être un .zip ou un .dll." }
    $item = Get-Item $File

    # Métadonnées : fichier .json voisin < paramètres < défauts
    $meta = [ordered]@{ Name = $item.BaseName; Author = ''; Description = ''; Version = ''; RepoUrl = ''; Tags = @() }
    $sidecar = [IO.Path]::ChangeExtension($item.FullName, '.json')
    if (Test-Path $sidecar) {
        $s = Read-Json $sidecar
        foreach ($k in @($meta.Keys)) { if ($s.PSObject.Properties[$k] -and $s.$k) { $meta[$k] = $s.$k } }
    }
    foreach ($k in 'Name', 'Author', 'Description', 'Version', 'RepoUrl', 'Tags') {
        $v = Get-Variable -Name $k -ValueOnly -Scope Script -ErrorAction SilentlyContinue
        if ($v) { $meta[$k] = $v }
    }
    if (-not $meta.Version -and $item.Extension -eq '.dll') { $meta.Version = $item.VersionInfo.FileVersion }

    $id = Get-SafeId $meta.Name
    $dir = Join-Path $PublicDir "umbra\$id"
    if (Test-Path $dir) { Get-ChildItem $dir -File | Where-Object Name -ne 'icon.png' | Remove-Item -Force }
    New-Item -ItemType Directory -Force $dir | Out-Null
    Copy-Item $item.FullName (Join-Path $dir $item.Name) -Force
    $icon = [IO.Path]::ChangeExtension($item.FullName, '.png')
    if (Test-Path $icon) { Copy-Item $icon (Join-Path $dir 'icon.png') -Force }

    $dataFile = Join-Path $Root "data\umbra\$id.json"
    $old = if (Test-Path $dataFile) { Read-Json $dataFile } else { $null }
    $rec = [ordered]@{ Id = $id }
    foreach ($k in $meta.Keys) { $rec[$k] = $meta[$k] }
    $rec.Tags = @($meta.Tags)
    $rec.FileName = $item.Name
    $rec.LastUpdate = Get-UnixNow
    $rec.Changelog = if ($Notes) { $Notes } elseif ($old) { $old.Changelog } else { $null }
    Write-Json $dataFile $rec

    Write-Host "  [Umbra]   $($meta.Name) $($meta.Version)" -ForegroundColor Magenta
    return $sidecar, $icon
}

$errors = 0
Write-Host "Ajout de plugins dans Aetheryte..." -ForegroundColor Yellow

if ($Path) {
    foreach ($p in $Path) {
        $full = (Resolve-Path $p).Path
        if ($Type -eq 'umbra') { [void](Add-UmbraPlugin $full $Changelog) } else { Add-DalamudPlugin $full $Testing.IsPresent $Changelog }
    }
} else {
    # Mode inbox : on glisse les fichiers dans les dossiers puis on lance le script.
    $inbox = Join-Path $Root 'inbox'
    $jobs = @(
        @{ Dir = 'dalamud';         Kind = 'dalamud'; Testing = $false; Filter = '*.zip' },
        @{ Dir = 'dalamud-testing'; Kind = 'dalamud'; Testing = $true;  Filter = '*.zip' },
        @{ Dir = 'umbra';           Kind = 'umbra';   Testing = $false; Filter = '*' }
    )
    $found = 0
    foreach ($job in $jobs) {
        $dir = Join-Path $inbox $job.Dir
        if (-not (Test-Path $dir)) { continue }
        $files = Get-ChildItem $dir -File -Filter $job.Filter | Where-Object { $_.Extension -in '.zip', '.dll' }
        foreach ($f in $files) {
            $found++
            # Un fichier <nom>.changelog.txt à côté sert de notes de version
            $notesFile = Join-Path $dir ($f.BaseName + '.changelog.txt')
            $notes = if (Test-Path $notesFile) { [IO.File]::ReadAllText($notesFile, [Text.Encoding]::UTF8).Trim() } else { $Changelog }
            try {
                $extra = @()
                if ($job.Kind -eq 'umbra') { $extra = Add-UmbraPlugin $f.FullName $notes } else { Add-DalamudPlugin $f.FullName $job.Testing $notes }
                Remove-Item $f.FullName -Force
                foreach ($x in @($notesFile) + @($extra)) { if ($x -and (Test-Path $x)) { Remove-Item $x -Force } }
            } catch {
                $errors++
                Write-Host "  ERREUR : $($_.Exception.Message)" -ForegroundColor Red
            }
        }
    }
    if ($found -eq 0) { Write-Host "  L'inbox est vide : déposez vos fichiers dans inbox\dalamud, inbox\dalamud-testing ou inbox\umbra." }
}

& "$PSScriptRoot\Build-Repo.ps1"
if ($errors) { exit 1 }

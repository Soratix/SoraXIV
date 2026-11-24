# Fonctions partagées par les scripts du repo.
$ErrorActionPreference = 'Stop'
$Root = Split-Path $PSScriptRoot -Parent
$PublicDir = Join-Path $Root 'public'
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Read-Json([string]$Path) {
    [IO.File]::ReadAllText($Path, [Text.Encoding]::UTF8) | ConvertFrom-Json
}

function Write-Json([string]$Path, $Object) {
    $dir = Split-Path $Path -Parent
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
    $json = ConvertTo-Json -InputObject $Object -Depth 20
    [IO.File]::WriteAllText($Path, $json, $Utf8NoBom)
}

function Get-SiteConfig {
    $c = Read-Json (Join-Path $Root 'site.config.json')
    $c.baseUrl = ([string]$c.baseUrl).TrimEnd('/')
    $c
}

function Get-SafeId([string]$Name) {
    $id = ($Name -replace '[^A-Za-z0-9_.-]', '')
    if (-not $id) { throw "Impossible de créer un identifiant à partir de '$Name'." }
    $id
}

function Get-UnixNow { [int64]([DateTimeOffset]::UtcNow.ToUnixTimeSeconds()) }

# Lit le manifest Dalamud (<InternalName>.json) contenu dans un zip de plugin.
function Get-ZipManifest([string]$ZipPath) {
    $zip = [IO.Compression.ZipFile]::OpenRead($ZipPath)
    try {
        $candidates = $zip.Entries |
            Where-Object { $_.FullName -match '\.json$' -and $_.FullName -notmatch '\.(deps|runtimeconfig)\.json$' } |
            Sort-Object { ($_.FullName -split '/').Count }
        foreach ($e in $candidates) {
            $reader = New-Object IO.StreamReader($e.Open(), [Text.Encoding]::UTF8, $true)
            try { $text = $reader.ReadToEnd() } finally { $reader.Dispose() }
            try { $obj = $text | ConvertFrom-Json } catch { continue }
            if ($obj.PSObject.Properties['InternalName'] -and $obj.PSObject.Properties['AssemblyVersion']) { return $obj }
        }
        return $null
    } finally { $zip.Dispose() }
}

# Extrait images/icon.png (convention DalamudPackager) du zip s'il existe.
function Export-ZipIcon([string]$ZipPath, [string]$Destination) {
    $zip = [IO.Compression.ZipFile]::OpenRead($ZipPath)
    try {
        $icon = $zip.Entries | Where-Object { $_.FullName -match '(^|/)images/icon\.png$' } | Select-Object -First 1
        if ($icon) {
            [IO.Compression.ZipFileExtensions]::ExtractToFile($icon, $Destination, $true)
            return $true
        }
        return $false
    } finally { $zip.Dispose() }
}

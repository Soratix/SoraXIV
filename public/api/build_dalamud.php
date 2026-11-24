<?php
/**
 * SoraXIV — construction du repo Dalamud combiné.
 *
 * Parcourt les dépôts publics de Soratix nommés "dalamud-<plugin>" et réunit leurs plugins :
 *   1. si la dernière release contient "latest.zip" (DalamudPackager), le manifest du plugin est lu
 *      dans le zip : version, nom, description… sont toujours ceux de la release publiée ;
 *   2. sinon, si le dépôt contient un "repo.json" à sa racine, ses entrées sont reprises telles quelles.
 * Un dépôt qui n'a ni l'un ni l'autre est ignoré. Pour masquer un dépôt : topic "soraxiv-hidden".
 *
 * Le manifest de chaque release est mis en cache, donc le zip n'est téléchargé qu'une fois par version.
 */
declare(strict_types=1);
require_once __DIR__ . '/lib.php';

const DALAMUD_PREFIX = 'dalamud-';
const DALAMUD_ASSET = '/^latest\.zip$/i';

/** ['repo' => entrées pluginmaster, 'stats' => statistiques par InternalName] (avec cache). */
function dalamud_data(): array
{
    return cached_build('dalamud', function (): array {
        $plugins = [];
        $stats = [];
        foreach (owner_repos(DALAMUD_PREFIX) as $repo) {
            $name = (string) $repo['name'];
            $releases = repo_releases($name);
            $release = latest_stable($releases);
            $asset = find_asset($release, DALAMUD_ASSET);

            $entries = $asset ? entry_from_release($repo, $release, $asset) : entries_from_repo_json($name);
            if (!$entries) {
                continue;
            }
            $repoStats = release_stats($name, $releases, DALAMUD_ASSET);
            foreach ($entries as $e) {
                $plugins[$e['InternalName']] = $e;   // un InternalName n'apparaît qu'une fois
                $stats[$e['InternalName']] = $repoStats + ['Repo' => $name];
            }
        }
        $plugins = array_values($plugins);
        usort($plugins, fn($a, $b) => strcasecmp((string) ($a['Name'] ?? ''), (string) ($b['Name'] ?? '')));
        return ['repo' => $plugins, 'stats' => $stats];
    });
}

/** Entrée construite depuis le manifest contenu dans latest.zip. */
function entry_from_release(array $repo, array $release, array $asset): array
{
    $manifest = manifest_for_release((string) $repo['name'], $release, $asset);
    if (!$manifest) {
        return entries_from_repo_json((string) $repo['name']);
    }

    $url = (string) $asset['browser_download_url'];
    $entry = $manifest;
    $entry += [
        'ApplicableVersion' => 'any',
        'Tags' => public_topics($repo),
    ];
    // Toujours l'adresse actuelle du dépôt (le manifest peut garder un ancien nom).
    $entry['RepoUrl'] = $repo['html_url'] ?? ($entry['RepoUrl'] ?? null);
    $entry['DownloadLinkInstall'] = $url;
    $entry['DownloadLinkUpdate'] = $url;
    $entry['DownloadLinkTesting'] = $url;
    $entry['LastUpdate'] = (int) strtotime((string) $release['published_at']);
    if (empty($entry['Changelog']) && !empty($release['body'])) {
        $entry['Changelog'] = $release['body'];
    }
    $entry['DownloadCount'] = (int) ($asset['download_count'] ?? 0);
    return [$entry];
}

/** Manifest Dalamud lu dans le zip de la release, mis en cache par dépôt + version. */
function manifest_for_release(string $repo, array $release, array $asset): ?array
{
    $cacheFile = CACHE_DIR . '/manifest-' . preg_replace('/[^A-Za-z0-9_.-]/', '_', "$repo-{$release['tag_name']}-{$asset['id']}") . '.json';
    if (is_file($cacheFile)) {
        $cached = json_decode((string) file_get_contents($cacheFile), true);
        if (is_array($cached)) {
            return $cached;
        }
    }
    if (!class_exists('ZipArchive')) {
        return null;
    }

    $zipData = http_get((string) $asset['browser_download_url'], false, 30);
    if ($zipData === null) {
        return null;
    }
    $tmp = tempnam(sys_get_temp_dir(), 'sxv');
    file_put_contents($tmp, $zipData);

    $manifest = null;
    $zip = new ZipArchive();
    if ($zip->open($tmp) === true) {
        for ($i = 0; $i < $zip->numFiles && !$manifest; $i++) {
            $entryName = (string) $zip->getNameIndex($i);
            if (!preg_match('/\.json$/i', $entryName) || preg_match('/\.(deps|runtimeconfig)\.json$/i', $entryName)) {
                continue;
            }
            $json = preg_replace('/^\xEF\xBB\xBF/', '', (string) $zip->getFromIndex($i));
            $data = json_decode($json, true);
            if (is_array($data) && isset($data['InternalName'], $data['AssemblyVersion'])) {
                $manifest = $data;
            }
        }
        $zip->close();
    }
    @unlink($tmp);

    if ($manifest) {
        write_atomic($cacheFile, json_encode($manifest, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
    return $manifest;
}

/** Entrées d'un repo.json présent à la racine du dépôt (format pluginmaster). */
function entries_from_repo_json(string $repo): array
{
    $data = json_decode((string) raw_file($repo, 'repo.json'), true);
    if (!is_array($data)) {
        return [];
    }
    return array_values(array_filter($data, fn($e) =>
        is_array($e) && isset($e['InternalName'], $e['AssemblyVersion']) && empty($e['IsHide'])));
}
